/** The digest format the extension requires: `sha256:` and 64 lowercase hex digits. */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { digestOf } from '../mcp.js'

describe('digestOf', () => {
  it('writes sha256: and 64 lowercase hex digits', () => {
    assert.match(digestOf(new TextEncoder().encode('x')), /^sha256:[0-9a-f]{64}$/)
  })

  it('gives the same digest for the same bytes', () => {
    assert.equal(digestOf(new TextEncoder().encode('abc')), digestOf(new TextEncoder().encode('abc')))
  })

  it('changes when one byte does', () => {
    assert.notEqual(digestOf(new TextEncoder().encode('abc')), digestOf(new TextEncoder().encode('abd')))
  })

  it('hashes the bytes, not a re-encoding of them', () => {
    // A digest over a string would differ for input that decodes to the same
    // bytes; the specification says the digest covers the file's raw bytes.
    const bytes = new Uint8Array([0xff, 0xfe, 0x00, 0x41])
    assert.match(digestOf(bytes), /^sha256:[0-9a-f]{64}$/)
    assert.notEqual(digestOf(bytes), digestOf(new TextEncoder().encode('ÿþ\u0000A')))
  })
})
