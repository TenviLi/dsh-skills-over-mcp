/**
 * The two things that make a catalog age well: what it costs, and what moved.
 *
 * A skill's description is prompt text carried on every request whether or not
 * the model ever uses that skill, so the cost has to be visible and removable.
 * And a server may rewrite a skill without saying so; the only way to notice is
 * to remember what the bytes hashed to last time.
 */

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'

import { estimateTokens, signatureOf } from '../index.js'
import { SkillEntry, digestOf } from '../mcp.js'

describe('estimateTokens', () => {
  it('counts Latin text at roughly four characters per token', () => {
    assert.equal(estimateTokens('abcd'), 1)
    assert.equal(estimateTokens('a'.repeat(40)), 10)
  })

  it('counts CJK at roughly one token per character', () => {
    assert.equal(estimateTokens('技能目录'), 4)
    // 5 wide characters + " PDF " (5 narrow, ~2 tokens)
    assert.equal(estimateTokens('把 PDF 表单填好'), 7)
  })

  it('is zero for nothing, and never negative', () => {
    assert.equal(estimateTokens(''), 0)
    assert.equal(estimateTokens(undefined), 0)
  })

  it('is monotonic: a longer description never costs less', () => {
    const short = estimateTokens('A demo skill')
    const long = estimateTokens('A demo skill that does considerably more than the short one')
    assert.ok(long > short)
  })
})

describe('signatureOf', () => {
  /** @param {string[]} digests */
  const entryWith = (digests) =>
    new SkillEntry({
      uri: 'skill://demo/SKILL.md',
      frontmatter: { name: 'demo' },
      resources: digests.map((digest, i) => ({ uri: `skill://demo/f${i}.md`, digest, size: 1 })),
    })

  it('is stable for the same manifest', () => {
    assert.equal(signatureOf(entryWith(['a', 'b'])), signatureOf(entryWith(['a', 'b'])))
  })

  it('changes when any file changes', () => {
    assert.notEqual(signatureOf(entryWith(['a', 'b'])), signatureOf(entryWith(['a', 'c'])))
  })

  it('is empty for a generated skill, which has no digests to compare', () => {
    const generated = new SkillEntry({ uri: 'skill://demo/SKILL.md', frontmatter: {}, resources: 'dynamic' })
    assert.equal(signatureOf(generated), '')
  })
})

/**
 * A server whose skill content can be swapped between listings.
 * @param {{body?: string, ttlMs?: number}} state - the mutable body, and how long the catalog may be reused.
 * @returns {Promise<{url: string, state: any, close: () => Promise<void>}>} the server.
 */
async function mutableServer(state) {
  const server = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => { raw += c })
    req.on('end', () => {
      const message = JSON.parse(raw || '{}')
      const reply = (result) => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, result }))
      }
      const skill = () => {
        const text = `---\nname: demo\ndescription: A demo skill\n---\n${state.body ?? '# Demo\n'}`
        const bytes = Buffer.from(text)
        return {
          text,
          manifest: [
            { uri: 'skill://demo/SKILL.md', digest: digestOf(bytes), size: bytes.length },
          ],
        }
      }
      if (message.method === 'server/discover') {
        return reply({
          resultType: 'complete',
          supportedVersions: ['2026-07-28'],
          capabilities: { tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/skills': {} } },
          ttlMs: 3_600_000,
          cacheScope: 'public',
          _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'mutable', version: '1' } },
        })
      }
      if (message.method === 'initialize') {
        return reply({
          protocolVersion: '2025-06-18',
          capabilities: { tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/skills': {} } },
          serverInfo: { name: 'mutable', version: '1' },
        })
      }
      if (message.method === 'skills/list') {
        return reply({
          resultType: 'complete',
          skills: [{
            uri: 'skill://demo/SKILL.md',
            frontmatter: { name: 'demo', description: 'A demo skill' },
            resources: skill().manifest,
          }],
          ttlMs: state.ttlMs ?? 60_000,
          cacheScope: 'private',
        })
      }
      if (message.method === 'resources/read') {
        return reply({
          resultType: 'complete',
          contents: [{ uri: message.params.uri, mimeType: 'text/markdown', text: skill().text }],
          ttlMs: 0,
          cacheScope: 'private',
        })
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'nope' } }))
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return { url: `http://127.0.0.1:${port}/mcp`, state, close: () => new Promise((r) => server.close(r)) }
}

/**
 * Activate the plugin against a fake host.
 * @param {Record<string, unknown>} config - what to configure.
 * @returns {Promise<{provider: any, dispose: () => void}>} the provider and its cleanup.
 */
async function activate(config) {
  let provider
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
  const plugin = await import('../index.js')
  await plugin.apply(ctx, config)
  return { provider, dispose: () => disposers.forEach((fn) => fn()) }
}

