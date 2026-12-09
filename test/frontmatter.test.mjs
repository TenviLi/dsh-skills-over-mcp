/**
 * Front matter parsing.
 *
 * The parser is deliberately a subset, and the comparison against an entry is
 * what decides whether a skill loads. That makes the direction of every
 * failure matter: a value the parser cannot read must compare as absent so the
 * skill is refused, never as something that happens to match.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { parseFrontMatter } from '../mcp.js'

describe('parseFrontMatter', () => {
  it('separates the body from the front matter', () => {
    const { front, body, present } = parseFrontMatter('---\nname: demo\ndescription: d\n---\n# Demo\n\nBody.\n')
    assert.equal(present, true)
    assert.equal(front.name, 'demo')
    assert.equal(body, '# Demo\n\nBody.\n')
  })

  it('says so when a file has no front matter', () => {
    const { present, body } = parseFrontMatter('# Just a body\n')
    assert.equal(present, false)
    assert.equal(body, '# Just a body\n')
  })

  it('normalises CRLF, which a Windows checkout produces', () => {
    const { front, body, present } = parseFrontMatter('---\r\nname: demo\r\ndescription: d\r\n---\r\nBody\r\n')
    assert.equal(present, true)
    assert.equal(front.name, 'demo')
    assert.equal(body, 'Body\n')
  })

  it('reads one level of nesting, which is how metadata is written', () => {
    const { front } = parseFrontMatter('---\nname: demo\nmetadata:\n  version: 2\n  tier: pro\n---\n')
    assert.deepEqual(front.metadata, { version: 2, tier: 'pro' })
  })

  it('reads quotes, numbers, booleans and null as values', () => {
    const { front } = parseFrontMatter('---\nname: "demo"\ncount: 3\nratio: 1.5\nflag: true\noff: false\nnone: null\n---\n')
    assert.equal(front.name, 'demo')
    assert.equal(front.count, 3)
    assert.equal(front.ratio, 1.5)
    assert.equal(front.flag, true)
    assert.equal(front.off, false)
    assert.equal(front.none, null)
  })

  it('drops a trailing comment on an unquoted value', () => {
    const { front } = parseFrontMatter('---\nname: demo   # the name\n---\n')
    assert.equal(front.name, 'demo')
  })

  it('skips blank lines and comments in the block', () => {
    const { front } = parseFrontMatter('---\n# a note\n\nname: demo\n---\n')
    assert.equal(front.name, 'demo')
  })
})
