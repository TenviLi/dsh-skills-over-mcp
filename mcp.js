/**
 * Servers' skills, read through the official MCP client SDK.
 *
 * The SDK owns the protocol: choosing the era with `versionNegotiation: auto`
 * (so a `2026-07-28` server and one that predates it both connect), the
 * `MCP-Protocol-Version` and `Mcp-Method` headers, event-stream parsing and
 * reconnects. Extension methods — `skills/list`, `skills/get`,
 * `resources/read` — go through `client.request({ method, params },
 * ResultSchema)`, which the SDK documents for exactly this case: a relay
 * forwarding methods it does not itself understand.
 *
 * What the SDK does not do, and this module does, is the check the Skills
 * extension puts on the host rather than the server: every file read is hashed
 * and compared with the digest its catalog entry promised, and a `SKILL.md`'s
 * front matter is compared field by field with the entry's.
 *
 * @module
 */

import { createHash } from 'node:crypto'

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { ResultSchema } from '@modelcontextprotocol/core'

/** The extension identifier the skills methods hang off. */
export const SKILLS_EXTENSION = 'io.modelcontextprotocol/skills'

/** A server that could not be reached, or answered with an error. */
export class McpError extends Error {
  /**
   * @param {number | undefined} code - the JSON-RPC error code, when the server sent one.
   * @param {string} message - what happened.
   */
  constructor(code, message) {
    super(message)
    this.name = 'McpError'
    this.code = code
  }
}

/** A skill entry as `skills/list` and `skills/get` return it. */
export class SkillEntry {
  /**
   * @param {any} raw - the entry object the server sent.
   */
  constructor(raw) {
    /** @type {string} */
    this.uri = raw?.uri ?? ''
    /** @type {Record<string, any>} */
    this.frontmatter = raw?.frontmatter ?? {}
    /**
     * The skill's files as `{uri, digest, size}`, or `"dynamic"` for a skill
     * whose content is generated and so cannot be verified.
     * @type {ReadonlyArray<{uri: string, digest: string, size: number}> | 'dynamic'}
     */
    this.resources = raw?.resources === 'dynamic' ? 'dynamic' : (raw?.resources ?? [])
  }

  /**
   * The manifest entry for one of this skill's files.
   * @param {string} uri - the file's resource URI.
   * @returns {{uri: string, digest: string, size: number} | undefined} its entry, when this skill carries a manifest.
   */
  resourceFor(uri) {
    if (this.resources === 'dynamic') return undefined
    return this.resources.find((r) => r.uri === uri)
  }
}

/**
 * Parse the front matter of a `SKILL.md`.
 *
 * A deliberate subset: top-level `key: value` scalars, plus one level of
 * indented nesting under a key written with no value (which is how `metadata:`
 * appears). Anchors, aliases and block scalars are not interpreted. A value it
 * cannot read is compared as absent, and {@link verifyEntry} then refuses the
 * skill rather than loading it unchecked.
 *
 * @param {string} text - the whole `SKILL.md`.
 * @returns {{front: Record<string, any>, body: string, present: boolean}} the front matter, the body after it, and whether front matter was found.
 */
export function parseFrontMatter(text) {
  const normal = text.replaceAll('\r\n', '\n')
  if (!normal.startsWith('---\n')) return { front: {}, body: normal, present: false }
  const end = normal.indexOf('\n---', 3)
  if (end < 0) return { front: {}, body: normal, present: false }
  const block = normal.slice(4, end)
  const body = normal.slice(normal.indexOf('\n', end + 1) + 1)
  /** @type {Record<string, any>} */
  const front = {}
  /** @type {string | undefined} */
  let parent
  for (const line of block.split('\n')) {
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue
    const match = /^(\s*)([A-Za-z0-9_.-]+):(?:\s+(.*))?$/.exec(line)
    if (match === null) continue
    const [, indent, key, rawValue = ''] = match
    const value = rawValue.trim()
    if (indent.length > 0 && parent !== undefined) {
      const holder = front[parent]
      if (typeof holder === 'object' && holder !== null) holder[key] = value === '' ? {} : scalar(value)
      continue
    }
    parent = value === '' ? key : undefined
    front[key] = value === '' ? {} : scalar(value)
  }
  return { front, body, present: true }
}

