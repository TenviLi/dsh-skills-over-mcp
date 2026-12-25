/**
 * The provider, end to end, against a fake MCP server in this process.
 *
 * These are the paths a unit test cannot reach: the client speaking the
 * extension, the provider's filtering and materialization, and the two places
 * where getting it wrong is a real problem rather than a wrong answer — a
 * manifest that points outside the skill's folder, and a listing whose bytes
 * stopped matching its digest.
 */

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'

import { digestOf } from '../mcp.js'

const SKILL_MD = '---\nname: demo\ndescription: A demo skill\n---\n# Demo\n\nRead references/notes.md.\n'
const NOTES = 'notes here\n'

/**
 * A server that answers the extension for one skill, and nothing else.
 * @param {{manifest?: (u: string) => unknown[], tamper?: boolean}} [options]
 * @returns {Promise<{url: string, close: () => Promise<void>, calls: string[]}>}
 */
async function fakeServer(options = {}) {
  const calls = []
  const frontmatter = options.frontmatter ?? { name: 'demo', description: 'A demo skill' }
  const bytes = { 'SKILL.md': Buffer.from(options.skillMd ?? SKILL_MD), 'references/notes.md': Buffer.from(NOTES) }

  // A manifest lists every file, unless a test names extra URIs to check that a
  // file outside the folder is refused rather than written.
  const manifest = [
    ...Object.entries(bytes).map(([path, data]) => ({
      uri: `skill://demo/${path}`,
      digest: digestOf(data),
      size: data.length,
    })),
    ...(options.extraFiles ?? []),
  ]

  const server = createServer((req, res) => {
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      const message = JSON.parse(body || '{}')
      calls.push(message.method)
      const reply = (result) => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, result }))
      }
      const fail = (code, text) => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, error: { code, message: text } }))
      }
      switch (message.method) {
        case 'server/discover':
          // The shape matters: the SDK falls back to the handshake when this
          // result is not a complete DiscoverResult, so a fixture that skips a
          // required field tests the legacy path by accident.
          return reply({
            resultType: 'complete',
            supportedVersions: ['2026-07-28', '2025-06-18'],
            capabilities: { tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/skills': { directoryRead: true } } },
            ttlMs: 3_600_000,
            cacheScope: 'public',
            _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'fake', version: '1.0.0' } },
          })
        case 'initialize':
          return reply({
            protocolVersion: '2025-06-18',
            capabilities: { tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/skills': {} } },
            serverInfo: { name: 'fake', version: '1.0.0' },
          })
        case 'skills/list':
          return reply({
            resultType: 'complete',
            skills: [{ uri: 'skill://demo/SKILL.md', frontmatter, resources: manifest }],
            ttlMs: 60_000,
            cacheScope: 'private',
          })
        case 'resources/read': {
          const uri = message.params.uri
          const path = uri.replace('skill://demo/', '')
          const data = bytes[path]
          if (data === undefined) return fail(-32602, 'no such resource')
          const text = options.tamper === true && path === 'SKILL.md' ? `${SKILL_MD}tampered` : data.toString()
          return reply({ resultType: 'complete', contents: [{ uri, mimeType: 'text/markdown', text }], ttlMs: 0, cacheScope: 'private' })
        }
        case 'skills/get':
          return reply({ resultType: 'complete', skill: { uri: 'skill://demo/SKILL.md', frontmatter, resources: manifest }, ttlMs: 60_000, cacheScope: 'private' })
        default:
          return fail(-32601, 'method not found: ' + message.method)
      }
    })
  })

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return {
    url: `http://127.0.0.1:${port}/mcp`,
    calls,
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

/**
 * Activate the plugin against a fake host, and hand back its provider.
 * @param {Record<string, unknown>} config
 * @returns {{provider: any, config: Record<string, any>}}
 */
async function activate(config) {
  let provider
  /** @type {Array<() => void>} */
  const disposers = []
  const ctx = {
    skills: {
      registerProvider: (create) => {
        provider = create({ signal: new AbortController().signal, invalidate() {} })
        return () => {}
      },
    },
    effect: (fn) => {
      const disposer = fn()
      if (typeof disposer === 'function') disposers.push(disposer)
      return disposer
    },
    inject: () => () => {},
    logger: undefined,
  }
  const m = await import('../index.js')
  // apply is async: it reads whatever the panel saved before it registers.
  await m.apply(ctx, config)
  return { provider, config, dispose: () => disposers.forEach((fn) => fn()) }
}

/** @param {string} url @param {Record<string, unknown>} [extra] */
function withServer(url, extra = {}) {
  return { servers: [{ name: 'demo', url, ...extra }] }
}

describe('the provider against a live fake server', () => {
  /** @type {Awaited<ReturnType<typeof fakeServer>>} */
  let server
  /** @type {string} */
  let cacheDir

  before(async () => {
    server = await fakeServer()
    cacheDir = await mkdtemp(join(tmpdir(), 'dsh-skills-'))
  })

  after(async () => {
    await server.close()
    await rm(cacheDir, { recursive: true, force: true })
  })

  it('lists the skill the server publishes, under its namespaced name', async () => {
    const { provider } = await activate({ ...withServer(server.url), cacheDir })
    const observation = await provider.list({})
    const candidates = Array.isArray(observation) ? observation : observation.candidates
    assert.equal(candidates.length, 1)
    assert.equal(candidates[0].name, 'demo-demo')
    assert.equal(candidates[0].description, 'A demo skill')
    assert.equal(candidates[0].invocation.modelInvocable, true)
  })

  it('records the capabilities it actually read, not the empty ones it started with', async () => {
    // A log that says "skills extension: no" about a server that declared it is
    // worse than no log: it sends a reader looking in the wrong place.
    const { provider } = await activate({ ...withServer(server.url), cacheDir })
    await provider.list({})
    const connect = provider.__pool.audit.list({ kind: 'connect' })[0]
    assert.ok(connect !== undefined, 'a connect was recorded')
    assert.match(connect.detail, /skills extension: yes/)
    assert.match(connect.detail, /directoryRead/)
  })

  it('drops the namespace when asked to', async () => {
    const { provider } = await activate({ ...withServer(server.url), cacheDir, namespace: false })
    const observation = await provider.list({})
    const candidates = Array.isArray(observation) ? observation : observation.candidates
    assert.equal(candidates[0].name, 'demo')
  })

  it('filters by include and exclude, and lets exclude win', async () => {
    for (const [extra, expected] of [
      [{ include: ['demo-*'] }, 1],
      [{ include: ['other-*'] }, 0],
      [{ exclude: ['demo-*'] }, 0],
      [{ include: ['demo-*'], exclude: ['demo-*'] }, 0],
    ]) {
      const { provider } = await activate({ ...withServer(server.url, extra), cacheDir })
      const observation = await provider.list({})
      const candidates = Array.isArray(observation) ? observation : observation.candidates
      assert.equal(candidates.length, expected, JSON.stringify(extra))
    }
  })

  it('respects maxSkills', async () => {
    const { provider } = await activate({ ...withServer(server.url, { maxSkills: 0 }), cacheDir })
    const observation = await provider.list({})
    const candidates = Array.isArray(observation) ? observation : observation.candidates
    assert.equal(candidates.length, 0)
  })

  it('loads a skill, verifies it, and writes its files where a body can read them', async () => {
    const { provider } = await activate({ ...withServer(server.url), cacheDir })
    const observation = await provider.list({})
    const candidate = (Array.isArray(observation) ? observation : observation.candidates)[0]
    const definition = await provider.get(candidate, {})

    assert.equal(definition.name, 'demo-demo')
    assert.equal(definition.resourceBase.kind, 'directory')
    assert.match(definition.content, /^<!-- served by the MCP server "demo" as skill:\/\/demo\/SKILL\.md; verified against its manifest on this load -->\n+# Demo/)
    assert.equal(definition.metadata['x-mcp-origin'], 'demo')
    assert.equal(definition.metadata['x-mcp-uri'], 'skill://demo/SKILL.md')

    const written = await readFile(join(definition.resourceBase.path, 'references/notes.md'), 'utf8')
    assert.equal(written, NOTES)
  })

  it('marks the body with its origin even when the namespace is off', async () => {
    // Without the name prefix the body is the only place left that says which
    // server the skill came from, so the first line has to carry it.
    const { provider } = await activate({ ...withServer(server.url), cacheDir, namespace: false })
    const observation = await provider.list({})
    const candidate = (Array.isArray(observation) ? observation : observation.candidates)[0]
    const definition = await provider.get(candidate, {})

    assert.equal(definition.name, 'demo')
    assert.match(definition.content, /^<!-- served by the MCP server "demo" as skill:\/\/demo\/SKILL\.md; verified against its manifest on this load -->\n+# Demo/)
    assert.equal(definition.metadata['x-mcp-origin'], 'demo')
    assert.equal(definition.metadata['x-mcp-uri'], 'skill://demo/SKILL.md')
  })

  it('lists without reading any skill file, as the conformance suite requires of a host', async () => {
    // `sep-2640-client-no-prefetch`: a host MUST NOT retrieve a skill file
    // before the skill is loaded. Listing is a manifest read, not a fetch.
    const fresh = await fakeServer()
    try {
      const { provider } = await activate({ ...withServer(fresh.url), cacheDir })
      const before = fresh.calls.length
      await provider.list({})
      const during = fresh.calls.slice(before)
      assert.ok(during.includes('skills/list'))
      assert.equal(during.includes('resources/read'), false, 'listing must not read a file')
    } finally {
      await fresh.close()
    }
  })

  it('reads a file only when the skill is loaded', async () => {
    const fresh = await fakeServer()
    try {
      const { provider } = await activate({ ...withServer(fresh.url), cacheDir })
      const observation = await provider.list({})
      const candidate = (Array.isArray(observation) ? observation : observation.candidates)[0]
      const before = fresh.calls.length
      await provider.get(candidate, {})
      const during = fresh.calls.slice(before)
      assert.ok(during.includes('resources/read'), 'loading is what reads')
    } finally {
      await fresh.close()
    }
  })

  it('skips a skill whose file is larger than maxFileBytes', async () => {
    const { provider } = await activate({ ...withServer(server.url, { maxFileBytes: 4 }), cacheDir })
    const observation = await provider.list({})
    const candidates = Array.isArray(observation) ? observation : observation.candidates
    assert.equal(candidates.length, 0)
  })

  it('keeps a skill out of the model catalog when it opts out', async () => {
    const server2 = await fakeServer({
      frontmatter: { name: 'demo', description: 'A demo skill', 'disable-model-invocation': true },
    })
    try {
      const { provider } = await activate({ ...withServer(server2.url), cacheDir })
      const observation = await provider.list({})
      const candidates = Array.isArray(observation) ? observation : observation.candidates
      assert.equal(candidates.length, 1, 'the skill is still listed')
      assert.equal(candidates[0].invocation.modelInvocable, false, 'but the model may not start it')
      assert.equal(candidates[0].invocation.userInvocable, true, 'the user may')
    } finally {
      await server2.close()
    }
  })
})

describe('a manifest that points outside the skill', () => {
  let cacheDir
  before(async () => { cacheDir = await mkdtemp(join(tmpdir(), 'dsh-skills-')) })
  after(async () => { await rm(cacheDir, { recursive: true, force: true }) })

  it('is refused rather than written', async () => {
    const escaping = await fakeServer({
      extraFiles: [{ uri: 'skill://demo/../../../etc/passwd', digest: digestOf(Buffer.from('x')), size: 1 }],
    })
    try {
      const { provider } = await activate({ ...withServer(escaping.url), cacheDir })
      const observation = await provider.list({})
      const candidate = (Array.isArray(observation) ? observation : observation.candidates)[0]
      const definition = await provider.get(candidate, {})
      // The skill itself still loads — one bad entry does not cost the model a
      // usable skill — but the file that leaves its folder was not written.
      assert.equal(definition.name, 'demo-demo')
      assert.equal(definition.resourceBase.kind, 'opaque', 'files are not materialized when a manifest points outside')
    } finally {
      await escaping.close()
    }
  })
})

describe('bytes that stopped matching their entry', () => {
  let cacheDir
  before(async () => { cacheDir = await mkdtemp(join(tmpdir(), 'dsh-skills-')) })
  after(async () => { await rm(cacheDir, { recursive: true, force: true }) })

  it('are refused, not loaded', async () => {
    const tampered = await fakeServer({ tamper: true })
    try {
      const { provider } = await activate({ ...withServer(tampered.url), cacheDir })
      const observation = await provider.list({})
      const candidate = (Array.isArray(observation) ? observation : observation.candidates)[0]
      const definition = await provider.get(candidate, {})
      assert.equal(definition, undefined, 'a skill whose bytes no longer match its digest must not load')
    } finally {
      await tampered.close()
    }
  })
})