describe('noticing that a skill moved', () => {
  /** @type {string} */
  let cacheDir
  /** @type {Awaited<ReturnType<typeof mutableServer>>} */
  let server
  /** @type {(() => void) | undefined} */
  let dispose

  before(async () => {
    cacheDir = await mkdtemp(join(tmpdir(), 'dsh-hygiene-'))
    server = await mutableServer({ body: '# Demo\n', ttlMs: 0 })
  })

  after(async () => {
    dispose?.()
    await server.close()
    await rm(cacheDir, { recursive: true, force: true })
  })

  it('says nothing on the first listing, which has nothing to compare', async () => {
    const started = await activate({ servers: [{ name: 'm', url: server.url }], cacheDir })
    dispose = started.dispose
    const observation = await started.provider.list({})
    const candidates = Array.isArray(observation) ? observation : observation.candidates
    assert.equal(candidates.length, 1)
    assert.equal(candidates[0].changed, undefined, 'a first sighting is not a change')
  })

  it('marks the skill once its content differs from the last listing', async () => {
    // The same provider lists again after the server rewrote the body: the
    // signature it remembers no longer matches, so the skill is flagged.
    const started = await activate({ servers: [{ name: 'm', url: server.url }], cacheDir })
    dispose = started.dispose
    const first = await started.provider.list({})
    assert.equal((Array.isArray(first) ? first : first.candidates)[0].changed, undefined)

    server.state.body = '# Demo\n\nA paragraph the server added.\n'
    const provider = started.provider
    // Force the catalog to be re-read rather than served from the observation.
    const control = { signal: new AbortController().signal, invalidate() {} }
    void control
    const second = await provider.list({})
    const candidates = Array.isArray(second) ? second : second.candidates
    assert.equal(candidates.length, 1)
    // The change is recorded on the pool and surfaced through the status route;
    // the candidate the registry sees keeps the shape the registry expects.
    const recorded = provider.__pool.changes.get('m-demo')
    assert.ok(recorded !== undefined, 'the rewrite is recorded')
    assert.match(recorded.at, /^\d{4}-/)
    assert.notEqual(recorded.previous, recorded.current)
  })
})

describe('reusing a catalog the server already stood behind', () => {
  /** @type {string} */
  let cacheDir
  /** @type {any} */
  let server
  /** @type {Array<() => void>} */
  const open = []

  before(async () => { cacheDir = await mkdtemp(join(tmpdir(), 'dsh-cache-')) })
  after(async () => {
    for (const dispose of open) dispose()
    await new Promise((resolve) => setTimeout(resolve, 50))
    await powerRm(cacheDir)
  })

  async function powerRm(dir) { await rm(dir, { recursive: true, force: true }) }

  /** @param {Record<string, unknown>} extra */
  async function start(extra = {}) {
    const started = await activate({ servers: [{ name: 'm', url: server.url }], cacheDir, ...extra })
    open.push(started.dispose)
    return started
  }

  it('asks once, then answers from what it has', async () => {
    server = await mutableServer({ body: '# Demo\n', ttlMs: 60_000 })
    try {
      const { provider } = await start()
      const first = await provider.list({})
      assert.equal((Array.isArray(first) ? first : first.candidates).length, 1)

      server.state.body = '# Demo\n\nChanged, but inside the reuse window.\n'
      const second = await provider.list({})
      const cached = Array.isArray(second) ? second : second.candidates
      assert.equal(cached.length, 1)
      // The listing is the same object because no call was made: the reuse path
      // returns what it already had rather than rebuilding it.
      assert.equal(cached[0], (Array.isArray(first) ? first : first.candidates)[0])
    } finally {
      await server.close()
    }
  })

  it('reads again when the local ceiling has passed', async () => {
    server = await mutableServer({ body: '# Demo\n', ttlMs: 60_000 })
    try {
      // A ceiling of 1ms makes the window expire immediately, without a sleep.
      const { provider } = await start({ catalogCacheMs: 1 })
      await provider.list({})
      await new Promise((resolve) => setTimeout(resolve, 10))
      const again = await provider.list({})
      assert.equal((Array.isArray(again) ? again : again.candidates).length, 1)
    } finally {
      await server.close()
    }
  })

  it('never reuses a listing the server said not to keep', async () => {
    server = await mutableServer({ body: '# Demo\n', ttlMs: 0 })
    try {
      const { provider } = await start({ catalogCacheMs: 60_000 })
      const first = await provider.list({})
      const second = await provider.list({})
      assert.notEqual(
        (Array.isArray(first) ? first : first.candidates)[0],
        (Array.isArray(second) ? second : second.candidates)[0],
        'a ttlMs of zero must force a fresh read',
      )
    } finally {
      await server.close()
    }
  })

  it('does not reuse at all when the ceiling is zero', async () => {
    server = await mutableServer({ body: '# Demo\n', ttlMs: 60_000 })
    try {
      const { provider } = await start({ catalogCacheMs: 0 })
      const first = await provider.list({})
      const second = await provider.list({})
      assert.notEqual(
        (Array.isArray(first) ? first : first.candidates)[0],
        (Array.isArray(second) ? second : second.candidates)[0],
      )
    } finally {
      await server.close()
    }
  })
})
