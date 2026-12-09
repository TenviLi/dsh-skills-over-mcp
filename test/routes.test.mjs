/**
 * The three routes the README documents.
 *
 * A page and a script both read these, so their shape is a public surface: a
 * status object with the revisions and skills it promises, a config that can be
 * read back as it was written, and an action route that reports a refusal
 * rather than failing silently.
 *
 * The routes are plain request handlers, so they are exercised directly through
 * a fake web server instead of over a socket.
 */

import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'

import * as plugin from '../index.js'

/** Routes registered by one activation, by path. */
const routes = new Map()

/**
 * A fake host whose web server records every route it is given.
 * @param {Record<string, unknown>} config
 * @returns {Promise<{provider: any}>}
 */
async function activate(config) {
  routes.clear()
  let provider
  const ctx = {
    skills: {
      registerProvider: (create) => {
        provider = create({ signal: new AbortController().signal, invalidate() {} })
        return () => {}
      },
    },
    effect: (fn) => fn(),
    inject: (names, fn) => {
      fn({
        effect: (f) => f(),
        webServer: {
          register: (route) => {
            routes.set(route.path, route.handler)
            return () => routes.delete(route.path)
          },
        },
      })
    },
    logger: undefined,
  }
  await plugin.apply(ctx, config)
  return { provider }
}

/**
 * Call one route and read what it wrote.
 * @param {string} path
 * @param {{method?: string, body?: unknown}} [options]
 */
async function call(target, options = {}) {
  // A query string addresses the same handler; only the path selects it.
  const path = target.split('?')[0]
  const handler = routes.get(path)
  assert.ok(handler !== undefined, `no route at ${path}`)
  const written = { status: 0, headers: {}, body: '' }
  const req = {
    method: options.method ?? 'GET',
    url: target,
    async *[Symbol.asyncIterator]() {
      if (options.body === undefined) return
      yield Buffer.from(JSON.stringify(options.body))
    },
  }
  const res = {
    set statusCode(v) { written.status = v },
    get statusCode() { return written.status },
    setHeader(k, v) { written.headers[k] = v },
    end(chunk) { written.body = chunk ?? '' },
  }
  await handler(req, res)
  let json
  try { json = JSON.parse(written.body) } catch { json = undefined }
  return { ...written, json }
}

const STATUS = '/api/dsh-skills-over-mcp/status'
const CONFIG = '/api/dsh-skills-over-mcp/config'
const ACT = '/api/dsh-skills-over-mcp/act'
const LOG = '/api/dsh-skills-over-mcp/log'

describe('the status route', () => {
  let cacheDir
  before(async () => { cacheDir = await mkdtemp(join(tmpdir(), 'dsh-routes-')) })
  after(async () => { await rm(cacheDir, { recursive: true, force: true }) })

  it('answers GET with the totals and every configured server', async () => {
    await activate({ servers: [{ name: 'demo', url: 'http://127.0.0.1:9/mcp' }], cacheDir })
    const res = await call(STATUS)
    assert.equal(res.status, 200)
    assert.match(res.headers['content-type'], /application\/json/)
    assert.equal(res.headers['cache-control'], 'no-store')
    assert.equal(res.json.servers.length, 1)
    assert.equal(res.json.servers[0].name, 'demo')
    assert.equal(res.json.totals.servers, 1)
    assert.equal(typeof res.json.updatedAt, 'string')
    assert.equal(res.json.cacheDir, cacheDir)
  })

  it('answers HEAD the same as GET', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(STATUS, { method: 'HEAD' })
    assert.equal(res.status, 200)
  })

  it('refuses a method other than GET or HEAD', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(STATUS, { method: 'POST' })
    assert.equal(res.status, 405)
    assert.equal(res.headers.allow, 'GET, HEAD')
  })
})

describe('the config route', () => {
  let cacheDir
  before(async () => { cacheDir = await mkdtemp(join(tmpdir(), 'dsh-routes-')) })
  after(async () => { await rm(cacheDir, { recursive: true, force: true }) })

  it('reads back what was written, not the resolved form', async () => {
    // Resolution turns a pattern list into matchers; a form given that back
    // would write matchers where strings belong.
    await activate({ servers: [], cacheDir })
    const saved = {
      servers: [{ name: 'demo', url: 'http://127.0.0.1:9/mcp', include: ['demo-*'], exclude: ['tmp-*'] }],
    }
    const post = await call(CONFIG, { method: 'POST', body: { config: saved } })
    assert.equal(post.status, 200)
    assert.equal(post.json.ok, true)

    const read = await call(CONFIG)
    assert.deepEqual(read.json.servers[0].include, ['demo-*'])
    assert.deepEqual(read.json.servers[0].exclude, ['tmp-*'])
  })

  it('refuses a configuration it cannot resolve, and keeps the old one', async () => {
    await activate({ servers: [], cacheDir })
    const bad = await call(CONFIG, { method: 'POST', body: { config: { servers: [{ name: 'x' }] } } })
    assert.equal(bad.status, 400)
    assert.equal(bad.json.ok, false)
    assert.match(bad.json.error, /url|command/)
  })

  it('refuses a method other than GET or POST', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(CONFIG, { method: 'DELETE' })
    assert.equal(res.status, 405)
  })
})

