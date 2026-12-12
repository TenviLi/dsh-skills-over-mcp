/**
 * The portable shape against the stored shape.
 *
 * The rule under test: a block pasted from another MCP client carries only how
 * to reach a server, never a policy its author did not consider, and an export
 * labelled portable says what it left behind.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { fromAnyShape, mergeRows, parseServersText, toCanonical, toCanonicalServer } from '../src/client/config-format.js'

describe('toCanonicalServer', () => {
  it('keeps the connection and drops the policy', () => {
    const server = {
      name: 'a', command: 'npx', args: ['-y', 'x'], url: undefined,
      enabled: false, include: ['x-*'], maxSkills: 5, retries: 3,
    }
    assert.deepEqual(toCanonicalServer(server), { command: 'npx', args: ['-y', 'x'] })
  })

  it('drops empty collections, so two hosts do not differ over noise', () => {
    assert.deepEqual(toCanonicalServer({ name: 'a', command: 'x', args: [], env: {}, headers: {} }), { command: 'x' })
  })

  it('keeps headers, which a gateway key depends on', () => {
    assert.deepEqual(
      toCanonicalServer({ name: 'a', url: 'http://h/mcp', headers: { Authorization: 'Bearer k' } }),
      { url: 'http://h/mcp', headers: { Authorization: 'Bearer k' } },
    )
  })
})

describe('toCanonical', () => {
  it('keys by name and skips a row with none', () => {
    const block = toCanonical([{ name: 'a', command: 'x' }, { name: '', command: 'y' }, { command: 'z' }])
    assert.deepEqual(Object.keys(block.mcpServers), ['a'])
  })

  it('produces the shape another MCP client would accept', () => {
    const block = toCanonical([{ name: 'remote', url: 'http://h/mcp' }])
    assert.deepEqual(block, { mcpServers: { remote: { url: 'http://h/mcp' } } })
  })
})

describe('fromAnyShape', () => {
  it('reads a canonical block', () => {
    const read = fromAnyShape({ mcpServers: { a: { command: 'x' }, b: { url: 'http://h/mcp' } } })
    assert.equal(read.shape, 'canonical')
    assert.deepEqual(read.servers.map((s) => s.name), ['a', 'b'])
    assert.equal(read.servers[0].command, 'x')
  })

  it('does not invent policy when the block carries none', () => {
    const read = fromAnyShape({ mcpServers: { a: { command: 'x' } } })
    assert.deepEqual(read.servers[0], { name: 'a', command: 'x' })
  })

  it('honours policy when a full export carries it', () => {
    const read = fromAnyShape([{ name: 'a', command: 'x', enabled: false, maxSkills: 2 }])
    assert.equal(read.shape, 'array')
    assert.equal(read.servers[0].enabled, false)
    assert.equal(read.servers[0].maxSkills, 2)
  })

  it('reads a bare name map, which is how people often paste one server', () => {
    const read = fromAnyShape({ a: { command: 'x' } })
    assert.equal(read.shape, 'canonical')
    assert.equal(read.servers[0].name, 'a')
  })

  it('names what it could not read instead of returning silence', () => {
    assert.match(fromAnyShape({ unrelated: true }).error, /mcpServers/)
    assert.match(fromAnyShape('nope').error, /object/)
  })
})

describe('parseServersText', () => {
  it('reports a syntax error with its message', () => {
    const read = parseServersText('{ "mcpServers": ')
    assert.equal(typeof read.error, 'string')
    assert.equal(read.servers, undefined)
  })

  it('treats empty text as no servers rather than an error', () => {
    assert.deepEqual(parseServersText('   '), { servers: [], shape: 'array' })
  })

  it('round-trips a canonical block', () => {
    const block = { mcpServers: { remote: { url: 'http://h/mcp', headers: { A: 'b' } } } }
    const read = parseServersText(JSON.stringify(block))
    assert.deepEqual(read.servers, [{ name: 'remote', url: 'http://h/mcp', headers: { A: 'b' } }])
  })
})

describe('mergeRows', () => {
  const existing = [
    { name: 'a', url: 'http://old/mcp', enabled: false, maxSkills: 5, exclude: ['tmp-*'] },
    { name: 'b', command: 'npx', include: ['x-*'] },
  ]

  it('takes the pasted connection and keeps the policy it did not mention', () => {
    const merged = mergeRows(existing, [{ name: 'a', url: 'http://new/mcp' }])
    assert.deepEqual(merged.servers[0], {
      name: 'a', url: 'http://new/mcp', enabled: false, maxSkills: 5, exclude: ['tmp-*'],
    })
    assert.deepEqual(merged.keptPolicy, ['a'])
  })

  it('lets the pasted value win where it speaks', () => {
    const merged = mergeRows(existing, [{ name: 'a', url: 'http://new/mcp', enabled: true }])
    assert.equal(merged.servers[0].enabled, true)
    assert.equal(merged.servers[0].maxSkills, 5)
  })

  it('adds a name it has never seen, with no invented policy', () => {
    const merged = mergeRows(existing, [{ name: 'c', url: 'http://c/mcp' }])
    assert.deepEqual(merged.added, ['c'])
    assert.deepEqual(merged.servers.find((s) => s.name === 'c'), { name: 'c', url: 'http://c/mcp' })
  })

  it('removes a name the text no longer mentions, and says so', () => {
    const merged = mergeRows(existing, [{ name: 'a', url: 'http://new/mcp' }])
    assert.deepEqual(merged.removed, ['b'])
  })

  it('reports the counts a caller needs to avoid a silent change', () => {
    const merged = mergeRows(existing, [
      { name: 'a', url: 'http://new/mcp' },
      { name: 'c', url: 'http://c/mcp' },
    ])
    assert.deepEqual(merged.added, ['c'])
    assert.deepEqual(merged.updated, ['a'])
    assert.deepEqual(merged.removed, ['b'])
  })
})
