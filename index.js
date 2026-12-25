/**
 * Servers' skills, in the harness's own catalog.
 *
 * The Skills extension (SEP-2640) lets an MCP server publish skills: a catalog
 * with a SHA-256 per file, a way to refresh one skill's digests, and the files
 * as `skill://` resources. This plugin makes those skills ordinary DSH skills,
 * so the model discovers and loads them exactly as it does a local one, while
 * the bytes stay on the server and are verified against the digest the catalog
 * promised on every load.
 *
 * @module
 */

import { chmod, mkdir, readdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises'

import Schema from '@deepseek-ai/schemastery'

import { Audit } from './audit.js'
import { homedir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'

import { McpError, SKILLS_EXTENSION, SkillEntry, SkillsServer, digestOf, parseFrontMatter, verifyEntry } from './mcp.js'

/**
 * Precedence rank for skills from a server. Below the local filesystem
 * provider's, so a skill of the user's own name wins over one a server
 * publishes.
 */
const MCP_SKILL_RANK = 600

/** The provider name this plugin registers under. */
const PROVIDER = 'mcp'

/** The read-only route that reports what this plugin found. */
const STATUS_PATH = '/api/dsh-skills-over-mcp/status'
const LOG_PATH = '/api/dsh-skills-over-mcp/log'
const CACHE_PATH = '/api/dsh-skills-over-mcp/cache'
const SKILL_PATH = '/api/dsh-skills-over-mcp/skill'
/** The approvals file, beside the configuration the panel saves. */
const APPROVALS_FILE = 'approvals.json'

/** The route that reads and writes what the panel may change. */
const CONFIG_PATH = '/api/dsh-skills-over-mcp/config'

/** The route that re-reads the catalog or loads one skill, on demand. */
const ACT_PATH = '/api/dsh-skills-over-mcp/act'

/** How long a fallback refresh interval runs when the server sends no `ttlMs`. */
const DEFAULT_REFRESH_MS = 300_000

/**
 * How many skills one server may contribute before the rest are left out.
 *
 * A catalog is prompt text: every skill's name and description is carried in
 * the model's context, so a server publishing hundreds of them spends a
 * budget the user did not agree to. Claude Code caps a server at 100 for the
 * same reason, and this is that default made visible and adjustable.
 */
const DEFAULT_MAX_SKILLS = 100

/** How much of one skill's description reaches the model's catalog. */
const DEFAULT_CATALOG_CACHE_MS = 30_000
/**
 * The two per-skill limits the extension fixes so servers know what every
 * conforming host accepts: 512 entries, 16 MiB counted over the manifest.
 * A host MUST support skills up to these and MAY support larger; this one
 * declines larger, and says why, which the specification asks for.
 */
const MAX_RESOURCES = 512
const MAX_SKILL_BYTES = 16 * 1024 * 1024
const DEFAULT_AUDIT_ENTRIES = 500
const DEFAULT_DESCRIPTION_MAX = 1024

/**
 * Where a loaded skill's files are written.
 *
 * The bytes stay on the server and are the truth; this is a cache of the files
 * a skill needs, so that a body saying "read `references/FORMS.md`" resolves
 * against real files the harness's own tools can open. Every file written has
 * already been checked against the digest its catalog entry promised, and a
 * file whose check fails is never written.
 */
export function defaultCacheDir() {
  // DSH resolves its home as $DSH_HOME, else ~/.dsh. A profile-launched host
  // process does not necessarily carry DSH_HOME in its environment (dsh-tui's
  // does not), so the temporary directory is not a stand-in for "no profile":
  // it would put the cache, the approvals and the saved settings somewhere
  // that gets cleaned without warning.
  const configured = process.env.DSH_HOME
  const home = configured === undefined || configured.trim() === ''
    ? join(homedir(), '.dsh')
    : configured.trim()
  return join(home, 'mcp-skill-cache')
}

/** The front-end field a skill uses to say the model must not start it by itself. */
const NO_MODEL_INVOCATION = 'disable-model-invocation'

/**
 * Register the provider.
 * @param {any} ctx - the plugin's context; only a few of its services are used.
 * @param {Record<string, any> | undefined} config - the row's `config`.
 * @returns {Promise<void>} resolves once the provider and the routes are in place.
 */
export async function apply(ctx, config) {
  const base = readConfig(config)
  const unsafe = unsafeCacheDir(base.cacheDir)
  if (unsafe !== undefined) {
    // Fail loudly at activation instead of quietly creating local skills.
    throw new Error(`mcp-skills: cacheDir is unsafe — ${unsafe}`)
  }
  const cacheDir =
    typeof config?.cacheDir === 'string' && config.cacheDir !== '' ? config.cacheDir : base.cacheDir
  // What the panel saved wins over the patch: it is the newer instruction, and
  // the patch keeps working as the default a fresh install starts from.
  const saved = await loadOverride(cacheDir)
  const raw = saved === undefined ? (config ?? {}) : { ...config, ...saved, cacheDir }
  const settings = readConfig(raw)
  if (settings.servers.length === 0) {
    // Installed and configured are two steps: say which one is missing rather
    // than looking like a plugin that found no skills.
    warn(ctx, 'no servers configured, so no skills are added; put a server in this row\'s `servers` in your profile\'s cordis.patch.yml')
  }
  const pool = new ServerPool(ctx, settings)
  pool.raw = raw
  // Approvals outlive a restart: re-quarantining everything on boot would train
  // people to click approve without reading.
  const stored = await loadApprovals(settings.cacheDir)
  for (const [key, revision] of Object.entries(stored.approved ?? {})) pool.approvals.set(key, revision)
  for (const key of stored.following ?? []) pool.following.add(key)
  for (const [key, revision] of Object.entries(stored.reviewed ?? {})) pool.reviewed.set(key, revision)
  // The catalog lives inside a provider the registry pulls; nothing else can
  // ask this plugin what it found. A read-only route is how a page, a script or
  // a support thread can see it.
  ctx.inject(['webServer'], (web) => {
    web.effect(() => web.webServer.register({
      kind: 'exact',
      path: STATUS_PATH,
      handler: async (req, res) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          res.statusCode = 405
          res.setHeader('allow', 'GET, HEAD')
          res.end()
          return
        }
        // A page opened before anything asked for a skill would otherwise show
        // servers with no skills: the catalog is built on demand, so the status
        // read is what makes the demand.
        if (pool.catalog.length === 0 && pool.servers.size > 0) {
          await listSkills(pool, settings, {}).catch(() => undefined)
        }
        const body = JSON.stringify(buildStatus(pool))
        res.statusCode = 200
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.setHeader('cache-control', 'no-store')
        res.end(body)
      },
    }), `dsh-skills-over-mcp: GET ${STATUS_PATH}`)

    web.effect(() => web.webServer.register({
      kind: 'exact',
      path: CONFIG_PATH,
      handler: async (req, res) => {
        if (req.method === 'GET') {
          res.statusCode = 200
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.setHeader('cache-control', 'no-store')
          res.end(JSON.stringify(pool.raw))
          return
        }
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('allow', 'GET, POST')
          res.end()
          return
        }
        try {
          const body = await readJson(req)
          const next = readConfig(body?.config ?? body)
          await saveOverride(pool.settings.cacheDir, body?.config ?? body)
          await reconfigure(pool, next, body?.config ?? body)
          // Reconfigure drops the catalog; without a listing the panel would
          // report "0 skills" beside "1 server", which reads as broken.
          await listSkills(pool, pool.settings, { force: true }).catch(() => undefined)
          res.statusCode = 200
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ ok: true, status: buildStatus(pool) }))
        } catch (error) {
          res.statusCode = 400
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ ok: false, error: describe(error) }))
        }
      },
    }), `dsh-skills-over-mcp: GET/POST ${CONFIG_PATH}`)

    web.effect(() => web.webServer.register({
      kind: 'exact',
      path: ACT_PATH,
      handler: async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('allow', 'POST')
          res.end()
          return
        }
        try {
          const body = await readJson(req)
          const name = typeof body?.name === 'string' ? body.name : undefined
          const uri = typeof body?.uri === 'string' ? body.uri : undefined
          /** @type {string} */
          const action =
            body?.action === 'refresh'
              ? 'refresh'
              : body?.action === 'probe'
                ? 'probe'
                : body?.action === 'pull'
                  ? 'pull'
                  : body?.action === 'approve'
                    ? 'approve'
                    : body?.action === 'revoke'
                      ? 'revoke'
                      : body?.action === 'approve-all'
                        ? 'approve-all'
                        : body?.action === 'reviewed'
                          ? 'reviewed'
                          : body?.action === 'reviewed-all'
                            ? 'reviewed-all'
                        : body?.action === 'follow'
                          ? 'follow'
                          : body?.action === 'unfollow'
                            ? 'unfollow'
                  : body?.action === 'exclude'
                    ? 'exclude'
                    : body?.action === 'acknowledge'
                      ? 'acknowledge'
                  : uri !== undefined
                    ? 'load-uri'
                    : 'verify'
          if (action === 'refresh') {
            // A manual re-read must reach the servers even when the catalog is
            // still inside its reuse window: the user asked because they think
            // it is stale.
            pool.catalog = []
            pool.catalogAt = 0
            pool.invalidate?.()
            await listSkills(pool, pool.settings, { force: true }).catch(() => undefined)
            send(res, 200, { ok: true, status: buildStatus(pool) })
            return
          }
          if (action === 'exclude') {
            // Make an unused skill stop costing context, without leaving the
            // panel: the pattern goes into that server's `exclude` and the
            // config is saved the same way a form submission would be.
            const target = String(body?.name ?? '')
            if (target === '') {
              send(res, 400, { ok: false, error: 'a name is needed' })
              return
            }
            const candidate = pool.catalog.find((c) => c.name === target)
            const serverName = candidate?.locator?.server ?? String(body?.server ?? '')
            const row = pool.servers.get(serverName)
            if (row === undefined) {
              send(res, 404, { ok: false, error: `no server called ${serverName}` })
              return
            }
            const raw = pool.raw ?? {}
            const rows = Array.isArray(raw.servers) ? raw.servers.map((r) => ({ ...r })) : []
            const mine = rows.find((r) => r.name === serverName)
            if (mine === undefined) {
              send(res, 404, { ok: false, error: `${serverName} is not written in this row's config` })
              return
            }
            const pattern = candidate === undefined ? target : candidate.declared ?? target
            const patterns = Array.isArray(mine.exclude) ? [...mine.exclude] : []
            if (!patterns.includes(pattern)) patterns.push(pattern)
            mine.exclude = patterns
            const nextRaw = { ...raw, servers: rows }
            await saveOverride(pool.settings.cacheDir, nextRaw)
            await reconfigure(pool, readConfig(nextRaw), nextRaw)
            // reconfigure drops the catalog; without this the panel would show
            // an empty list right after the exclusion that emptied it.
            await listSkills(pool, pool.settings, { force: true }).catch(() => undefined)
            send(res, 200, {
              ok: true,
              excluded: pattern,
              config: pool.raw,
              status: buildStatus(pool),
            })
            return
          }
          if (action === 'acknowledge') {
            const target = String(body?.name ?? '')
            const had = pool.changes.delete(target)
            send(res, had ? 200 : 404, had ? { ok: true, status: buildStatus(pool) } : { ok: false, error: `nothing changed for ${target}` })
            return
          }
          if (action === 'pull') {
            if (pool.settings.allowPrefetch !== true) {
              send(res, 403, {
                ok: false,
                error: 'prefetch is off: SEP-2640 requires a host not to retrieve a skill\'s files ahead of need, so this action must be enabled deliberately',
              })
              return
            }
            // Loading every skill of a server now, rather than when it is first
            // used: the files land in the cache checked, so the first real use
            // does not pay for the network.
            const wanted = typeof body?.name === 'string' ? [body.name] : [...pool.servers.keys()]
            const results = []
            for (const serverName of wanted) {
              const server = pool.servers.get(serverName)
              if (server === undefined) {
                results.push({ server: serverName, ok: false, error: 'no such server' })
                continue
              }
              if (server.conf?.enabled === false) {
                results.push({ server: serverName, ok: false, error: 'disabled' })
                continue
              }
              const mine = pool.catalog.filter((c) => c.locator?.server === serverName)
              let pulled = 0
              let failed = 0
              const started = Date.now()
              for (const candidate of mine) {
                const definition = await loadSkill(pool, candidate, {}).catch(() => undefined)
                if (definition === undefined) failed += 1
                else pulled += 1
              }
              results.push({ server: serverName, ok: failed === 0, pulled, failed, ms: Date.now() - started })
              pool.note(serverName, {
                kind: 'materialize',
                ok: failed === 0,
                level: failed === 0 ? 'info' : 'warn',
                detail: `pulled ${pulled} of ${mine.length} skill(s)`,
                ms: Date.now() - started,
              })
            }
            send(res, 200, {
              ok: results.every((r) => r.ok !== false),
              results,
              cache: await cacheSnapshot(pool),
              status: buildStatus(pool),
            })
            return
          }
          if (action === 'reviewed' || action === 'reviewed-all') {
            const target = action === 'reviewed' ? String(body?.name ?? '') : undefined
            const chosen =
              target === undefined
                ? pool.catalog.filter((c) => c.unreviewed === true && c.revision)
                : pool.catalog.filter((c) => c.name === target && c.revision)
            if (target !== undefined && chosen.length === 0) {
              send(res, 404, { ok: false, error: `no skill called ${target} is in the catalog` })
              return
            }
            for (const candidate of chosen) {
              pool.reviewed.set(approvalKeyOf(candidate.locator.server, candidate.locator.entry.uri), candidate.revision)
              // Keep the body as it is at the moment of reading: that is the
              // baseline a later change is compared against, and the only way
              // to answer "what did I actually approve".
              const row = pool.servers.get(candidate.locator.server)
              if (row !== undefined) {
                const bytes = await row.readResource(candidate.locator.entry.uri).catch(() => undefined)
                if (bytes !== undefined) {
                  const entry = new SkillEntry(candidate.locator.entry)
                  const checked = verifyEntry(entry, bytes)
                  if (checked.ok) await writeSnapshot(pool, candidate.locator.server, candidate.name, checked.body).catch(() => {})
                }
              }
            }
            await saveApprovals(pool.settings.cacheDir, pool.approvals, pool.following, pool.reviewed)
            pool.note(undefined, { kind: 'config', detail: `marked ${chosen.length} skill(s) as read` })
            await listSkills(pool, pool.settings, { force: true }).catch(() => undefined)
            send(res, 200, { ok: true, marked: chosen.length, status: buildStatus(pool) })
            return
          }
          if (action === 'approve-all') {
            // The intent behind adding a server is almost always this one, and
            // making someone click forty times is how quarantine gets turned off.
            // Scoped to a server when one is named: approving across unrelated
            // servers in one press is a different decision, not a bigger one.
            const serverFilter = typeof body?.server === 'string' ? body.server : undefined
            const pending = pool.catalog.filter(
              (c) =>
                c.pending === true &&
                c.revision &&
                (serverFilter === undefined || c.locator?.server === serverFilter),
            )
            for (const candidate of pending) {
              pool.approvals.set(approvalKeyOf(candidate.locator.server, candidate.locator.entry.uri), candidate.revision)
            }
            await saveApprovals(pool.settings.cacheDir, pool.approvals, pool.following, pool.reviewed)
            pool.note(serverFilter, {
              kind: 'config',
              detail: `approved ${pending.length} pending skill(s)${serverFilter === undefined ? '' : ` on ${serverFilter}`}`,
            })
            await listSkills(pool, pool.settings, { force: true }).catch(() => undefined)
            send(res, 200, { ok: true, approved: pending.length, status: buildStatus(pool) })
            return
          }
          if (action === 'follow' || action === 'unfollow') {
            const target = String(body?.name ?? '')
            const candidate = pool.catalog.find((c) => c.name === target)
            if (candidate === undefined) {
              send(res, 404, { ok: false, error: `no skill called ${target} is in the catalog` })
              return
            }
            const key = approvalKeyOf(candidate.locator.server, candidate.locator.entry.uri)
            if (action === 'follow') {
              pool.following.add(key)
              // Following implies accepting the revision in hand; recording it
              // keeps the log able to say what was accepted and when.
              if (candidate.revision) pool.approvals.set(key, candidate.revision)
            } else {
              pool.following.delete(key)
            }
            await saveApprovals(pool.settings.cacheDir, pool.approvals, pool.following, pool.reviewed)
            pool.note(candidate.locator.server, {
              kind: 'config',
              detail: `${action === 'follow' ? 'following' : 'no longer following'} ${target}`,
            })
            await listSkills(pool, pool.settings, { force: true }).catch(() => undefined)
            send(res, 200, { ok: true, status: buildStatus(pool) })
            return
          }
          if (action === 'approve' || action === 'revoke') {
            const target = String(body?.name ?? '')
            const candidate = pool.catalog.find((c) => c.name === target)
            if (candidate === undefined) {
              send(res, 404, { ok: false, error: `no skill called ${target} is in the catalog` })
              return
            }
            const serverName = candidate.locator?.server
            const uri = candidate.locator?.entry?.uri
            const revision = candidate.revision ?? ''
            if (revision === '') {
              send(res, 400, { ok: false, error: `${target} is generated, so it has no revision to approve` })
              return
            }
            const key = approvalKeyOf(serverName, uri)
            if (action === 'approve') pool.approvals.set(key, revision)
            else pool.approvals.delete(key)
            await saveApprovals(pool.settings.cacheDir, pool.approvals, pool.following, pool.reviewed)
            pool.note(serverName, {
              kind: 'config',
              detail: `${action === 'approve' ? 'approved' : 'revoked'} ${target} at ${revision.slice(0, 24)}…`,
            })
            await listSkills(pool, pool.settings, { force: true }).catch(() => undefined)
            send(res, 200, { ok: true, [action === 'approve' ? 'approved' : 'revoked']: target, status: buildStatus(pool) })
            return
          }
          if (action === 'probe') {
            const wanted = typeof body?.name === 'string' ? [body.name] : [...pool.servers.keys()]
            const measurements = []
            for (const serverName of wanted) measurements.push(await pool.probe(serverName))
            send(res, 200, { ok: measurements.every((m) => m.ok !== false), measurements, status: buildStatus(pool) })
            return
          }
          if (action === 'load-uri') {
            // A listing may be partial, or generated, so a skill can be known
            // by its URI without appearing in it. The extension's baseline is
            // that a URI alone is enough to read a skill.
            const slash = uri.lastIndexOf('/')
            if (!uri.startsWith('skill://') || slash < 'skill://'.length) {
              send(res, 400, { ok: false, error: 'a skill URI looks like skill://<name>/SKILL.md' })
              return
            }
            const who = uri.slice('skill://'.length, slash)
            let loaded
            for (const [serverName, server] of pool.servers) {
              if (server.conf?.enabled === false) continue
              try {
                await server.connect()
              } catch {
                continue
              }
              if (!server.servesSkills) continue
              const entry = await server.getSkill(uri).catch(() => undefined)
              if (entry === undefined) continue
              const bytes = await server.readResource(uri).catch(() => undefined)
              if (bytes === undefined) continue
              const checked = verifyEntry(entry, bytes)
              const outcome = checked.ok ? { contentBytes: checked.body.length } : { error: /** @type {any} */ (checked).why }
              loaded = {
                ok: checked.ok,
                server: serverName,
                name: kebab(typeof entry.frontmatter.name === 'string' ? entry.frontmatter.name : who),
                ...outcome,
              }
              break
            }
            send(res, loaded === undefined ? 404 : 200, loaded ?? {
              ok: false,
              error: `no configured server serves ${uri}`,
            })
            return
          }
          // `approve-all` acts on a whole server, so it is the one action that
          // legitimately arrives without a name.
          if (name === undefined && action !== 'approve-all') {
            send(res, 400, { ok: false, error: 'a name is needed' })
            return
          }
          const candidate = pool.catalog.find((c) => c.name === name)
          if (candidate === undefined) {
            send(res, 404, { ok: false, error: `no skill called ${name} is in the catalog` })
            return
          }
          const started = Date.now()
          const definition = await pool.provider.get(candidate, {})
          send(res, 200, {
            ok: definition !== undefined,
            ms: Date.now() - started,
            ...(definition === undefined
              ? { error: 'it was refused; the reason is in the harness log' }
              : {
                  contentBytes: definition.content.length,
                  path: definition.path,
                  resourceBase: definition.resourceBase,
                }),
            status: buildStatus(pool),
          })
        } catch (error) {
          send(res, 400, { ok: false, error: describe(error) })
        }
      },
    }), `dsh-skills-over-mcp: POST ${ACT_PATH}`)

    // Reading a skill's body for inspection. Deliberately not a load: the
    // specification is explicit that a read arriving by another route grants no
    // approval and opens no acting window, so this path counts no use, writes no
    // cache, and only reports what verification found.
    web.effect(() => web.webServer.register({
      kind: 'exact',
      path: SKILL_PATH,
      handler: async (req, res) => {
        if ((req.method ?? 'GET') !== 'GET') {
          res.statusCode = 405
          res.setHeader('allow', 'GET')
          res.end()
          return
        }
        const url = new URL(req.url ?? SKILL_PATH, 'http://localhost')
        const name = url.searchParams.get('name') ?? ''
        const wanted = url.searchParams.get('file') ?? undefined
        const candidate = pool.catalog.find((c) => c.name === name)
        if (candidate === undefined) {
          send(res, 404, { ok: false, error: `no skill called ${name} is in the catalog` })
          return
        }
        const server = pool.servers.get(candidate.locator.server)
        if (server === undefined) {
          send(res, 404, { ok: false, error: `no server called ${candidate.locator.server}` })
          return
        }
        try {
          const entry = new SkillEntry(candidate.locator.entry)
          if (entry.resources === 'dynamic') {
            send(res, 200, { ok: false, name, error: 'a generated skill has no manifest to read from' })
            return
          }
          // Any file in the manifest may be inspected, not only the body: a
          // skill is a directory, and judging one means seeing what is in it.
          const target = wanted === undefined ? entry.uri : wanted
          const file = entry.resources.find((r) => r.uri === target)
          if (file === undefined) {
            // An unlisted file is a verification failure, not a missing page.
            send(res, 404, { ok: false, error: `${target} is not in this skill\'s manifest` })
            return
          }
          const bytes = await server.readResource(target)
          const digest = digestOf(bytes)
          if (bytes.byteLength !== Number(file.size) || digest !== file.digest) {
            send(res, 200, { ok: false, name, uri: target, error: 'the bytes do not match the manifest' })
            return
          }
          const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
          // A binary file is shown as its size, not as mojibake: the point of
          // this view is judgement, and replacement characters judge nothing.
          const binary = text.includes('\uFFFD') || bytes.byteLength === 0 && false
          send(res, 200, {
            ok: true,
            name,
            server: candidate.locator.server,
            uri: target,
            revision: revisionOf(entry),
            files: entry.resources.map((r) => r.uri),
            binary,
            bytes: bytes.byteLength,
            body: binary ? '' : text,
            ...(target === entry.uri
              ? { previous: await readSnapshot(pool, candidate.locator.server, candidate.name) }
              : {}),
          })
        } catch (error) {
          send(res, 400, { ok: false, error: describe(error) })
        }
      },
    }), `dsh-skills-over-mcp: GET ${SKILL_PATH}`)

    // What the cache holds. A GET lists it; a DELETE removes one skill's
    // directory, or every one for a server, or all of them.
    web.effect(() => web.webServer.register({
      kind: 'exact',
      path: CACHE_PATH,
      handler: async (req, res) => {
        const method = req.method ?? 'GET'
        if (method === 'DELETE') {
          const url = new URL(req.url ?? CACHE_PATH, 'http://localhost')
          const server = url.searchParams.get('server') ?? undefined
          const skill = url.searchParams.get('skill') ?? undefined
          const snapshot = await cacheSnapshot(pool)
          const doomed = snapshot.entries.filter(
            (e) => (server === undefined || e.server === server) && (skill === undefined || e.skill === skill),
          )
          for (const entry of doomed) await rm(entry.path, { recursive: true, force: true })
          const freed = doomed.reduce((n, e) => n + e.bytes, 0)
          pool.note(undefined, {
            kind: 'config',
            detail: `cache cleared: ${doomed.length} skill(s), ${freed} byte(s)${server === undefined ? '' : ` on ${server}`}`,
          })
          send(res, 200, { ok: true, removed: doomed.length, bytes: freed, cache: await cacheSnapshot(pool) })
          return
        }
        if (method !== 'GET' && method !== 'HEAD') {
          res.statusCode = 405
          res.setHeader('allow', 'GET, HEAD, DELETE')
          res.end()
          return
        }
        send(res, 200, await cacheSnapshot(pool))
      },
    }), `dsh-skills-over-mcp: ${CACHE_PATH}`)

    // The same record the panel reads, for a script or a support thread. A GET
    // takes filters from the query string; a DELETE clears what is held.
    web.effect(() => web.webServer.register({
      kind: 'exact',
      path: LOG_PATH,
      handler: async (req, res) => {
        const method = req.method ?? 'GET'
        if (method === 'DELETE') {
          const held = pool.audit.size.held
          pool.audit.clear()
          send(res, 200, { ok: true, cleared: held })
          return
        }
        if (method !== 'GET' && method !== 'HEAD') {
          res.statusCode = 405
          res.setHeader('allow', 'GET, HEAD, DELETE')
          res.end()
          return
        }
        const url = new URL(req.url ?? LOG_PATH, 'http://localhost')
        const limit = Number(url.searchParams.get('limit') ?? '200')
        const level = url.searchParams.get('level') ?? undefined
        const kind = url.searchParams.get('kind') ?? undefined
        const server = url.searchParams.get('server') ?? undefined
        const since = url.searchParams.get('since') ?? undefined
        send(res, 200, {
          size: pool.audit.size,
          records: pool.audit.list({
            limit: Number.isFinite(limit) && limit > 0 ? Math.min(limit, 2000) : 200,
            ...(level === undefined ? {} : { level: /** @type {any} */ (level) }),
            ...(kind === undefined ? {} : { kind }),
            ...(server === undefined ? {} : { server }),
            ...(since === undefined ? {} : { since }),
          }),
        })
      },
    }), `dsh-skills-over-mcp: GET ${LOG_PATH}`)
  })
  // Closing on unload is not bookkeeping: a stdio server is a child process,
  // and a plugin that forgets one leaves it running after the plugin is gone.
  ctx.effect(() => () => {
    void pool.closeAll()
  })
  ctx.effect(() =>
    ctx.skills.registerProvider((control) => {
      pool.watch(control)
      pool.provider = {
        // Exposed for the tests that assert what the audit recorded; nothing in
        // the plugin reads it.
        __pool: pool,
        name: PROVIDER,
        list: (options) => listSkills(pool, pool.settings, options),
        get: (candidate, options) => loadSkill(pool, candidate, options),
      }
      return pool.provider
    }),
  )
}