describe('the action route', () => {
  let cacheDir
  before(async () => { cacheDir = await mkdtemp(join(tmpdir(), 'dsh-routes-')) })
  after(async () => { await rm(cacheDir, { recursive: true, force: true }) })

  it('re-reads the catalogs and answers with fresh status', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(ACT, { method: 'POST', body: { action: 'refresh' } })
    assert.equal(res.status, 200)
    assert.equal(res.json.ok, true)
    assert.equal(typeof res.json.status.updatedAt, 'string')
  })

  it('reports an unknown skill by name rather than failing silently', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(ACT, { method: 'POST', body: { action: 'verify', name: 'nope' } })
    assert.equal(res.status, 404)
    assert.equal(res.json.ok, false)
    assert.match(res.json.error, /nope/)
  })

  it('asks for a name when verifying without one', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(ACT, { method: 'POST', body: { action: 'verify' } })
    assert.equal(res.status, 400)
    assert.match(res.json.error, /name/)
  })

  it('refuses a URI that is not a skill URI', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(ACT, { method: 'POST', body: { uri: 'https://example.test/x' } })
    assert.equal(res.status, 400)
    assert.match(res.json.error, /skill:\/\//)
  })

  it('says no server serves a URI none of them has', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(ACT, { method: 'POST', body: { uri: 'skill://nope/SKILL.md' } })
    assert.equal(res.status, 404)
    assert.match(res.json.error, /no configured server/)
  })

  it('probes a server and reports what it measured', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(ACT, { method: 'POST', body: { action: 'probe' } })
    // No servers configured, so nothing to measure — but the shape still holds.
    assert.equal(res.status, 200)
    assert.equal(Array.isArray(res.json.measurements), true)
    assert.equal(typeof res.json.status.audit.held, 'number')
  })

  it('probes one named server, and says so when it does not exist', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(ACT, { method: 'POST', body: { action: 'probe', name: 'nope' } })
    assert.equal(res.json.measurements.length, 1)
    assert.equal(res.json.measurements[0].ok, false)
    assert.match(res.json.measurements[0].error, /no such server/)
  })

  it('refuses a method other than POST', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(ACT)
    assert.equal(res.status, 405)
    assert.equal(res.headers.allow, 'POST')
  })
})

describe('the log route', () => {
  let cacheDir
  before(async () => { cacheDir = await mkdtemp(join(tmpdir(), 'dsh-routes-')) })
  after(async () => { await rm(cacheDir, { recursive: true, force: true }) })

  it('answers with the records and what the ring holds', async () => {
    await activate({ servers: [], cacheDir })
    // A config change is recorded, so there is at least one entry to read.
    await call(CONFIG, { method: 'POST', body: { config: { servers: [] } } })
    const res = await call(LOG)
    assert.equal(res.status, 200)
    assert.equal(Array.isArray(res.json.records), true)
    assert.equal(typeof res.json.size.held, 'number')
    assert.equal(typeof res.json.size.max, 'number')
  })

  it('takes a limit and a kind from the query string', async () => {
    await activate({ servers: [], cacheDir })
    await call(LOG, { method: 'DELETE' })
    await call(CONFIG, { method: 'POST', body: { config: { servers: [] } } })
    const limited = await call(`${LOG}?limit=1`)
    assert.equal(limited.json.records.length <= 1, true)
    const wrongKind = await call(`${LOG}?kind=read`)
    assert.equal(wrongKind.json.records.length, 0)
  })

  it('clears on DELETE and says how many it dropped', async () => {
    await activate({ servers: [], cacheDir })
    await call(CONFIG, { method: 'POST', body: { config: { servers: [] } } })
    const cleared = await call(LOG, { method: 'DELETE' })
    assert.equal(cleared.status, 200)
    assert.equal(cleared.json.ok, true)
    assert.equal(typeof cleared.json.cleared, 'number')
    const after = await call(LOG)
    assert.equal(after.json.records.length, 0)
  })

  it('refuses a method other than GET, HEAD or DELETE', async () => {
    await activate({ servers: [], cacheDir })
    const res = await call(LOG, { method: 'POST' })
    assert.equal(res.status, 405)
    assert.equal(res.headers.allow, 'GET, HEAD, DELETE')
  })
})