/**
 * Read one YAML scalar as a JSON value.
 * @param {string} value - the text after `key:`, already trimmed.
 * @returns {unknown} a string, number, boolean or null.
 */
function scalar(value) {
  const quoted = /^(['"])([\s\S]*)\1$/.exec(value)
  if (quoted !== null) return quoted[2]
  if (value === 'true') return true
  if (value === 'false') return false
  if (value === 'null' || value === '~') return null
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value)
  return value.replace(/\s+#.*$/, '')
}

/**
 * The SHA-256 of some bytes, in the extension's format.
 * @param {Uint8Array} bytes - the bytes.
 * @returns {string} `sha256:` and 64 lowercase hex digits.
 */
export function digestOf(bytes) {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`
}

/**
 * Check a fetched `SKILL.md` against the entry its catalog promised.
 *
 * SEP-2640 puts this on the host: a host that retrieves a file listed in a
 * skill's `resources` MUST verify the content against that entry's digest, and
 * after fetching a `SKILL.md` it MUST compare its front matter field by field
 * with the entry's. A mismatch is treated exactly like a digest mismatch.
 *
 * @param {SkillEntry} entry - the entry the listing or `skills/get` gave.
 * @param {Uint8Array} bytes - the bytes that were read.
 * @returns {{ok: true, body: string, front: Record<string, any>} | {ok: false, why: string}} the verified body, or why it was refused.
 */
export function verifyEntry(entry, bytes) {
  if (entry.resources === 'dynamic') {
    return { ok: false, why: 'its content is generated, so there is no digest to verify it against' }
  }
  const manifest = entry.resourceFor(entry.uri)
  if (manifest === undefined) {
    return { ok: false, why: `its manifest lists no entry for ${entry.uri}` }
  }
  if (bytes.byteLength !== manifest.size) {
    return { ok: false, why: `it is ${bytes.byteLength} bytes, and its entry says ${manifest.size}` }
  }
  const got = digestOf(bytes)
  if (got !== manifest.digest) {
    return { ok: false, why: `its digest is ${got}, and its entry says ${manifest.digest}` }
  }
  const { front, body, present } = parseFrontMatter(new TextDecoder().decode(bytes))
  if (!present) return { ok: false, why: 'its SKILL.md has no front matter' }
  for (const [key, want] of Object.entries(entry.frontmatter)) {
    const gotValue = front[key]
    if (want !== null && typeof want === 'object') {
      if (gotValue === null || typeof gotValue !== 'object') {
        return { ok: false, why: `its front matter's "${key}" is not the object the entry names` }
      }
      for (const [inner, innerWant] of Object.entries(want)) {
        if (!sameValue(gotValue[inner], innerWant)) {
          return { ok: false, why: `its front matter's "${key}.${inner}" differs from the entry's` }
        }
      }
      continue
    }
    if (!sameValue(gotValue, want)) {
      return { ok: false, why: `its front matter's "${key}" is ${JSON.stringify(gotValue)}, and the entry says ${JSON.stringify(want)}` }
    }
  }
  return { ok: true, body, front }
}

/**
 * Whether two parsed values are the same, allowing for YAML's string forms of
 * numbers and booleans.
 * @param {unknown} got - the value parsed from the skill.
 * @param {unknown} want - the value the entry carries.
 * @returns {boolean} whether they agree.
 */
function sameValue(got, want) {
  if (got === want) return true
  if (want === null || want === undefined) return got === null
  if (got === undefined || got === null) return false
  return String(got) === String(want)
}

/**
 * One MCP server's skills, over Streamable HTTP or stdio.
 */
/**
 * Which audit kind a JSON-RPC method belongs to.
 * @param {string} method - the method name.
 * @returns {string} the kind a log groups it under.
 */
function auditKindOf(method) {
  if (method === 'skills/list') return 'list'
  if (method === 'skills/get') return 'get'
  if (method === 'resources/read') return 'read'
  if (method === 'resources/directory/read') return 'read'
  if (method === 'server/discover') return 'discover'
  if (method === 'initialize') return 'initialize'
  return 'list'
}