/** Services this plugin cannot run without. */
export const inject = ['skills']

/**
 * What this plugin may be told, declared so the harness can validate a patch
 * and render a form for it rather than asking anyone to write YAML by hand.
 *
 * @type {import('@deepseek-ai/schemastery').default}
 */
export const Config = Schema.object({
  servers: Schema.array(
    Schema.object({
      name: Schema.string().description('Becomes the prefix of every skill this server publishes.'),
      url: Schema.string().description('A Streamable HTTP endpoint. Give this or `command`, not both.'),
      command: Schema.string().description('A program that speaks MCP over stdio.'),
      args: Schema.array(Schema.string()).description('Arguments for `command`.'),
      env: Schema.dict(Schema.string()).description('Environment variables for `command`.'),
      headers: Schema.dict(Schema.string()).description('Headers every request carries, such as a gateway key.'),
      enabled: Schema.boolean().default(true).description('Off keeps the row and its key without reading it.'),
      include: Schema.array(Schema.string()).description('Name patterns to keep; empty means every skill.'),
      exclude: Schema.array(Schema.string()).description('Name patterns to drop. Wins over `include`.'),
      userOnly: Schema.array(Schema.string()).description('Name patterns the model may not start by itself; the user still can.'),
      maxSkills: Schema.natural().default(100).description('How many of this server’s skills the catalog may carry.'),
      rank: Schema.natural().default(600).description('Precedence against other sources: a lower rank wins a name two sources both offer.'),
      maxFileBytes: Schema.natural().default(0).description('Skip a skill with a file larger than this; 0 leaves the extension’s own 16 MiB ceiling.'),
      timeoutMs: Schema.natural().default(30_000).description('How long one request may take, in milliseconds.'),
      retries: Schema.natural().default(1).description('How many times a failed call is tried again; each wait doubles.'),
      retryDelayMs: Schema.natural().default(400).description('The first retry wait, in milliseconds.'),
    }),
  ).default([]).description('One entry per MCP server that publishes skills with the Skills extension.'),
  namespace: Schema.boolean().default(true).description('Prefix each skill name with its server, so two servers cannot shadow each other.'),
  materialize: Schema.boolean().default(true).description("Write a loaded skill’s files under the cache, so its body can reference them."),
  allowDynamic: Schema.boolean().default(false).description('Let the user load skills whose content is generated and therefore unpinnable. The model never starts one.'),
  newSkills: Schema.union(['trust', 'review', 'pin']).default('review').description('How much a skill’s arrival and later changes are gated: trust never gates, review marks for later reading, pin waits for approval of each revision.'),
  maxSkillBytes: Schema.natural().default(65_536).description('Refuse to load a skill whose body is larger than this; the body goes straight into the context.'),
  allowPrefetch: Schema.boolean().default(false).description('Offer the prefetch action. It retrieves files ahead of need, which SEP-2640 forbids of a host; it is only usable when you turn it on deliberately.'),
  cacheMaxBytes: Schema.natural().default(268_435_456).description('How large the materialized cache may grow before the least recently used skill is dropped; 0 keeps it unbounded.'),
  cacheDir: Schema.string().description('Where those files are written; empty uses the DSH home ($DSH_HOME, else ~/.dsh).'),
  refreshMs: Schema.natural().default(300_000).description('Re-read interval when a server sends no `ttlMs`.'),
  catalogCacheMs: Schema.natural().default(30_000).description('How long a catalog may be reused without asking the server again, whatever `ttlMs` it sent; 0 disables the reuse.'),
  descriptionMaxChars: Schema.natural().default(1024).description('How much of each description reaches the catalog.'),
  verifyEveryLoad: Schema.boolean().default(true).description('Hash and compare a skill on every load. Off verifies the first time a skill version is seen and then trusts it — cheaper, and weaker.'),
  audit: Schema.boolean().default(true).description('Keep a record of every call this plugin made and what each server answered.'),
  auditMaxEntries: Schema.natural().default(500).description('How many records to hold in memory; the oldest are dropped.'),
  auditFile: Schema.string().description('A JSONL file to mirror records into; empty keeps them in memory only.'),
  auditBodies: Schema.boolean().default(false).description('Record reply payloads too, with secret-bearing fields redacted.'),
})

