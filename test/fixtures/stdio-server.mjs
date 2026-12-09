/**
 * A minimal MCP server over stdio, for the transport test.
 *
 * MCP's stdio framing is one JSON object per line — no `Content-Length`
 * header — so this reads lines, answers, and writes a line back. It implements
 * only what the skills extension needs, so a failure in the test is a failure
 * of the transport or of the client rather than of this fixture.
 *
 * @module
 */

import { createHash } from 'node:crypto'
import { createInterface } from 'node:readline'

const SKILL = '---\nname: demo\ndescription: A demo skill over stdio\n---\n# Demo\n\nRead references/notes.md.\n'
const NOTES = 'notes over stdio\n'

/** @param {Buffer | string} bytes */
const digest = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`

const manifest = [
  { uri: 'skill://demo/SKILL.md', digest: digest(Buffer.from(SKILL)), size: Buffer.byteLength(SKILL) },
  { uri: 'skill://demo/references/notes.md', digest: digest(Buffer.from(NOTES)), size: Buffer.byteLength(NOTES) },
]

const frontmatter = { name: 'demo', description: 'A demo skill over stdio' }

/** @param {any} message */
function answer(message) {
  const reply = (result) => ({ jsonrpc: '2.0', id: message.id, result })
  const failure = (code, text) => ({ jsonrpc: '2.0', id: message.id, error: { code, message: text } })

  switch (message.method) {
    case 'server/discover':
      return reply({
        resultType: 'complete',
        supportedVersions: ['2026-07-28', '2025-06-18'],
        capabilities: { tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/skills': { directoryRead: true } } },
        ttlMs: 3_600_000,
        cacheScope: 'public',
        _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'stdio-fixture', version: '1.0.0' } },
      })
    case 'initialize':
      return reply({
        protocolVersion: '2025-06-18',
        capabilities: { tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/skills': {} } },
        serverInfo: { name: 'stdio-fixture', version: '1.0.0' },
      })
    case 'skills/list':
      return reply({
        resultType: 'complete',
        skills: [{ uri: 'skill://demo/SKILL.md', frontmatter, resources: manifest }],
        ttlMs: 60_000,
        cacheScope: 'private',
      })
    case 'skills/get':
      return reply({
        resultType: 'complete',
        skill: { uri: 'skill://demo/SKILL.md', frontmatter, resources: manifest },
        ttlMs: 60_000,
        cacheScope: 'private',
      })
    case 'resources/read': {
      const uri = String(message.params?.uri ?? '')
      const path = uri.replace('skill://demo/', '')
      const text = path === 'SKILL.md' ? SKILL : path === 'references/notes.md' ? NOTES : undefined
      if (text === undefined) return failure(-32602, `no such resource: ${uri}`)
      return reply({
        resultType: 'complete',
        contents: [{ uri, mimeType: 'text/markdown', text }],
        ttlMs: 0,
        cacheScope: 'private',
      })
    }
    default:
      return failure(-32601, `method not found: ${String(message.method)}`)
  }
}

const lines = createInterface({ input: process.stdin, terminal: false })
lines.on('line', (line) => {
  const text = line.trim()
  if (text === '') return
  let message
  try {
    message = JSON.parse(text)
  } catch {
    return
  }
  if (message.id === undefined) return // a notification needs no answer
  process.stdout.write(`${JSON.stringify(answer(message))}\n`)
})