/**
 * One line describing what a reply contained.
 *
 * Auditing means being able to answer "why did it see three skills and not
 * four" later, so counts and the TTL are worth recording even when the call
 * succeeded.
 *
 * @param {string} method - the method that answered.
 * @param {any} result - its result.
 * @param {any} params - what was asked.
 * @returns {string} a short account.
 */
function describeResult(method, result, params) {
  if (method === 'skills/list') {
    const skills = Array.isArray(result?.skills) ? result.skills : []
    const files = skills.reduce((n, s) => n + (Array.isArray(s?.resources) ? s.resources.length : 0), 0)
    const ttl = Number.isFinite(result?.ttlMs) ? ` · ttl ${result.ttlMs}ms` : ' · no ttl'
    const dynamic = skills.filter((s) => s?.resources === 'dynamic').length
    return `${skills.length} skill(s), ${files} file(s)${ttl}${dynamic > 0 ? `, ${dynamic} dynamic` : ''}`
  }
  if (method === 'skills/get') {
    const name = result?.skill?.frontmatter?.name ?? params?.uri
    return `refreshed ${String(name)}`
  }
  if (method === 'resources/read') {
    const contents = Array.isArray(result?.contents) ? result.contents : []
    const bytes = contents.reduce((n, c) => n + (typeof c?.text === 'string' ? c.text.length : 0), 0)
    return `${String(params?.uri ?? '')} · ${bytes} byte(s)`
  }
  if (method === 'server/discover' || method === 'initialize') {
    const versions = Array.isArray(result?.supportedVersions) ? result.supportedVersions.join(', ') : ''
    return versions === '' ? 'ok' : versions
  }
  return 'ok'
}

export class SkillsServer {
  /**
   * @param {object} options - how to reach it.
   * @param {string} options.name - the name this plugin knows it by.
   * @param {string} [options.url] - the Streamable HTTP endpoint, for a server reached over the network.
   * @param {string} [options.command] - the program to run, for a stdio server.
   * @param {string[]} [options.args] - its arguments.
   * @param {Record<string, string>} [options.env] - the variables it runs with.
   * @param {Record<string, string>} [options.headers] - headers every request carries, such as a gateway key.
   * @param {number} [options.timeoutMs] - how long one request may take.
   * @param {number} [options.retries] - how many times a failed call is tried again.
   * @param {number} [options.retryDelayMs] - how long to wait before the first retry; each further one doubles.
   * @param {(event: Record<string, any>) => void} [options.audit] - told about every call, so what a server answered is recorded rather than guessed.
   */
  constructor({ name, url, command, args = [], env = {}, headers = {}, timeoutMs = 30_000, retries = 1, retryDelayMs = 400, audit }) {
    this.name = name
    this.url = url
    this.command = command
    this.args = args
    this.env = env
    this.headers = headers
    this.timeoutMs = timeoutMs
    this.retries = Number.isInteger(retries) && retries >= 0 ? retries : 1
    this.retryDelayMs = Number.isInteger(retryDelayMs) && retryDelayMs >= 0 ? retryDelayMs : 400
    /** @type {((event: Record<string, any>) => void) | undefined} */
    this.audit = typeof audit === 'function' ? audit : undefined
    /** @type {Client | undefined} */
    this.client = undefined
    /** @type {Promise<void> | undefined} */
    this.connecting = undefined
    /** @type {Record<string, any>} */
    this.capabilities = {}
    /** @type {string | undefined} */
    this.protocolVersion = undefined
    /** The row's own settings, put here by the pool rather than given to the connection. */
    /** @type {Record<string, any> | undefined} */
    this.conf = undefined
    /** The plugin's context, for reporting a skipped skill through it. */
    /** @type {any} */
    this.ctx = undefined
    /** The last measurement this server answered, set by a probe. */
    /** @type {Record<string, any> | undefined} */
    this.latency = undefined
    /** The most recent probe durations, for a reader that wants the trend. */
    /** @type {number[] | undefined} */
    this.latencyHistory = undefined
  }

