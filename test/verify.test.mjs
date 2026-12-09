/**
 * The check that decides whether a skill loads.
 *
 * SEP-2640 puts this on the host: a host that retrieves a file listed in a
 * skill's `resources` MUST verify the content against that entry's digest, and
 * after fetching a `SKILL.md` it MUST compare its front matter field by field
 * with the entry's. Every case here is one where getting it wrong would either
 * admit bytes the catalog did not promise, or refuse bytes it did.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { SkillEntry, digestOf, verifyEntry } from '../mcp.js'

const GOOD = '---\nname: demo\ndescription: A demo\n---\n# Demo\n\nBody.\n'

/** @param {string} text @param {Record<string, unknown>} [front] */
function entryFor(text, front) {
  const bytes = new TextEncoder().encode(text)
  return new SkillEntry({
    uri: 'skill://demo/SKILL.md',
    frontmatter: front ?? { name: 'demo', description: 'A demo' },
    resources: [{ uri: 'skill://demo/SKILL.md', digest: digestOf(bytes), size: bytes.byteLength }],
  })
}

describe('verifyEntry', () => {
  it('accepts the bytes its manifest describes, and returns the body', () => {
    const result = verifyEntry(entryFor(GOOD), new TextEncoder().encode(GOOD))
    assert.equal(result.ok, true, result.ok === false ? result.why : '')
    assert.equal(result.body, '# Demo\n\nBody.\n')
  })

  it('refuses a size that disagrees, before hashing anything', () => {
    const result = verifyEntry(entryFor(GOOD), new TextEncoder().encode(GOOD + 'extra'))
    assert.equal(result.ok, false)
    assert.match(result.why, /bytes/)
  })

  it('refuses bytes whose digest is not the one the entry carries', () => {
    const result = verifyEntry(entryFor(GOOD), new TextEncoder().encode(GOOD.replace('Body.', 'Body!')))
    assert.equal(result.ok, false)
    assert.match(result.why, /digest/)
  })

  it('refuses front matter that disagrees with the entry', () => {
    const entry = entryFor(GOOD, { name: 'demo', description: 'Something else' })
    const result = verifyEntry(entry, new TextEncoder().encode(GOOD))
    assert.equal(result.ok, false)
    assert.match(result.why, /description/)
  })

  it('compares nested front matter rather than ignoring it', () => {
    const text = '---\nname: demo\nmetadata:\n  version: 2\n---\nBody\n'
    const bytes = new TextEncoder().encode(text)

    const same = verifyEntry(entryFor(text, { name: 'demo', metadata: { version: 2 } }), bytes)
    assert.equal(same.ok, true, same.ok === false ? same.why : '')

    const differs = verifyEntry(entryFor(text, { name: 'demo', metadata: { version: 3 } }), bytes)
    assert.equal(differs.ok, false)
  })

  it('refuses a generated skill, which carries no digest at all', () => {
    const entry = new SkillEntry({ uri: 'skill://demo/SKILL.md', frontmatter: {}, resources: 'dynamic' })
    const result = verifyEntry(entry, new TextEncoder().encode(GOOD))
    assert.equal(result.ok, false)
    assert.match(result.why, /generated/)
  })

  it('refuses a file the manifest does not list', () => {
    const entry = new SkillEntry({ uri: 'skill://demo/SKILL.md', frontmatter: { name: 'demo' }, resources: [] })
    const result = verifyEntry(entry, new TextEncoder().encode(GOOD))
    assert.equal(result.ok, false)
    assert.match(result.why, /manifest/)
  })
})
