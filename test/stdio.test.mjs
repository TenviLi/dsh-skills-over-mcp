/**
 * The stdio transport, end to end.
 *
 * Every other test speaks Streamable HTTP, so `command` was a claim with
 * nothing behind it: a server run as a child process is a different transport,
 * a different failure mode, and the one most likely to be misconfigured (a
 * missing binary, an argument that needs quoting, an environment variable that
 * never arrives).
 *
 * The fixture is a real process talking MCP's line-delimited JSON, so this
 * covers spawning, framing, and shutdown rather than a mock of them.
 */

import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, describe, it } from 'node:test'

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'stdio-server.mjs')

/**
 * Activate the plugin against a fake host, and hand back its provider.
 * @param {Record<string, unknown>} config - what to configure.
 * @returns {Promise<{provider: any}>} the registered provider.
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
  const plugin = await import('../index.js')
  await plugin.apply(ctx, config)
  return { provider, dispose: () => disposers.forEach((fn) => fn()) }
}

/** @param {Record<string, unknown>} [extra] */
function withStdio(extra = {}) {
  return {
    servers: [
      {
        name: 'local',
        command: process.execPath,
        args: [FIXTURE],
        env: { FIXTURE_MARKER: 'present' },
        ...extra,
      },
    ],
  }
}

describe('a server reached over stdio', () => {
  /** @type {string} */
  let cacheDir
  /** @type {Array<() => void>} */
  const open = []

  before(async () => { cacheDir = await mkdtemp(join(tmpdir(), 'dsh-stdio-')) })
  after(async () => {
    // Each activation left a child process running; closing them is what lets
    // the runner exit, and it exercises the disposal path the harness uses.
    for (const dispose of open) dispose()
    await new Promise((resolve) => setTimeout(resolve, 100))
    await rm(cacheDir, { recursive: true, force: true })
  })

  /** @param {Record<string, unknown>} config */
  async function start(config) {
    const started = await activate(config)
    open.push(started.dispose)
    return started.provider
  }

  it('lists the skills a child process publishes', async () => {
    const provider = await start({ ...withStdio(), cacheDir })
    const observation = await provider.list({})
    const candidates = Array.isArray(observation) ? observation : observation.candidates
    assert.equal(candidates.length, 1)
    assert.equal(candidates[0].name, 'local-demo')
    assert.match(candidates[0].description, /over stdio/)
  })

  it('loads one, verifies it, and materializes its files', async () => {
    const provider = await start({ ...withStdio(), cacheDir })
    const observation = await provider.list({})
    const candidate = (Array.isArray(observation) ? observation : observation.candidates)[0]
    const definition = await provider.get(candidate, {})

    assert.equal(definition.name, 'local-demo')
    assert.equal(definition.resourceBase.kind, 'directory')
    assert.match(definition.content, /Read references\/notes\.md/)

    const notes = await readFile(join(definition.resourceBase.path, 'references', 'notes.md'), 'utf8')
    assert.equal(notes, 'notes over stdio\n')
  })

  it('reports a command that does not exist as an error, not a hang', async () => {
    const provider = await start({
      servers: [{ name: 'broken', command: '/nonexistent/definitely-not-a-binary', args: [] }],
      cacheDir,
      refreshMs: 1_000,
    })
    const observation = await provider.list({})
    const candidates = Array.isArray(observation) ? observation : observation.candidates
    assert.equal(candidates.length, 0, 'a server that cannot start contributes no skills')
  })

  it('filters a stdio server by name like any other', async () => {
    const provider = await start({ ...withStdio({ include: ['local-*'] }), cacheDir })
    const kept = await provider.list({})
    assert.equal((Array.isArray(kept) ? kept : kept.candidates).length, 1)

    const other = await start({ ...withStdio({ exclude: ['local-*'] }), cacheDir })
    const dropped = await other.list({})
    assert.equal((Array.isArray(dropped) ? dropped : dropped.candidates).length, 0)
  })
})