  /** Whether this server declares the Skills extension. */
  get servesSkills() {
    const extensions = this.capabilities.extensions
    return extensions !== null && typeof extensions === 'object' && SKILLS_EXTENSION in extensions
  }

  /** Whether this server also implements `resources/directory/read`. */
  get readsDirectories() {
    const settings = this.capabilities.extensions?.[SKILLS_EXTENSION]
    return settings?.directoryRead === true
  }

  /**
   * Connect once, and read what the server declares.
   *
   * Retried after a failure rather than caching the failure: a server that was
   * down when the catalog was first asked for must be reachable again without
   * restarting the harness.
   *
   * @param {AbortSignal} [signal] - cancels the work.
   * @returns {Promise<void>} resolves once connected.
   */
  async connect(signal) {
    if (this.client !== undefined) return
    if (this.connecting !== undefined) return await this.connecting
    this.connecting = (async () => {
      const client = new Client(
        { name: 'dsh-mcp-skills', version: '1.0.0' },
        {
          capabilities: {},
          // The SDK picks the newest revision both sides speak, which is how a
          // server on 2026-07-28 and one that predates it are both served.
          versionNegotiation: { mode: 'auto' },
        },
      )
      const transport =
        this.url === undefined
          ? new StdioClientTransport({ command: this.command, args: this.args, env: { ...process.env, ...this.env } })
          : new StreamableHTTPClientTransport(new URL(this.url), {
              requestInit: { headers: this.headers },
            })
      await client.connect(transport, signal === undefined ? {} : { signal })
      this.client = client
      // Read what the server declared BEFORE recording it: a log line that
      // reports yesterday's capabilities is worse than no log line.
      this.capabilities = client.getServerCapabilities?.() ?? {}
      this.protocolVersion = client.getNegotiatedProtocolVersion?.()
      this.audit?.({
        kind: 'connect',
        method: 'initialize',
        ok: true,
        detail:
          `${this.protocolVersion ?? 'unknown revision'} · ` +
          `skills extension: ${this.servesSkills ? 'yes' : 'no'}` +
          (this.readsDirectories ? ' · directoryRead' : ''),
        payload: { protocolVersion: this.protocolVersion, capabilities: this.capabilities },
      })
    })().finally(() => {
      this.connecting = undefined
    })
    return await this.connecting
  }

  /** Close the connection, if one is open. */
  async close() {
    const client = this.client
    this.client = undefined
    if (client !== undefined) await client.close().catch(() => {})
  }

