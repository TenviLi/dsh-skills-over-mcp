/**
 * The audit log.
 *
 * Two properties are the reason this exists rather than an array of strings: it
 * must stay bounded, and it must not be able to record a credential. Everything
 * else here is the query the panel and the route both use.
 */

import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'

import { Audit, redact } from '../audit.js'

describe('the ring', () => {
  it('drops the oldest record once it is full', () => {
    const audit = new Audit({ maxEntries: 3 })
    for (let i = 0; i < 5; i += 1) audit.record({ kind: 'list', detail: `record ${i}` })
    assert.equal(audit.size.held, 3)
    assert.deepEqual(audit.list().map((r) => r.detail), ['record 4', 'record 3', 'record 2'])
  })

  it('counts every record, including those it dropped', () => {
    const audit = new Audit({ maxEntries: 2 })
    audit.record({ kind: 'list' })
    audit.record({ kind: 'list' })
    audit.record({ kind: 'read' })
    assert.equal(audit.size.total, 3)
    assert.deepEqual(audit.size.byKind, { list: 2, read: 1 })
  })

  it('refuses a kind it does not know, rather than storing a mystery', () => {
    const audit = new Audit()
    assert.equal(audit.record({ kind: 'nonsense' }), undefined)
    assert.equal(audit.size.held, 0)
  })

  it('clears without forgetting the bound', () => {
    const audit = new Audit({ maxEntries: 5 })
    audit.record({ kind: 'list' })
    audit.clear()
    assert.equal(audit.size.held, 0)
    assert.equal(audit.size.max, 5)
  })
})

describe('the records', () => {
  it('infers an error level from a failed outcome', () => {
    const audit = new Audit()
    audit.record({ kind: 'verify', ok: false, detail: 'digest mismatch' })
    assert.equal(audit.list()[0].level, 'error')
  })

  it('keeps a detail to one bounded line', () => {
    const audit = new Audit()
    audit.record({ kind: 'error', detail: `line one\nline two ${'x'.repeat(800)}` })
    const detail = audit.list()[0].detail
    assert.equal(detail.includes('\n'), false)
    assert.ok(detail.length <= 400, `detail was ${detail.length} characters`)
  })

  it('filters by kind, server, level and instant', () => {
    const audit = new Audit()
    audit.record({ kind: 'list', server: 'a' })
    audit.record({ kind: 'read', server: 'a', level: 'warn' })
    audit.record({ kind: 'read', server: 'b', level: 'error' })
    assert.equal(audit.list({ kind: 'read' }).length, 2)
    assert.equal(audit.list({ server: 'b' }).length, 1)
    assert.equal(audit.list({ level: 'warn' }).length, 2, 'warn means warn and worse')
    assert.equal(audit.list({ limit: 1 }).length, 1)
    assert.equal(audit.list({ since: new Date(Date.now() + 60_000).toISOString() }).length, 0)
  })

  it('keeps payloads out unless bodies were asked for', () => {
    const quiet = new Audit({ bodies: false })
    quiet.record({ kind: 'list', payload: { skills: [{ name: 'x' }] } })
    assert.equal(quiet.list()[0].payload, undefined)

    const loud = new Audit({ bodies: true })
    loud.record({ kind: 'list', payload: { skills: [{ name: 'x' }] } })
    assert.deepEqual(loud.list()[0].payload, { skills: [{ name: 'x' }] })
  })

  it('survives a settings change, and takes the new bound', () => {
    const audit = new Audit({ maxEntries: 10 })
    for (let i = 0; i < 4; i += 1) audit.record({ kind: 'list' })
    audit.configure({ maxEntries: 2 })
    assert.equal(audit.size.held, 2)
    assert.equal(audit.size.total, 4, 'the count of what happened is not rewriting history')
  })
})

describe('redaction', () => {
  it('withholds a header value while keeping its name', () => {
    const safe = redact({ Authorization: 'Bearer sk-live-123', 'x-api-key': 'k', accept: 'application/json' })
    assert.equal(safe.Authorization, '«redacted»')
    assert.equal(safe['x-api-key'], '«redacted»')
    assert.equal(safe.accept, 'application/json')
  })

  it('reaches nested objects and arrays', () => {
    const safe = redact({ outer: { token: 't', kept: 1 }, list: [{ password: 'p' }] })
    assert.equal(safe.outer.token, '«redacted»')
    assert.equal(safe.outer.kept, 1)
    assert.equal(safe.list[0].password, '«redacted»')
  })

  it('stops at a depth rather than recursing through a hostile reply', () => {
    let deep = { value: 1 }
    for (let i = 0; i < 12; i += 1) deep = { nested: deep }
    const safe = redact(deep)
    assert.equal(JSON.stringify(safe).includes('…'), true)
  })

  it('caps an array instead of copying it', () => {
    const safe = redact({ many: Array.from({ length: 100 }, (_, i) => i) })
    assert.equal(safe.many.length, 20)
  })
})

describe('the file', () => {
  let dir
  before(async () => { dir = await mkdtemp(join(tmpdir(), 'dsh-audit-')) })
  after(async () => { await rm(dir, { recursive: true, force: true }) })

  it('mirrors each record as one JSON object per line', async () => {
    const file = join(dir, 'audit.jsonl')
    const audit = new Audit({ file })
    audit.record({ kind: 'list', server: 'demo', detail: 'first' })
    audit.record({ kind: 'read', server: 'demo', detail: 'second' })
    // record() never waits on a disk; flush() is how a caller can.
    await audit.flush()
    const lines = (await readFile(file, 'utf8')).trim().split('\n')
    assert.equal(lines.length, 2)
    assert.equal(JSON.parse(lines[0]).detail, 'first')
    assert.equal(JSON.parse(lines[1]).kind, 'read')
  })

  it('reports a file it cannot write once, rather than on every record', async () => {
    const audit = new Audit({ file: join(dir, 'missing-dir', 'audit.jsonl') })
    audit.record({ kind: 'list' })
    await audit.flush()
    assert.equal(typeof audit.size.fileError, 'string')
    const complaints = audit.list({ kind: 'error' }).length
    audit.record({ kind: 'list' })
    await audit.flush()
    assert.equal(audit.list({ kind: 'error' }).length, complaints)
  })
})