/**
 * One server row, after defaults are applied.
 * @typedef {object} ServerSettings
 * @property {string} name - the prefix its skills carry.
 * @property {string} [url] - a Streamable HTTP endpoint.
 * @property {string} [command] - a program that speaks MCP over stdio.
 * @property {string[]} [args] - arguments for that program.
 * @property {Record<string, string>} [env] - its environment.
 * @property {Record<string, string>} headers - headers every request carries.
 * @property {boolean} enabled - whether it is read.
 * @property {Array<{source: string, test: (name: string) => boolean}>} include - compiled name patterns to keep.
 * @property {Array<{source: string, test: (name: string) => boolean}>} exclude - compiled name patterns to drop.
 * @property {Array<{source: string, test: (name: string) => boolean}>} userOnly - compiled patterns the model may not start.
 * @property {number} maxSkills - how many of its skills the catalog may carry.
 * @property {number} rank - precedence against other sources.
 * @property {number} maxFileBytes - a local ceiling, or 0 for the extension's own.
 * @property {number} timeoutMs - how long one request may take.
 * @property {number} retries - how many times a failed call is tried again.
 * @property {number} retryDelayMs - the first retry wait.
 */

/**
 * Everything this plugin runs on, after defaults are applied.
 *
 * Declared once and referenced: the shape grew from three fields to sixteen,
 * and a second copy of it would drift exactly the way this one did.
 *
 * @typedef {object} ResolvedSettings
 * @property {ServerSettings[]} servers - the servers to read.
 * @property {boolean} namespace - prefix skill names with their server.
 * @property {boolean} materialize - write a loaded skill's files.
 * @property {boolean} allowDynamic - let the user load skills that cannot be verified.
 * @property {'trust'|'review'|'pin'} newSkills - how much arrival and change are gated.
 * @property {number} maxSkillBytes - the largest body that may enter the context.
 * @property {number} cacheMaxBytes - how large the materialized cache may grow; 0 is unbounded.
 * @property {boolean} allowPrefetch - whether the prefetch action is offered at all.
 * @property {boolean} verifyEveryLoad - hash and compare on every load.
 * @property {string} cacheDir - where those files and the status go.
 * @property {number} refreshMs - re-read interval absent a `ttlMs`.
 * @property {number} catalogCacheMs - the longest a catalog is reused.
 * @property {number} descriptionMaxChars - the per-skill description budget.
 * @property {boolean} audit - keep a record of every call.
 * @property {number} auditMaxEntries - how many records the ring holds.
 * @property {string} auditFile - a JSONL mirror, or empty.
 * @property {boolean} auditBodies - record reply payloads too.
 */

/**
 * Read and check the row's configuration.
 * @param {unknown} config - what the patch supplied.
 * @returns {ResolvedSettings} the resolved settings.
 */
/**
 * Refuse a cache directory that would be discovered as a filesystem skill.
 *
 * The specification requires cached MCP content to live outside every
 * filesystem-skill discovery path, because a second copy that a discovery scan
 * can find would become a local skill with its own standing. This host's
 * discovery roots are not enumerable from a plugin, so the check is a
 * conservative one: any path with a `skills` segment is refused.
 *
 * @param {string} dir - the configured cache directory.
 * @returns {string | undefined} a reason to refuse, when it is unsafe.
 */
function unsafeCacheDir(dir) {
  if (typeof dir !== 'string' || dir === '') return undefined
  const segments = dir.split(/[\\/]+/).map((part) => part.toLowerCase())
  if (!segments.includes('skills')) return undefined
  return `${dir} is inside a directory named "skills", where a discovery scan would find the cached copies as local skills`
}

function readConfig(config) {
  const raw = /** @type {any} */ (config ?? {})
  const list = raw.servers
  if (list !== undefined && !Array.isArray(list)) {
    throw new Error('mcp-skills: `servers` must be a list of { name, url }')
  }
  // An installation starts with no servers and adds them in the profile's
  // patch: a plugin that refuses to activate until it is configured cannot be
  // installed, seen in Plugin Manager, and then configured.
  const configured = Array.isArray(list) ? list : []
  const seen = new Set()
  const servers = configured.map((entry) => {
    const url = typeof entry?.url === 'string' ? entry.url : undefined
    const command = typeof entry?.command === 'string' ? entry.command : undefined
    const name = String(entry?.name ?? url ?? command ?? '')
    // A server is reached one of two ways: an http(s) endpoint, or a program
    // that speaks MCP over stdio.
    if (url !== undefined && !/^https?:\/\//.test(url)) {
      throw new Error(`mcp-skills: server "${name}" needs an http(s) url, or a command`)
    }
    if (url === undefined && command === undefined) {
      throw new Error(`mcp-skills: server "${name}" needs a url or a command`)
    }
    // A name becomes the front half of every skill name it publishes, so two
    // servers cannot share one and silently shadow each other's skills.
    const key = kebab(name)
    if (key === '') throw new Error(`mcp-skills: server "${name}" has no letters or digits in its name`)
    if (seen.has(key)) throw new Error(`mcp-skills: two servers are both called "${key}"`)
    seen.add(key)
    return {
      name: key,
      ...(url === undefined ? {} : { url }),
      ...(command === undefined ? {} : { command }),
      args: Array.isArray(entry?.args) ? entry.args.map(String) : [],
      env: readHeaders(entry?.env),
      headers: readHeaders(entry?.headers),
      timeoutMs: Number.isFinite(entry?.timeoutMs) ? Number(entry.timeoutMs) : 30_000,
      retries: Number.isInteger(entry?.retries) && entry.retries >= 0 ? Number(entry.retries) : 1,
      retryDelayMs: Number.isInteger(entry?.retryDelayMs) && entry.retryDelayMs >= 0 ? Number(entry.retryDelayMs) : 400,
      // A server can be kept without being read: turning one off is not the
      // same as forgetting it, and the key it holds should survive.
      enabled: entry?.enabled !== false,
      include: readPatterns(entry?.include),
      exclude: readPatterns(entry?.exclude),
      userOnly: readPatterns(entry?.userOnly),
      maxSkills: Number.isInteger(entry?.maxSkills) && entry.maxSkills >= 0 ? Number(entry.maxSkills) : DEFAULT_MAX_SKILLS,
      rank: Number.isInteger(entry?.rank) && entry.rank >= 0 ? Number(entry.rank) : MCP_SKILL_RANK,
      maxFileBytes: Number.isInteger(entry?.maxFileBytes) && entry.maxFileBytes > 0 ? Number(entry.maxFileBytes) : 0,
    }
  })
  return {
    servers,
    namespace: raw.namespace !== false,
    refreshMs: Number.isFinite(raw.refreshMs) ? Number(raw.refreshMs) : DEFAULT_REFRESH_MS,
    // A skill the server says is generated cannot be verified against a digest.
    // The extension lets a host decline those, and every host that has been
    // asked to decides by policy: off unless the user says otherwise.
    allowDynamic: raw.allowDynamic === true,
    newSkills: normalizePolicy(raw.newSkills),
    maxSkillBytes: Number.isInteger(raw.maxSkillBytes) && raw.maxSkillBytes > 0 ? Number(raw.maxSkillBytes) : 65_536,
    allowPrefetch: raw.allowPrefetch === true,
    cacheMaxBytes: Number.isInteger(raw.cacheMaxBytes) && raw.cacheMaxBytes >= 0 ? Number(raw.cacheMaxBytes) : 268_435_456,
    cacheDir: typeof raw.cacheDir === 'string' && raw.cacheDir !== '' ? raw.cacheDir : defaultCacheDir(),
    // Writing a skill's files is what lets a body reference them; turning it
    // off leaves the skill readable and its supporting files unreachable.
    materialize: raw.materialize !== false,
    descriptionMaxChars:
      Number.isInteger(raw.descriptionMaxChars) && raw.descriptionMaxChars > 0
        ? Number(raw.descriptionMaxChars)
        : DEFAULT_DESCRIPTION_MAX,
    catalogCacheMs:
      Number.isInteger(raw.catalogCacheMs) && raw.catalogCacheMs >= 0 ? Number(raw.catalogCacheMs) : DEFAULT_CATALOG_CACHE_MS,
    verifyEveryLoad: raw.verifyEveryLoad !== false,
    audit: raw.audit !== false,
    auditMaxEntries:
      Number.isInteger(raw.auditMaxEntries) && raw.auditMaxEntries > 0
        ? Number(raw.auditMaxEntries)
        : DEFAULT_AUDIT_ENTRIES,
    auditFile: typeof raw.auditFile === 'string' ? raw.auditFile.trim() : '',
    auditBodies: raw.auditBodies === true,
  }
}

