/**
 * When a retry is worth making.
 *
 * A retry costs the backoff and changes nothing when the server has already
 * answered — and the case that motivated this is exactly that: a skill whose
 * bytes stopped matching its digest, where `skills/get` answers with an error
 * and the backoff only made a certain failure slow.
 *
 * The distinction the code makes is whether an answer arrived, which the SDK
 * reports plainly: a numeric code is a JSON-RPC error from the server, a string
 * code is the transport failing.
 */

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'

import { McpError, SkillsServer } from '../mcp.js'

/**
 * A server that answers the handshake, then fails every other call with a
 * JSON-RPC error.
 * @returns {Promise<{url: string, calls: () => number, close: () => Promise<void>}>} the server and its call count.
 */
async function erroringServer() {
  let calls = 0
  const server = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => { raw += c })
    req.on('end', () => {
      calls += 1
      const message = JSON.parse(raw || '{}')
      const reply = (result) => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, result }))
      }
      if (message.method === 'server/discover') {
        return reply({
          resultType: 'complete',
          supportedVersions: ['2026-07-28'],
          capabilities: { tools: {}, resources: {} },
          ttlMs: 3_600_000,
          cacheScope: 'public',
          _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'err', version: '1' } },
        })
      }
      if (message.method === 'initialize') {
        return reply({
          protocolVersion: '2025-06-18',
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name: 'err', version: '1' },
        })
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'method not found' } }))
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return {
    url: `http://127.0.0.1:${port}/mcp`,
    calls: () => calls,
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

describe('retry policy', () => {
  /** @type {Awaited<ReturnType<typeof erroringServer>>} */
  let server
  before(async () => { server = await erroringServer() })
  after(async () => { await server.close() })

  it('does not retry an error the server answered with', async () => {
    const skills = new SkillsServer({ name: 'err', url: server.url, retries: 3, retryDelayMs: 1 })
    // Connect first: the handshake is one call of its own, and counting it
    // would make the assertion about the wrong thing.
    await skills.connect()
    const before = server.calls()
    await assert.rejects(() => skills.request('skills/whatever', {}), McpError)
    const spent = server.calls() - before
    assert.equal(spent, 1, `one attempt expected, saw ${spent}`)
    await skills.close()
  })

  it('reports the server code it received', async () => {
    const skills = new SkillsServer({ name: 'err', url: server.url, retries: 0 })
    try {
      await skills.request('skills/whatever', {})
      assert.fail('the call should have failed')
    } catch (error) {
      assert.equal(error.code, -32601)
      assert.match(error.message, /method not found/)
    } finally {
      await skills.close()
    }
  })
})