  /**
   * One request, of this extension or of a method the SDK knows.
   * @param {string} method - the JSON-RPC method.
   * @param {Record<string, any>} params - its parameters.
   * @param {AbortSignal} [signal] - cancels the work.
   * @returns {Promise<any>} the result.
   */
  async request(method, params, signal) {
    await this.connect(signal)
    const started = Date.now()
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.#once(method, params, signal, started, attempt)
      } catch (error) {
        if (attempt >= this.retries || signal?.aborted === true) throw error
        // Retry only a call that never reached an answer.
        //
        // A numeric code means the server replied with a JSON-RPC error: it is
        // alive, and it said no. Retrying that costs the backoff and changes
        // nothing — a skill whose bytes no longer match is not going to start
        // matching because we asked again. A string code is the transport
        // failing, which is the case a retry is for.
        if (typeof codeOf(error) === 'number') throw error
        await new Promise((resolve) => setTimeout(resolve, this.retryDelayMs * 2 ** attempt))
        this.audit?.({
          kind: 'error',
          method,
          ok: false,
          level: 'warn',
          detail: `attempt ${attempt + 1} failed (${messageOf(error)}), retrying`,
        })
      }
    }
  }

  /**
   * One attempt at a request, recorded on its own.
   * @param {string} method - the JSON-RPC method.
   * @param {unknown} params - its parameters.
   * @param {AbortSignal | undefined} signal - cancels the work.
   * @param {number} started - when the whole call began.
   * @param {number} attempt - which attempt this is, counting from zero.
   * @returns {Promise<any>} the result.
   */
  async #once(method, params, signal, started, attempt) {
    try {
      const result = await this.client.request(
        { method, params: /** @type {any} */ (params) },
        // An accept-anything result schema: this plugin reads extension methods
        // the SDK has no schema for, and validating them against a guess would
        // reject a conforming server.
        ResultSchema,
        // The timeout belongs to the request, not to the client: a per-server
        // ceiling set on the constructor was accepted and ignored, so the
        // setting had no effect.
        { timeout: this.timeoutMs, ...(signal === undefined ? {} : { signal }) },
      )
      this.audit?.({
        kind: auditKindOf(method),
        method,
        ok: true,
        ms: Date.now() - started,
        detail: describeResult(method, result, params) + (attempt > 0 ? ` (attempt ${attempt + 1})` : ''),
        payload: result,
      })
      return result
    } catch (error) {
      const detail = messageOf(error)
      throw new McpError(codeOf(error), detail)
    }
  }

  /**
   * Every skill this server serves, following `nextCursor` to the end.
   * @param {AbortSignal} [signal] - cancels the work.
   * @returns {Promise<{entries: SkillEntry[], ttlMs: number | undefined}>} every entry, and the shortest freshness hint the listing carried.
   */
  async listSkills(signal) {
    /** @type {SkillEntry[]} */
    const entries = []
    /** @type {number | undefined} */
    let ttlMs
    let cursor = ''
    for (let page = 0; page < 1000; page++) {
      /** @type {Record<string, any>} */
      const params = {}
      if (cursor !== '') params.cursor = cursor
      const result = await this.request('skills/list', params, signal)
      for (const raw of result?.skills ?? []) entries.push(new SkillEntry(raw))
      if (typeof result?.ttlMs === 'number') {
        ttlMs = ttlMs === undefined ? result.ttlMs : Math.min(ttlMs, result.ttlMs)
      }
      const next = result?.nextCursor
      if (typeof next !== 'string' || next === '') return { entries, ttlMs }
      cursor = next
    }
    return { entries, ttlMs }
  }

  /**
   * One skill's entry, read fresh, without re-enumerating the catalog.
   * @param {string} uri - the URI of its `SKILL.md`.
   * @param {AbortSignal} [signal] - cancels the work.
   * @returns {Promise<SkillEntry | undefined>} the entry, when this server serves it.
   */
  async getSkill(uri, signal) {
    try {
      const result = await this.request('skills/get', { uri }, signal)
      return result?.skill === undefined ? undefined : new SkillEntry(result.skill)
    } catch (error) {
      if (error instanceof McpError && error.code === -32602) return undefined
      throw error
    }
  }

  /**
   * The bytes of one resource.
   * @param {string} uri - the resource URI.
   * @param {AbortSignal} [signal] - cancels the work.
   * @returns {Promise<Uint8Array | undefined>} the bytes, or undefined when the server has no such resource.
   */
  async readResource(uri, signal) {
    let result
    try {
      result = await this.request('resources/read', { uri }, signal)
    } catch (error) {
      // -32002 is what the revisions before 2026-07-28 answer for a resource
      // that isn't there; -32602 replaced it.
      if (error instanceof McpError && (error.code === -32002 || error.code === -32602)) return undefined
      throw error
    }
    const first = (result?.contents ?? [])[0]
    if (first === undefined) return undefined
    if (typeof first.text === 'string') return new TextEncoder().encode(first.text)
    if (typeof first.blob === 'string') return new Uint8Array(Buffer.from(first.blob, 'base64'))
    return undefined
  }
}

/**
 * The JSON-RPC code of a failure the SDK raised, when it carries one.
 * @param {any} error - what was thrown.
 * @returns {number | undefined} the code.
 */
function codeOf(error) {
  if (typeof error?.code === 'number') return error.code
  if (typeof error?.data?.code === 'number') return error.data.code
  return undefined
}

/**
 * One line describing a failure the SDK raised.
 * @param {any} error - what was thrown.
 * @returns {string} the description.
 */
function messageOf(error) {
  const message = error?.message ?? String(error)
  const code = codeOf(error)
  return code === undefined ? message : `${message} (${code})`
}