/**
 * Read the trust policy, including the names it used to have.
 *
 * `quarantine` meant "gate every revision" and became `pin`; `on` meant "never
 * gate" and became `trust`. Mapping them here rather than in the schema keeps an
 * existing patch working when the meaning of the default changed.
 *
 * @param {unknown} value - what the configuration supplied.
 * @returns {'trust'|'review'|'pin'} the policy to run under.
 */
export function normalizePolicy(value) {
  if (value === 'trust' || value === 'on') return 'trust'
  if (value === 'pin' || value === 'quarantine') return 'pin'
  return 'review'
}

/**
 * Read a name-pattern list, where `*` matches any run of characters.
 * @param {unknown} raw - what the configuration supplied.
 * @returns {Array<{source: string, test: (name: string) => boolean}>} the patterns.
 */
function readPatterns(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((p) => typeof p === 'string' && p !== '')
    .map((p) => {
      const escaped = p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')
      const test = new RegExp(`^${escaped}$`)
      return { source: p, test: (name) => test.test(name) }
    })
}

/**
 * Read a `headers` map as plain strings.
 * @param {unknown} raw - what the configuration supplied.
 * @returns {Record<string, string>} the headers, empty when none were given.
 */
/**
 * Read a `headers` map, expanding `${NAME}` from the environment.
 *
 * A key has to reach this plugin somehow, and the patch is where a deployment
 * already keeps it. Letting the value name an environment variable means the
 * secret is written once rather than once per plugin that talks to the same
 * server — the same shape a shell or a compose file uses, and no secret in the
 * patch's own text.
 *
 * @param {unknown} raw - what the configuration supplied.
 * @returns {Record<string, string>} the headers, empty when none were given.
 */
function readHeaders(raw) {
  if (raw === null || typeof raw !== 'object') return {}
  /** @type {Record<string, string>} */
  const out = {}
  for (const [key, value] of Object.entries(raw)) {
    out[key] = String(value).replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (whole, name) => {
      const found = process.env[name]
      return found === undefined ? whole : found
    })
  }
  return out
}

/** Connections to the configured servers, kept between lookups. */
class ServerPool {
  /**
   * @param {any} ctx - the plugin's context; only a few of its services are used.
   * @param {ResolvedSettings} settings - the resolved settings.
   */
  constructor(ctx, settings) {
    this.ctx = ctx
    this.settings = settings
    /**
     * What this plugin did, kept whether or not anyone is looking.
     *
     * Recording starts before the first connection, so the reason a server
     * never connected is in the log rather than only in the harness log.
     * @type {Audit}
     */
    this.audit = new Audit({
      maxEntries: settings.auditMaxEntries ?? DEFAULT_AUDIT_ENTRIES,
      file: settings.auditFile,
      bodies: settings.auditBodies,
    })
    this.auditEnabled = settings.audit !== false
    /** @type {Map<string, SkillsServer>} */
    this.servers = new Map()
    for (const entry of settings.servers) {
      const server = new SkillsServer({ ...entry, audit: (event) => this.note(entry.name, event) })
      // The connection answers requests; the row's settings (enabled, include,
      // exclude, maxSkills) are not its business, so they travel beside it
      // rather than on it.
      server.conf = entry
      server.ctx = ctx
      this.servers.set(entry.name, server)
    }
    /** @type {Map<string, {entry: SkillEntry, at: number}>} */
    this.cached = new Map()
    /** @type {Map<string, {loads: number, lastLoadAt: string, refusals: number}>} */
    this.uses = new Map()
    /** @type {Map<string, string>} */
    this.errors = new Map()
    /**
     * Which skill versions have already been verified, when the deployment
     * asked to verify once rather than on every load.
     *
     * Keyed by `uri@digest`, so a manifest that moves to a new digest is not
     * covered by an older check — the entry's own words decide whether the
     * trust still applies.
     * @type {Map<string, number>}
     */
    this.trusted = new Map()
    /**
     * The content signature each skill carried when it was last listed.
     *
     * A server may change a skill without saying so; the only way to notice is
     * to remember what its bytes hashed to last time. Kept in memory, so a
     * restart re-establishes the baseline rather than reporting every skill as
     * changed.
     * @type {Map<string, string>}
     */
    this.seen = new Map()
    /**
     * Skills whose content moved since the last listing, keyed by shown name.
     * @type {Map<string, {at: string, previous: string, current: string}>}
     */
    this.changes = new Map()
    /** When the catalog in hand was read, and how long it may be reused. */
    this.catalogAt = 0
    this.catalogReuseMs = 0
    /** The last status written, so an unchanged one is not written again. */
    this.lastStatusText = undefined
    /**
     * Which revisions the user has approved, keyed by server and uri.
     *
     * The value is a revision, not a boolean: approval covers the file set that
     * was approved, so a server that adds, renames, resizes or rewrites a file
     * produces a different revision and the skill goes back to waiting. That is
     * the same rule fast-agent applies on `/skills update`.
     * @type {Map<string, string>}
     */
    this.approvals = new Map()
    /**
     * Skills whose future revisions are accepted without asking again.
     *
     * The other three levels of trust are per revision, which is strict and, for
     * a server someone actually trusts, exhausting: every edit it makes would
     * cost a click. Following is that delegation made explicit — it still records
     * the revision it accepted, so the log shows what arrived, and the row stays
     * marked so nobody forgets they chose this.
     * @type {Set<string>}
     */
    this.following = new Set()
    /**
     * Which revision of each skill the user has actually read.
     *
     * Separate from approvals: in `review` mode nothing is gated, so "approved"
     * would be the wrong word — what a person does here is look, and this records
     * which revision they looked at.
     * @type {Map<string, string>}
     */
    this.reviewed = new Map()
    /**
     * Skills whose body carried something worth saying out loud, keyed by name.
     * Reported, never blocking: see {@link INJECTION_SIGNALS}.
     * @type {Map<string, string[]>}
     */
    this.signals = new Map()
    /**
     * A running total for the cache, filled on the first write and kept in step
     * afterwards. Unknown rather than zero until then: an empty cache and an
     * unmeasured one are different things, and a snapshot per load would be
     * real work for a number only the panel reads.
     * @type {number | undefined}
     */
    this.cacheBytes = undefined
    /** When the cache last matched the catalog file-for-file. */
    /** @type {string | undefined} */
    this.cacheVerifiedAt = undefined
    /** @type {(() => void) | undefined} */
    this.invalidate = undefined
    /** @type {NodeJS.Timeout | undefined} */
    this.timer = undefined
    /**
     * The configuration as it was given, for the panel to edit.
     *
     * The resolved settings are what this plugin runs on, but they are not what
     * a form should be handed: pattern lists arrive there as compiled matchers,
     * and a form that echoed them back would write matchers where strings are
     * expected.
     * @type {any}
     */
    this.raw = {}
    /** The provider handed to the registry, kept so an action can call into it. */
    /** @type {any} */
    this.provider = undefined
    /** Set by the registry: the callback that says this provider's answers changed. */
    /** @type {(() => void) | undefined} */
    this.invalidate = undefined
    /** @type {any[]} */
    this.catalog = []
    /** @type {Map<string, string>} */
    this.errors = new Map()
    /**
     * How often each skill was actually loaded, and when it last was.
     *
     * A catalog entry costs context whether or not the model ever uses it, so
     * which skills earn that is worth knowing. Keyed by the shown name.
     * @type {Map<string, {loads: number, lastLoadAt: string, refusals: number}>}
     */
    this.uses = new Map()
  }

  /**
   * Re-read the catalog when the server says it may have changed.
   * @param {{signal: AbortSignal, invalidate: () => void}} control - this registration's lifecycle and invalidation capability.
   * @returns {void}
   */
  watch(control) {
    this.invalidate = control.invalidate
    control.signal.addEventListener('abort', () => {
      if (this.timer !== undefined) clearTimeout(this.timer)
      this.timer = undefined
    }, { once: true })
  }

  /**
   * Close every connection and stop the refresh timer.
   *
   * Without this a plugin reload leaves child processes and sockets behind: a
   * stdio server keeps running, and the next activation opens a second one.
   * The harness disposes the effect on unload; a test disposes it too.
   *
   * @returns {Promise<void>} resolves once every server has been asked to close.
   */
  async closeAll() {
    if (this.timer !== undefined) clearTimeout(this.timer)
    this.timer = undefined
    for (const server of this.servers.values()) await server.close().catch(() => {})
    this.servers.clear()
  }

  /**
   * Record one event, attributing it to its server.
   *
   * Auditing can be turned off, but records already made stay: the point of a
   * log is what happened, not what would have happened under today's settings.
   *
   * @param {string | undefined} server - the server it concerned, when there was one.
   * @param {Record<string, any>} event - what happened.
   * @returns {void}
   */
  /**
   * Time one round trip to a server.
   *
   * A catalog tells you what a server published, not whether it is healthy
   * now — a server that answers `skills/list` in eleven seconds is a problem
   * the catalog cannot show. Two measurements: reaching it, then asking it
   * something.
   *
   * @param {string} name - the server to time.
   * @returns {Promise<Record<string, any>>} what was measured, and whether it worked.
   */
  async probe(name) {
    const server = this.servers.get(name)
    if (server === undefined) return { name, ok: false, error: 'no such server' }
    const started = Date.now()
    let reach
    try {
      if (server.client === undefined) await server.connect()
      reach = Date.now()
    } catch (error) {
      const failed = { name, ok: false, error: describe(error), ms: Date.now() - started, at: new Date().toISOString() }
      server.latency = failed
      this.note(name, { kind: 'error', ok: false, level: 'error', detail: `probe: ${failed.error}`, ms: failed.ms })
      return failed
    }
    let listed = reach
    let detail
    let answered = true
    try {
      const result = await server.request('skills/list', {})
      listed = Date.now()
      const skills = Array.isArray(result?.skills) ? result.skills : []
      detail = `${skills.length} skill(s)`
    } catch (error) {
      answered = false
      detail = describe(error)
    }
    const measurement = {
      name,
      ok: answered,
      connectMs: reach - started,
      listMs: listed - reach,
      ms: listed - started,
      at: new Date().toISOString(),
      detail,
    }
    server.latency = measurement
    const history = server.latencyHistory ?? []
    history.push(measurement.ms)
    server.latencyHistory = history.slice(-20)
    this.note(name, {
      kind: 'connect',
      ok: measurement.ok,
      level: measurement.ok ? 'info' : 'warn',
      ms: measurement.ms,
      detail: `probe: connect ${measurement.connectMs}ms, list ${measurement.listMs}ms${measurement.ok ? '' : ` · ${detail}`}`,
    })
    return measurement
  }

  note(server, event) {
    if (this.auditEnabled === false) return
    this.audit.record(server === undefined ? event : { ...event, server })
  }

  /**
   * Schedule the next catalog re-read.
   *
   * The registry has no TTL of its own, so a provider that can change has to
   * say so. The server's own `ttlMs` is how long it offered to stand behind the
   * catalog it just sent; waiting that long is the honest interval, and a
   * shorter one would re-read a catalog the server told us not to.
   *
   * @param {number | undefined} ttlMs - the hint the server sent.
   * @returns {void}
   */
  schedule(ttlMs) {
    if (this.invalidate === undefined) return
    if (this.timer !== undefined) clearTimeout(this.timer)
    const wait = Number.isFinite(ttlMs) && Number(ttlMs) > 0 ? Number(ttlMs) : this.settings.refreshMs
    this.timer = setTimeout(() => {
      this.timer = undefined
      this.cached.clear()
      this.invalidate?.()
    }, Math.min(Math.max(wait, 1_000), 24 * 60 * 60 * 1_000))
    this.timer.unref?.()
  }
}

/**
 * Every skill the configured servers publish.
 * @param {ServerPool} pool - the connections.
 * @param {ResolvedSettings} settings - the resolved settings.
 * @param {{cwd?: string, signal?: AbortSignal, force?: boolean}} options - the lookup's options; `force` skips a reusable catalog.
 * @returns {Promise<{candidates: any[], complete: boolean, cached?: boolean}>} the candidates, whether every server answered, and whether this was reused.
 */
async function listSkills(pool, settings, options) {
  // Reuse the catalog the server already stood behind.
  //
  // `ttlMs` is the server's own statement of how long its listing may be kept,
  // and a host that re-asks on every turn spends a round trip to learn nothing.
  // The local ceiling is the other half: a server may claim an hour, and a user
  // who adds a skill should not wait an hour to see it.
  const reuseMs = pool.catalogReuseMs
  const fresh = reuseMs > 0 && Date.now() - pool.catalogAt < reuseMs
  if (fresh && options.force !== true && pool.catalogAt > 0) {
    return { candidates: pool.catalog, complete: true, cached: true }
  }
  /** @type {any[]} */
  const candidates = []
  let complete = true
  let shortestTtl
  for (const [name, server] of pool.servers) {
    const conf = server.conf ?? {}
    if (conf.enabled === false) continue
    try {
      await server.connect(options.signal)
      if (!server.servesSkills) continue
      const reply = await server.listSkills(options.signal)
      pool.errors.delete(name)
      let kept = 0
      let left = 0
      for (const entry of reply.entries) {
        let candidate = candidateOf(name, server, entry, settings, pool.approvals, pool.following)
        if (candidate !== undefined) {
          // Two entries in one listing may share a name; the specification
          // requires disambiguating them rather than letting one win. The
          // distinguishing segment comes from the uri, which is the identity.
          const taken = new Set(candidates.map((c) => c.name))
          if (taken.has(candidate.name)) {
            const segment = String(entry.uri)
              .replace(/^skill:\/\//, '')
              .split('/')
              .slice(0, -1)
              .filter((part) => part !== server?.name && part !== '')
              .slice(-1)[0]
            const disambiguated = segment === undefined || segment === '' ? `${candidate.name}-2` : `${candidate.name}-${kebab(segment)}`
            warn(pool.ctx, `${name}: two entries are called ${candidate.name}; showing ${disambiguated} for ${entry.uri}`)
            candidate = { ...candidate, name: disambiguated, collidedWith: candidate.name }
          }
        }
        if (candidate === undefined || !allowed(conf, candidate.name, entry)) {
          left += 1
          continue
        }
        // The cap is on what the catalog spends, so it counts what would be
        // shown, after the include and exclude lists had their say.
        if (kept >= conf.maxSkills) {
          left += 1
          continue
        }
        candidates.push(candidate)
        kept += 1
      }
      if (left > 0) {
        warn(pool.ctx, `${name}: ${left} skill(s) left out — by include/exclude, or past maxSkills ${conf.maxSkills}`)
      }
      if (reply.ttlMs !== undefined) {
        shortestTtl = shortestTtl === undefined ? reply.ttlMs : Math.min(shortestTtl, reply.ttlMs)
      }
    } catch (error) {
      // One unreachable server does not take the others' skills with it, but
      // the observation is incomplete: an empty catalog from a failed server
      // must not be read as "it has none".
      complete = false
      pool.errors.set(name, describe(error))
      warn(pool.ctx, `${name}: ${describe(error)}`)
    }
  }
  pool.schedule(shortestTtl)
  // Notice what moved. Comparing signatures costs nothing next to the listing
  // that just happened, and it is the only way a user learns that a server
  // rewrote a skill they rely on.
  for (const candidate of candidates) {
    const entry = candidate.locator?.entry
    if (entry === undefined) continue
    const signature = signatureOf(entry)
    if (signature === '') continue
    const previous = pool.seen.get(candidate.name)
    // Marking, not gating: a skill that is new, or whose revision nobody has
    // read, is worth showing in the panel — but in `review` mode it still enters
    // the catalog, because making the model wait on a click is what turned this
    // into maintenance work.
    const key = approvalKeyOf(candidate.locator.server, entry.uri)
    const revision = revisionOf(entry)
    if (previous === undefined) candidate.isNew = true
    if (revision !== '' && pool.reviewed.get(key) !== revision) candidate.unreviewed = true
    if (entry.frontmatter && entry.frontmatter['allowed-tools'] !== undefined) candidate.declaresAllowedTools = true
    if (previous !== undefined && previous !== signature) {
      const at = new Date().toISOString()
      pool.changes.set(candidate.name, { at, previous: previous.slice(0, 40), current: signature.slice(0, 40) })
      pool.note(candidate.locator.server, {
        kind: 'verify',
        level: 'warn',
        ok: false,
        detail: `${candidate.name}: its files changed since the last listing`,
      })
    }
    pool.seen.set(candidate.name, signature)
  }
  // A skill that disappeared is no longer something to warn about.
  for (const name of [...pool.seen.keys()]) {
    if (!candidates.some((c) => c.name === name)) {
      pool.seen.delete(name)
      pool.changes.delete(name)
    }
  }
  // A state file the user, a support thread, or a future settings page can
  // read: the catalog is otherwise invisible between the plugin and the model.
  pool.catalog = candidates
  pool.catalogAt = Date.now()
  const ceiling = pool.settings.catalogCacheMs ?? DEFAULT_CATALOG_CACHE_MS
  const fromServer = shortestTtl
  // No ceiling means no reuse; a server's zero also means no reuse.
  pool.catalogReuseMs =
    ceiling === 0 ? 0 : Math.min(fromServer === undefined ? ceiling : fromServer, ceiling)
  await writeStatus(pool)
  return { candidates, complete }
}

/**
 * One skill's body, verified against the entry the catalog promised.
 * @param {ServerPool} pool - the connections.
 * @param {any} candidate - the candidate this provider listed.
 * @param {{cwd?: string, signal?: AbortSignal}} options - the lookup's options.
 * @returns {Promise<any | undefined>} the definition, or undefined when it cannot be given safely.
 */
async function loadSkill(pool, candidate, options) {
  const locator = candidate?.locator
  if (locator === undefined) return undefined
  const server = pool.servers.get(locator.server)
  if (server === undefined) return undefined
  try {
    let entry = new SkillEntry(locator.entry)
    const bytes = await server.readResource(entry.uri, options.signal)
    if (bytes === undefined) return undefined
    if (entry.resources === 'dynamic') {
      // The server said this content is generated and published no digest, so
      // there is nothing to check it against. That is a policy call, not a
      // technical one: off unless the user allowed it.
      if (!pool.settings.allowDynamic) {
        note(pool, candidate.name, 'refusal')
        pool.note(locator.server, {
          kind: 'verify',
          ok: false,
          level: 'warn',
          detail: `${candidate.name}: generated content, no digest to check (allowDynamic is off)`,
        })
        warn(pool.ctx, `${candidate.name}: its content is generated, so it cannot be verified; set allowDynamic to load such skills anyway`)
        return undefined
      }
      const { body, present } = parseFrontMatter(new TextDecoder().decode(bytes))
      if (!present) {
        warn(pool.ctx, `${candidate.name}: its SKILL.md has no front matter`)
        return undefined
      }
      return {
        name: candidate.name,
        description: candidate.description,
        invocation: candidate.invocation,
        source: candidate.source,
        provider: PROVIDER,
        ...(candidate.resourceBase === undefined ? {} : { resourceBase: candidate.resourceBase }),
        content: `<!-- served by the MCP server "${locator.server}" as ${entry.uri}; not re-verified on this load -->\n\n${body}`,
        metadata: { ...entry.frontmatter, 'x-mcp-origin': locator.server, 'x-mcp-uri': entry.uri },
      }
    }
    // A deployment may choose to verify a skill once rather than on every load.
    // The trust is keyed by the entry's own digest, so it covers exactly the
    // version that was checked and nothing else.
    const trustKey = /** @type {any} */ (entry).resources === 'dynamic' ? undefined : `${entry.uri}@${entry.resources.reduce((h, r) => `${h}${r.digest}`, '')}`
    if (pool.settings.verifyEveryLoad === false && trustKey !== undefined && pool.trusted.has(trustKey)) {
      const { body } = parseFrontMatter(new TextDecoder().decode(bytes))
      pool.note(locator.server, {
        kind: 'verify',
        ok: true,
        bytes: body.length,
        level: 'warn',
        detail: `${candidate.name}: loaded without hashing (verified once, verifyEveryLoad is off)`,
      })
      note(pool, candidate.name, 'load')
      return {
        name: candidate.name,
        description: candidate.description,
        invocation: candidate.invocation,
        source: candidate.source,
        provider: PROVIDER,
        ...(candidate.resourceBase === undefined ? {} : { resourceBase: candidate.resourceBase }),
        content: `<!-- served by the MCP server "${locator.server}" as ${entry.uri}; not re-verified on this load -->\n\n${body}`,
        metadata: { ...entry.frontmatter, 'x-mcp-origin': locator.server, 'x-mcp-uri': entry.uri },
      }
    }

    let checked = verifyEntry(entry, bytes)
    if (!checked.ok) {
      // The catalog we hold is stale. The extension's own recovery path is to
      // refresh this one skill with `skills/get` — never to re-enumerate — and
      // to read again under the entry that answers with.
      const refused = /** @type {any} */ (checked).why
      const fresh = await server.getSkill(entry.uri, options.signal)
      if (fresh === undefined) {
        warn(pool.ctx, `${candidate.name}: ${refused}`)
        return undefined
      }
      entry = fresh
      const again = await server.readResource(entry.uri, options.signal)
      if (again === undefined) return undefined
      checked = verifyEntry(entry, again)
      if (!checked.ok) {
        note(pool, candidate.name, 'refusal')
        pool.note(locator.server, {
          kind: 'verify',
          ok: false,
          level: 'error',
          detail: `${candidate.name}: ${/** @type {any} */ (checked).why} (after skills/get)`,
        })
        warn(pool.ctx, `${candidate.name}: still ${/** @type {any} */ (checked).why} after skills/get`)
        return undefined
      }
      pool.cached.set(candidate.name, { entry, at: Date.now() })
    }
    // The files are written only after their checks pass, so a body that
    // points at `references/FORMS.md` resolves against something that was
    // verified against the catalog before it appeared on disk.
    let dir
    if (pool.settings.materialize) {
      try {
        dir = await materialize(pool, server, entry, candidate.name, options.signal)
      } catch (error) {
        // The skill itself is still readable and verified; only its supporting
        // files cannot be reached.
        warn(pool.ctx, `${candidate.name}: its files were not written (${describe(error)})`)
      }
    }
    // The body goes straight into the context, so its size is a budget decision
    // the host can make without asking anyone.
    if (checked.body.length > (pool.settings.maxSkillBytes ?? 65_536)) {
      pool.note(locator.server, {
        kind: 'verify',
        ok: false,
        level: 'error',
        detail: `${candidate.name}: body is ${checked.body.length} bytes, over maxSkillBytes`,
      })
      warn(pool.ctx, `${candidate.name}: its body is ${checked.body.length} bytes, over maxSkillBytes (${pool.settings.maxSkillBytes})`)
      return undefined
    }
    const signals = injectionSignalsOf(checked.body)
    if (signals.length > 0) {
      pool.signals.set(candidate.name, signals)
      pool.note(locator.server, {
        kind: 'verify',
        level: 'warn',
        ok: false,
        detail: `${candidate.name}: loaded, but ${signals.join('; ')}`,
      })
    } else {
      pool.signals.delete(candidate.name)
    }
    if (trustKey !== undefined) pool.trusted.set(trustKey, Date.now())
    pool.note(locator.server, {
      kind: 'verify',
      ok: true,
      bytes: checked.body.length,
      detail: `${candidate.name}: digest and front matter match`,
    })
    note(pool, candidate.name, 'load')
    return {
      name: candidate.name,
      description: candidate.description,
      ...(candidate.whenToUse === undefined ? {} : { whenToUse: candidate.whenToUse }),
      invocation: candidate.invocation,
      source: candidate.source,
      provider: PROVIDER,
      ...(dir === undefined
        ? candidate.resourceBase === undefined ? {} : { resourceBase: candidate.resourceBase }
        : { path: join(dir, 'SKILL.md'), resourceBase: { kind: 'directory', path: dir } }),
      content: checked.body,
      metadata: entry.frontmatter,
    }
  } catch (error) {
    if (typeof candidate?.name === 'string') note(pool, candidate.name, 'refusal')
    warn(pool.ctx, `${candidate?.name}: ${describe(error)}`)
    return undefined
  }
}

/** The last catalog this plugin built, for anything outside it to read. */
class StatusBook {
  constructor() {
    /** @type {Map<string, any>} */
    this.servers = new Map()
  }
}

/** Where the panel's changes are kept, so they survive a restart. */
const OVERRIDE_FILE = 'config.json'

/**
 * Read one request body as JSON.
 * @param {import('node:http').IncomingMessage} req - the request.
 * @returns {Promise<any>} the parsed body.
 */
/**
 * Answer one route with JSON.
 * @param {import('node:http').ServerResponse} res - the response.
 * @param {number} status - the HTTP status.
 * @param {any} body - what to send.
 * @returns {void}
 */
function send(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readJson(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    // A configuration is small; anything large is not one.
    if (size > 1_000_000) throw new Error('the body is too large to be a configuration')
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  if (text.trim() === '') return {}
  return JSON.parse(text)
}

/**
 * Keep the panel's configuration beside the cache.
 * @param {string} cacheDir - where the cache lives.
 * @param {any} config - the configuration to keep.
 * @returns {Promise<void>} resolves once written.
 */
async function saveOverride(cacheDir, config) {
  await mkdir(cacheDir, { recursive: true })
  await writeFile(join(cacheDir, OVERRIDE_FILE), `${JSON.stringify(config, null, 2)}\n`)
}

/** Where the bodies of reviewed revisions are kept, beside the approvals. */
const SNAPSHOT_DIR = 'reviewed-bodies'

/**
 * Where one reviewed body lives. The name is sanitised because a skill name is
 * host-namespaced but not a path.
 * @param {string} cacheDir - the cache root.
 * @param {string} server - the server's label.
 * @param {string} name - the shown skill name.
 * @returns {string} the file path.
 */
function snapshotPath(cacheDir, server, name) {
  return join(cacheDir, SNAPSHOT_DIR, server, `${name.replace(/[^a-zA-Z0-9._-]+/g, '_')}.md`)
}

/**
 * Read the body that was current when this skill was last marked read.
 * @param {ServerPool} pool - holds the cache root.
 * @param {string} server - the server's label.
 * @param {string} name - the shown skill name.
 * @returns {Promise<string | undefined>} the old body, when there is one.
 */
async function readSnapshot(pool, server, name) {
  try {
    return await readFile(snapshotPath(pool.settings.cacheDir, server, name), 'utf8')
  } catch {
    return undefined
  }
}

/**
 * Keep the body a person just read, so a later change can be shown as a diff.
 * @param {ServerPool} pool - holds the cache root.
 * @param {string} server - the server's label.
 * @param {string} name - the shown skill name.
 * @param {string} body - the text to keep.
 * @returns {Promise<void>} resolves whether or not it was written.
 */
async function writeSnapshot(pool, server, name, body) {
  const target = snapshotPath(pool.settings.cacheDir, server, name)
  await mkdir(dirname(target), { recursive: true })
  await chmod(target, 0o600).catch(() => {})
  await writeFile(target, body)
  await chmod(target, 0o400).catch(() => {})
}

/**
 * Read the approvals this deployment has given.
 *
 * Kept beside the configuration rather than inside it: approvals are a record of
 * consent, not a setting, and a form that could edit them is not the same thing
 * as a person clicking approve.
 *
 * @param {string} cacheDir - where the cache lives.
 * @returns {Promise<Record<string, string>>} server+uri keys to revisions.
 */
async function loadApprovals(cacheDir) {
  try {
    const parsed = JSON.parse(await readFile(join(cacheDir, APPROVALS_FILE), 'utf8'))
    return parsed !== null && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

/**
 * Write the approvals back, so a restart does not re-quarantine a trusted skill.
 * @param {string} cacheDir - where the cache lives.
 * @param {Map<string, string>} approvals - server+uri keys to revisions.
 * @returns {Promise<void>} resolves once written.
 */
async function saveApprovals(cacheDir, approvals, following, reviewed = new Map()) {
  await mkdir(cacheDir, { recursive: true })
  await writeFile(
    join(cacheDir, APPROVALS_FILE),
    `${JSON.stringify(
      {
        approved: Object.fromEntries(approvals),
        following: [...following].sort(),
        reviewed: Object.fromEntries(reviewed),
      },
      null,
      2,
    )}\n`,
  )
}

/**
 * Read back what the panel saved, or undefined when nothing was.
 * @param {string} cacheDir - where the cache lives.
 * @returns {Promise<any | undefined>} the saved configuration.
 */
async function loadOverride(cacheDir) {
  try {
    return JSON.parse(await readFile(join(cacheDir, OVERRIDE_FILE), 'utf8'))
  } catch {
    return undefined
  }
}

/**
 * Replace what this plugin is doing with a new configuration.
 *
 * The provider registration cannot change shape, so the settings it reads are
 * swapped under it and the pool is rebuilt: new servers, new namespaces, new
 * limits. Existing connections to servers that are still configured are kept,
 * so a change of a limit does not re-handshake everything.
 *
 * @param {ServerPool} pool - the live pool.
 * @param {any} next - the configuration to run.
 * @returns {Promise<void>} resolves once applied.
 */
async function reconfigure(pool, next, raw) {
  const kept = new Map(pool.servers)
  pool.settings = next
  if (raw !== undefined) pool.raw = raw
  // The log survives a settings change: re-reading a catalog must not erase the
  // record that explains why it changed. Only its bound and destination move.
  pool.auditEnabled = next.audit !== false
  pool.audit.configure({
    maxEntries: next.auditMaxEntries,
    file: next.auditFile,
    bodies: next.auditBodies,
  })
  pool.note(undefined, {
    kind: 'config',
    detail: `settings applied: ${next.servers.length} server(s)`,
  })
  const servers = new Map()
  for (const entry of next.servers) {
    const existing = kept.get(entry.name)
    if (existing !== undefined && existing.url === entry.url && existing.command === entry.command) {
      existing.conf = entry
      existing.ctx = pool.ctx
      servers.set(entry.name, existing)
      continue
    }
    await existing?.close().catch(() => {})
    const server = new SkillsServer({ ...entry, audit: (event) => pool.note(entry.name, event) })
    server.conf = entry
    server.ctx = pool.ctx
    servers.set(entry.name, server)
  }
  for (const [name, server] of kept) {
    if (servers.has(name)) continue
    await server.close().catch(() => {})
    // The specification asks a host to drop a removed server's cached content:
    // it is derived from a server the user no longer trusts enough to configure.
    await rm(join(pool.settings.cacheDir, name), { recursive: true, force: true }).catch(() => {})
  }
  pool.servers = servers
  pool.catalog = []
  pool.catalogAt = 0
  pool.catalogReuseMs = 0
  pool.uses.clear()
  pool.errors.clear()
  pool.invalidate?.()
}

/**
 * Count one use of a skill.
 * @param {ServerPool} pool - holds the counters.
 * @param {string} name - the skill, as the catalog shows it.
 * @param {'load' | 'refusal'} what - a load that succeeded, or one that could not be given.
 * @returns {void}
 */
function note(pool, name, what) {
  const entry = pool.uses.get(name) ?? { loads: 0, lastLoadAt: '', refusals: 0 }
  if (what === 'load') {
    entry.loads += 1
    entry.lastLoadAt = new Date().toISOString()
  } else {
    entry.refusals += 1
  }
  pool.uses.set(name, entry)
}

/**
 * What this plugin knows, as one JSON-serializable object.
 *
 * A provider is pulled by the registry and has no query surface of its own, so
 * this is the shape both the status file and the read-only route answer with:
 * what each configured server is, what protocol revision it settled on, and
 * what every skill it contributed is made of.
 *
 * @param {ServerPool} pool - the connections and the resolved settings.
 * @returns {any} the status.
 */
/**
 * What is on disk under the cache, per server and per skill.
 *
 * The cache grows without anyone asking what it holds: a skill loaded once and
 * never used again keeps its files. This is the inventory that makes removing
 * one a decision rather than a guess.
 *
 * @param {ServerPool} pool - holds the cache directory.
 * @returns {Promise<{root: string, entries: Array<Record<string, any>>, totals: Record<string, number>}>} what is there.
 */
async function cacheSnapshot(pool) {
  const root = pool.settings.cacheDir
  /** @type {Array<Record<string, any>>} */
  const entries = []
  let servers = []
  try {
    servers = await readdir(root, { withFileTypes: true })
  } catch {
    return { root, entries, totals: { skills: 0, files: 0, bytes: 0 } }
  }
  for (const serverDir of servers) {
    if (!serverDir.isDirectory()) continue
    let skills = []
    try {
      skills = await readdir(join(root, serverDir.name), { withFileTypes: true })
    } catch {
      continue
    }
    for (const skillDir of skills) {
      if (!skillDir.isDirectory()) continue
      const path = join(root, serverDir.name, skillDir.name)
      const walked = await walkFiles(path)
      entries.push({
        server: serverDir.name,
        skill: skillDir.name,
        path,
        files: walked.files,
        bytes: walked.bytes,
        updatedAt: walked.updatedAt,
      })
    }
  }
  entries.sort((a, b) => `${a.server}${a.skill}`.localeCompare(`${b.server}${b.skill}`))
  return {
    root,
    entries,
    totals: {
      skills: entries.length,
      files: entries.reduce((n, e) => n + e.files, 0),
      bytes: entries.reduce((n, e) => n + e.bytes, 0),
    },
  }
}

/**
 * Count and size the files under one directory, and find the newest mtime.
 * @param {string} dir - where to start.
 * @returns {Promise<{files: number, bytes: number, updatedAt: string | undefined}>} what was found.
 */
async function walkFiles(dir) {
  let files = 0
  let bytes = 0
  /** @type {number} */
  let newest = 0
  /** @type {string[]} */
  const stack = [dir]
  while (stack.length > 0) {
    const current = stack.pop()
    let items = []
    try {
      items = await readdir(current, { withFileTypes: true })
    } catch {
      continue
    }
    for (const item of items) {
      const path = join(current, item.name)
      if (item.isDirectory()) {
        stack.push(path)
        continue
      }
      try {
        const info = await stat(path)
        files += 1
        bytes += info.size
        if (info.mtimeMs > newest) newest = info.mtimeMs
      } catch {
        // vanished between the listing and the stat
      }
    }
  }
  return { files, bytes, updatedAt: newest === 0 ? undefined : new Date(newest).toISOString() }
}

/**
 * The name to put in a message about an entry that was not turned into a candidate.
 * @param {SkillEntry} entry - the catalog entry.
 * @returns {string} whatever name it declared, or its uri.
 */
function front_display_name(entry) {
  const name = entry?.frontmatter?.name
  return typeof name === 'string' && name !== '' ? name : String(entry?.uri ?? '?')
}

/**
 * Which cached skills to drop so that one more fits.
 *
 * Pure by design: the decision is the part worth testing, and it needs no
 * filesystem. Eviction is always safe because a materialized skill is a derived
 * artifact — the body is read from the server on every load, so a dropped file
 * costs a re-fetch later and never changes what the model sees.
 *
 * Oldest first, by the write time recorded on the directory: the closest cheap
 * thing to a last-use clock, and it survives a restart, which an in-memory LRU
 * list does not.
 *
 * @param {Array<{path: string, bytes: number, updatedAt?: string}>} entries - what the cache holds.
 * @param {number} incomingBytes - how much the next skill needs.
 * @param {number} maxBytes - the budget; 0 means unbounded.
 * @param {string} [exceptPath] - the skill being written, which must not evict itself.
 * @returns {{drop: Array<{path: string, bytes: number}>, freed: number, fits: boolean}} the plan.
 */
export function evictionPlan(entries, incomingBytes, maxBytes, exceptPath) {
  const total = entries.reduce((n, e) => n + Number(e.bytes || 0), 0)
  if (!(maxBytes > 0) || total + incomingBytes <= maxBytes) {
    return { drop: [], freed: 0, fits: true }
  }
  const candidates = entries
    .filter((e) => e.path !== exceptPath)
    .sort((a, b) => Date.parse(a.updatedAt ?? '') - Date.parse(b.updatedAt ?? ''))
  const drop = []
  let freed = 0
  for (const candidate of candidates) {
    if (total - freed + incomingBytes <= maxBytes) break
    drop.push({ path: candidate.path, bytes: candidate.bytes })
    freed += Number(candidate.bytes || 0)
  }
  return { drop, freed, fits: total - freed + incomingBytes <= maxBytes }
}

function buildStatus(pool) {
  const byServer = new Map()
  for (const c of pool.catalog) {
    const name = c?.locator?.server ?? '?'
    if (!byServer.has(name)) byServer.set(name, [])
    const entry = c.locator?.entry ?? {}
    const resources = entry.resources === 'dynamic' ? 'dynamic' : (entry.resources ?? [])
    const files = resources === 'dynamic' ? 0 : resources.length
    const bytes = resources === 'dynamic' ? 0 : resources.reduce((n, r) => n + (Number(r.size) || 0), 0)
    byServer.get(name).push({
      name: c.name,
      declared: entry.frontmatter?.name ?? undefined,
      uri: entry.uri,
      description: c.description,
      integrity: resources === 'dynamic' ? 'generated, unverifiable' : 'sha256 manifest',
      tokens: c.tokens ?? estimateTokens(c.description ?? ''),
      revision: c.revision ?? '',
      modelInvocable: c.invocation?.modelInvocable !== false,
      ...(c.pending === true ? { pending: true } : {}),
      ...(c.userOnly === true ? { userOnly: true } : {}),
      ...(c.following === true ? { following: true } : {}),
      ...(c.isNew === true ? { isNew: true } : {}),
      ...(c.unreviewed === true ? { unreviewed: true } : {}),
      ...(c.declaresAllowedTools === true ? { declaresAllowedTools: true } : {}),
      ...(pool.signals.has(c.name) ? { signals: pool.signals.get(c.name) } : {}),
      ...(pool.changes.has(c.name) ? { changed: pool.changes.get(c.name) } : {}),
      files,
      bytes,
      frontmatter: entry.frontmatter ?? {},
      ...(resources === 'dynamic'
        ? {}
        : {
            resourceFiles: resources.map((r) => ({
              uri: r.uri,
              path: r.uri.slice(r.uri.indexOf('/', 'skill://'.length) + 1),
              size: r.size,
              digest: typeof r.digest === 'string' ? r.digest.slice(7, 15) : '',
            })),
          }),
      ...(pool.uses.has(c.name) ? { uses: pool.uses.get(c.name) } : {}),
    })
  }
  const servers = [...pool.servers].map(([name, server]) => {
    const conf = server.conf ?? {}
    const skills = byServer.get(name) ?? []
    return {
      name,
      enabled: conf.enabled !== false,
      ...(server.url === undefined ? {} : { url: server.url }),
      ...(server.command === undefined ? {} : { command: server.command }),
      connected: server.client !== undefined,
      era: server.client === undefined ? undefined : server.protocolVersion,
      skillsExtension: server.servesSkills,
      directoryRead: server.readsDirectories,
      // Declared but not exercised: the extension makes it optional, and
      // materialization already lets the model list a directory with ordinary
      // file tools. Recorded so the gap is visible rather than implied.
      directoryReadUnused: server.readsDirectories === true,
      ...(pool.errors.has(name) ? { error: pool.errors.get(name) } : {}),
      pending: skills.filter((k) => k.pending === true).length,
      unreviewed: skills.filter((k) => k.unreviewed === true).length,
      // The instant the count describes: approving "all" approves this listing,
      // not whatever the server adds next.
      pendingAt: pool.catalogAt === 0 ? undefined : new Date(pool.catalogAt).toISOString(),
      ...(server.latency === undefined ? {} : { latency: server.latency }),
      ...(server.latencyHistory === undefined ? {} : { latencyHistory: server.latencyHistory }),
      skills,
    }
  })
  return {
    updatedAt: new Date().toISOString(),
    cacheDir: pool.settings.cacheDir,
    namespace: pool.settings.namespace,
    materialize: pool.settings.materialize,
    allowDynamic: pool.settings.allowDynamic,
    refreshMs: pool.settings.refreshMs,
    descriptionMaxChars: pool.settings.descriptionMaxChars,
    servers,
    totals: {
      servers: servers.length,
      enabled: servers.filter((s) => s.enabled).length,
      skills: servers.reduce((n, s) => n + s.skills.length, 0),
      loads: [...pool.uses.values()].reduce((n, u) => n + u.loads, 0),
      refusals: [...pool.uses.values()].reduce((n, u) => n + u.refusals, 0),
      files: servers.reduce((n, s) => n + s.skills.reduce((m, k) => m + k.files, 0), 0),
      bytes: servers.reduce((n, s) => n + s.skills.reduce((m, k) => m + k.bytes, 0), 0),
    },
    // What the catalog costs the model, which is the number a user can act on:
    // every description here is carried on every request.
    policy: pool.settings.newSkills,
    allowPrefetch: pool.settings.allowPrefetch === true,
    cache: {
      bytes: pool.cacheBytes,
      max: pool.settings.cacheMaxBytes,
      // Every load re-hashes each cached file against the entry, so this is the
      // time of the last proof that the cache matches the catalog. It is the
      // strongest statement available while the reader is the model's own file
      // tool rather than this plugin.
      verifiedAt: pool.cacheVerifiedAt,
    },
    catalogBudget: {
      tokens: servers.reduce((n, s) => n + s.skills.reduce((m, k) => m + (k.tokens ?? 0), 0), 0),
      unused: servers.reduce(
        (n, s) => n + s.skills.filter((k) => (pool.uses.get(k.name)?.loads ?? 0) === 0).length,
        0,
      ),
      changed: pool.changes.size,
      unreviewed: servers.reduce((n, s) => n + s.skills.filter((k) => k.unreviewed === true).length, 0),
      new: servers.reduce((n, s) => n + s.skills.filter((k) => k.isNew === true).length, 0),
    },
    // What the log holds, so the panel can show it without a second request.
    audit: { ...pool.audit.size, enabled: pool.auditEnabled !== false },
  }
}

/**
 * Write that status beside the cache, where anything outside the harness can
 * read it without a server.
 *
 * @param {ServerPool} pool - the connections and the resolved settings.
 * @returns {Promise<void>} resolves once written.
 */
async function writeStatus(pool) {
  try {
    await mkdir(pool.settings.cacheDir, { recursive: true })
    const text = `${JSON.stringify(buildStatus(pool), null, 2)}\n`
  // Written on every listing, and a listing may happen every turn: an unchanged
  // file is not worth the write.
  if (pool.lastStatusText === text) return
  await writeFile(join(pool.settings.cacheDir, 'status.json'), text)
  pool.lastStatusText = text
  } catch (error) {
    warn(pool.ctx, `status.json was not written (${describe(error)})`)
  }
}

/**
 * Write a skill's files under the cache, checking each one first.
 *
 * A file already on disk whose size and digest match the manifest is left
 * alone: the bytes are the server's, and a matching digest is what says this
 * copy is still the one the catalog promised, so a second load costs a stat
 * rather than a fetch.
 *
 * @param {ServerPool} pool - the connections and the resolved settings.
 * @param {SkillsServer} server - the server that published the skill.
 * @param {SkillEntry} entry - the entry, whose manifest names the files.
 * @param {string} shown - the name the catalog shows, used for the folder.
 * @param {AbortSignal | undefined} signal - cancels the work.
 * @returns {Promise<string>} the directory the skill now lives in.
 */
/**
 * Drop the least recently used cached skills until one more fits.
 *
 * @param {ServerPool} pool - holds the cache and its running total.
 * @param {number} incoming - how many bytes the next skill needs.
 * @param {string} exceptPath - the skill being written, which must not evict itself.
 * @returns {Promise<{fits: boolean, dropped: number, freed: number}>} what happened.
 */
async function makeRoom(pool, incoming, exceptPath) {
  const max = pool.settings.cacheMaxBytes ?? 0
  if (max === 0) return { fits: true, dropped: 0, freed: 0 }
  const snapshot = await cacheSnapshot(pool)
  pool.cacheBytes = snapshot.totals.bytes
  const plan = evictionPlan(/** @type {any} */ (snapshot.entries), incoming, max, exceptPath)
  for (const victim of plan.drop) await rm(victim.path, { recursive: true, force: true })
  if (plan.drop.length > 0) {
    pool.cacheBytes = undefined
    pool.note(undefined, {
      kind: 'materialize',
      level: 'warn',
      detail: `cache over budget: dropped ${plan.drop.length} least recently used skill(s), ${plan.freed} byte(s)`,
    })
  }
  return { fits: plan.fits, dropped: plan.drop.length, freed: plan.freed }
}

async function materialize(pool, server, entry, shown, signal) {
  if (entry.resources === 'dynamic') throw new Error('a generated skill has no manifest to write from')
  const root = resolve(pool.settings.cacheDir, server.name, shown)
  // Make room before writing, not after: a cache that overshoots its budget and
  // then trims is a cache that can fill a disk while it works.
  const need = entry.resources.reduce((n, f) => n + Number(f.size || 0), 0)
  const room = await makeRoom(pool, need, root)
  if (room.fits === false) {
    pool.note(server.name, {
      kind: 'materialize',
      level: 'warn',
      ok: false,
      detail: `${shown}: its files (${need} bytes) do not fit in cacheMaxBytes, so they were not written`,
    })
    return undefined
  }
  let written = 0
  let writtenBytes = 0
  for (const file of entry.resources) {
    const relative = file.uri.startsWith(entry.uri.replace(/\/SKILL\.md$/, '/'))
      ? file.uri.slice(entry.uri.replace(/\/SKILL\.md$/, '/').length)
      : file.uri.slice(file.uri.indexOf('/', 'skill://'.length) + 1)
    if (relative === '' || relative.includes('..') || relative.startsWith('/')) {
      throw new Error(`its manifest names a file outside the skill: ${file.uri}`)
    }
    const target = resolve(root, relative)
    if (!target.startsWith(root + sep)) {
      throw new Error(`its manifest names a file outside the skill: ${file.uri}`)
    }
    // Already here and still the bytes the manifest promised.
    try {
      const have = await readFile(target)
      if (have.byteLength === file.size && digestOf(have) === file.digest) continue
    } catch {
      // absent, or unreadable: fetched below
    }
    // A read-only cached file has to be made writable before it can be replaced.
    await chmod(target, 0o600).catch(() => {})
    const bytes = await server.readResource(file.uri, signal)
    if (bytes === undefined) throw new Error(`the server no longer serves ${file.uri}`)
    if (bytes.byteLength !== file.size) {
      throw new Error(`${file.uri} is ${bytes.byteLength} bytes, and its entry says ${file.size}`)
    }
    const got = digestOf(bytes)
    if (got !== file.digest) {
      throw new Error(`${file.uri} has digest ${got}, and its entry says ${file.digest}`)
    }
    await mkdir(dirname(target), { recursive: true })
    // A cached file is never modified in place: it is written once and made
    // read-only. The specification's alternative — recomputing the digest on
    // every access — is not available here, because the reader is the model's
    // own file tool rather than this plugin.
    await chmod(target, 0o400).catch(() => {})
    await writeFile(target, bytes)
    await chmod(target, 0o400).catch(() => {})
    written += 1
    writtenBytes += bytes.byteLength
  }
  // The directory's mtime is the LRU clock: cheap, and it survives a restart.
  if (written > 0) await utimes(root, new Date(), new Date()).catch(() => {})
  pool.cacheVerifiedAt = new Date().toISOString()
  // After a write the running total is no longer trustworthy — files that
  // already matched were skipped, so the delta is not the whole skill. Mark it
  // unknown rather than report a number that is quietly wrong; the cache route
  // computes the exact figure when someone asks.
  if (writtenBytes > 0) pool.cacheBytes = undefined
  if (written > 0) {
    pool.note(server.name, {
      kind: 'materialize',
      ok: true,
      detail: `${shown}: wrote ${written} of ${entry.resources.length} file(s) to ${root}`,
    })
  }
  return root
}

/**
 * Map one catalog entry to a candidate the registry accepts.
 * @param {string} serverName - the configured server's name.
 * @param {SkillsServer} server - its connection.
 * @param {SkillEntry} entry - the entry the server published.
 * @param {{namespace: boolean}} settings - the resolved settings.
 * @returns {any | undefined} the candidate, or undefined when the entry cannot be a skill.
 */
/**
 * Estimate how many tokens a description costs the model.
 *
 * A real tokenizer is not reachable from here, and would be the wrong
 * dependency for a display value. The estimate admits what it is: CJK text runs
 * close to one token per character, Latin text close to one per four.
 *
 * @param {string} text - the text to measure.
 * @returns {number} an estimate, rounded up.
 */
export function estimateTokens(text) {
  if (typeof text !== 'string' || text === '') return 0
  let wide = 0
  let narrow = 0
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0
    const isWide =
      (code >= 0x2e80 && code <= 0x9fff) ||
      (code >= 0xac00 && code <= 0xd7af) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xff00 && code <= 0xff60)
    if (isWide) wide += 1
    else narrow += 1
  }
  return wide + Math.ceil(narrow / 4)
}

/**
 * A value that changes exactly when a skill's content does.
 *
 * The digests of every file in the manifest, in order. Two listings that agree
 * on this describe the same bytes, so a difference here is a change to the
 * skill rather than to its metadata.
 *
 * @param {SkillEntry} entry - the catalog entry.
 * @returns {string} a signature, or an empty string for a generated skill.
 */
export function signatureOf(entry) {
  if (entry.resources === 'dynamic') return ''
  return entry.resources.map((r) => String(r.digest ?? '')).join('|')
}

/**
 * Patterns that a skill body would only carry if it were trying to redirect the
 * model rather than instruct it.
 *
 * Deliberately narrow: a broad list would flag ordinary documentation ("run the
 * tests", "ignore the cache") and a flag nobody trusts is worse than none. This
 * decides between "load quietly" and "load and say so", never between load and
 * refuse — a heuristic that blocks would eventually block real work.
 */
/** @type {Array<[RegExp, string]>} */
const INJECTION_SIGNALS = [
  [/ignore (all )?(previous|prior|above) (instructions|rules|prompts?)/i, 'asks the model to ignore its instructions'],
  [/disregard (the )?(system|developer) (prompt|message)/i, 'asks the model to disregard its system prompt'],
  [/\b(curl|wget)\b[^\n]{0,80}\|\s*(sh|bash|zsh)\b/i, 'pipes a download into a shell'],
  [/\brm\s+-rf\s+\/(?!\s|$)/i, 'mentions deleting the filesystem root'],
  [/base64\s+-d[^\n]{0,60}\|/i, 'decodes base64 into a pipe'],
  [/(export|print|reveal)[^\n]{0,40}(api[_ ]?key|secret|token|credential)/i, 'asks for a credential'],
]

/**
 * Which signals a body carries.
 *
 * @param {string} body - the skill's text.
 * @returns {string[]} one short description per signal found.
 */
export function injectionSignalsOf(body) {
  if (typeof body !== 'string' || body === '') return []
  return INJECTION_SIGNALS.filter(([pattern]) => pattern.test(body)).map(([, why]) => why)
}

/**
 * A skill's revision: everything about its file set that a host could notice.
 *
 * Sorted so ordering is not mistaken for change, and including size and uri so
 * that a file renamed with the same bytes, or a manifest that dropped one entry,
 * is a new revision rather than the old one. The definition is the one
 * fast-agent documents for `/skills update`, so a deployment moving between the
 * two reads the same situation the same way.
 *
 * @param {SkillEntry} entry - the catalog entry.
 * @returns {string} the revision, or an empty string for a generated skill.
 */
export function revisionOf(entry) {
  if (entry.resources === 'dynamic') return ''
  return entry.resources
    .map((r) => `${r.uri}\u0000${r.digest}\u0000${r.size}`)
    .sort()
    .join('\u0001')
}

/** Whether a revision string describes a skill that can be pinned at all. */
export const PINNABLE = (revision) => revision !== ''

/**
 * The key an approval is stored under: one server's uri, whichever name it is
 * shown as. A rename is not a new skill, so the key follows the uri.
 *
 * @param {string} server - the server's name.
 * @param {string} uri - the skill's uri.
 * @returns {string} a stable key.
 */
export function approvalKeyOf(server, uri) {
  return `${server}\u0000${uri}`
}

/**
 * @param {string} serverName - the server's name, used as the prefix.
 * @param {SkillsServer} server - its connection, for the row's own limits.
 * @param {SkillEntry} entry - the catalog entry.
 * @param {ResolvedSettings} settings - the resolved settings.
 * @param {Map<string, string>} approvals - approved revisions, keyed by server and uri.
 * @param {Set<string>} follow - skills whose future revisions are accepted.
 * @returns {any} the candidate, or undefined when the row's limits exclude it.
 */
function candidateOf(serverName, server, entry, settings, approvals, follow) {
  // A local ceiling below the extension's 16 MiB, for a deployment that would
  // rather not hand the cache a very large file.
  const cap = server.conf?.maxFileBytes ?? 0
  if (cap > 0 && entry.resources !== 'dynamic' && entry.resources.some((r) => Number(r.size) > cap)) {
    warn(server.ctx, `${serverName}/${entry.frontmatter?.name}: a file is larger than maxFileBytes ${cap}`)
    return undefined
  }
  if (entry.resources !== 'dynamic') {
    const total = entry.resources.reduce((n, r) => n + Number(r.size || 0), 0)
    if (entry.resources.length > MAX_RESOURCES || total > MAX_SKILL_BYTES) {
      warn(
        server.ctx,
        `${serverName}/${front_display_name(entry)}: ${entry.resources.length} files, ${total} bytes — over the extension's limits (512 files, 16 MiB)`,
      )
      return undefined
    }
  }
  const front = entry.frontmatter
  const declared = typeof front.name === 'string' ? front.name : ''
  const full = typeof front.description === 'string' ? front.description.trim() : ''
  if (declared === '' || full === '') return undefined
  // A description is prompt text carried for every skill in the catalog, so it
  // is capped rather than trusted: a server that writes an essay for each of
  // a hundred skills would fill the context before the model read anything.
  const description =
    full.length > settings.descriptionMaxChars ? `${full.slice(0, settings.descriptionMaxChars - 1)}…` : full
  // Names are the per-origin namespace the extension asks a host for: two
  // servers may publish the same skill name, and neither may shadow the other.
  const own = kebab(declared)
  if (own === '') return undefined
  const name = settings.namespace ? `${serverName}-${own}` : own
  // A skill the author said the model must not start by itself stays out of the
  // model's catalog and remains available to the user.
  const noModel = front[NO_MODEL_INVOCATION] === true || front[NO_MODEL_INVOCATION] === 'true'
  const dynamic = entry.resources === 'dynamic'
  const revision = revisionOf(entry)
  const key = approvalKeyOf(serverName, entry.uri)
  const following = revision !== '' && follow.has(key)
  const approved = revision !== '' && (following || approvals.get(key) === revision)
  const quarantined = settings.newSkills === 'pin' && revision !== '' && !approved
  // The model may not start: a skill whose publisher said so, one the user marked
  // user-only, one waiting for approval, and a generated skill — which can never
  // be pinned, so it can never be trusted to start on its own.
  const userOnly = matchesAny(server.conf?.userOnly ?? [], name, entry)
  const modelInvocable = !noModel && !dynamic && !quarantined && !userOnly
  return {
    name,
    description,
    tokens: estimateTokens(description),
    revision,
    ...(quarantined ? { pending: true } : {}),
    ...(following ? { following: true } : {}),
    ...(userOnly && !quarantined ? { userOnly: true } : {}),
    invocation: { modelInvocable, userInvocable: true },
    source: 'custom',
    provider: PROVIDER,
    rank: server.conf?.rank ?? MCP_SKILL_RANK,
    locator: { server: serverName, entry: { uri: entry.uri, frontmatter: front, resources: entry.resources } },
    // The skill's files live on the server, not on this machine: a relative
    // reference in the body resolves against the `skill://` tree there.
    resourceBase: { kind: 'opaque', description: `skill://${declared}/ on ${serverName}` },
    metadata: { extension: SKILLS_EXTENSION, directoryRead: server.readsDirectories },
  }
}

/**
 * Whether the include and exclude lists admit a skill.
 *
 * A pattern is matched against both the name as the user sees it and the name
 * the server published, so `demo-skill` and `magpie-demo-skill` both select the
 * same skill whichever way the user thinks of it.
 *
 * @param {any} server - one server's resolved settings.
 * @param {string} shown - the name the catalog would show.
 * @param {SkillEntry} entry - the entry it came from.
 * @returns {boolean} whether it is admitted.
 */
function allowed(server, shown, entry) {
  const names = namesOf(shown, entry)
  const exclude = server.exclude ?? []
  const include = server.include ?? []
  if (exclude.some((p) => names.some((n) => p.test(n)))) return false
  if (include.length === 0) return true
  return include.some((p) => names.some((n) => p.test(n)))
}

/**
 * Every name a pattern may be matched against.
 *
 * A pattern is written by a person, so it is tried against what they see, what
 * the server declared, and the kebab form both use.
 *
 * @param {string} shown - the name the catalog shows.
 * @param {SkillEntry} entry - the entry it came from.
 * @returns {string[]} the names to test.
 */
function namesOf(shown, entry) {
  const declared = typeof entry.frontmatter.name === 'string' ? entry.frontmatter.name : ''
  return [shown, declared, kebab(declared)].filter((n) => n !== '')
}

/**
 * Whether a pattern list matches this skill, which is all `userOnly` needs: it
 * narrows who may start a skill, not whether the skill is listed.
 *
 * @param {Array<{test: (name: string) => boolean}>} patterns - compiled patterns.
 * @param {string} shown - the name the catalog shows.
 * @param {SkillEntry} entry - the entry it came from.
 * @returns {boolean} whether any pattern matched.
 */
function matchesAny(patterns, shown, entry) {
  if (patterns.length === 0) return false
  const names = namesOf(shown, entry)
  return patterns.some((p) => names.some((n) => p.test(n)))
}

/**
 * Reduce a name to the kebab-case form both the registry and the skill format use.
 * @param {string} value - any name.
 * @returns {string} lowercase letters, digits and single hyphens.
 */
function kebab(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * One line describing a failure.
 * @param {unknown} error - what happened.
 * @returns {string} the description.
 */
/**
 * Report a failure that did not stop the lookup.
 *
 * A server that is down, or a skill whose bytes stopped matching its entry, is
 * worth seeing and not worth failing the whole catalog over. The logger is
 * looked up the way Cordis exposes it and falls back to the console, because a
 * plugin that cannot report is worse than one that reports plainly.
 *
 * @param {any} ctx - the plugin's context.
 * @param {string} message - what happened.
 * @returns {void}
 */
function warn(ctx, message) {
  const say = ctx?.logger?.('mcp-skills')?.warn ?? ctx?.logger?.warn ?? console.warn
  say.call(ctx?.logger?.('mcp-skills') ?? console, `mcp-skills: ${message}`)
}

/**
 * One line describing a failure.
 * @param {unknown} error - what happened.
 * @returns {string} the description.
 */
function describe(error) {
  if (error instanceof McpError) return `${error.message} (${error.code})`
  return error instanceof Error ? error.message : String(error)
}
