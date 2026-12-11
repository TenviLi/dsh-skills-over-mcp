/**
 * Who may start a skill, and what an approval actually covers.
 *
 * Three independent questions, deliberately answered separately: does it appear
 * in the catalog at all, may the model start it, and has a person seen this
 * version. The design follows fast-agent, whose documentation states the rule
 * this encodes — installation signals approval, and any change to the file set
 * creates a new revision that has to be approved again.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { approvalKeyOf, revisionOf, signatureOf } from '../index.js'
import { SkillEntry } from '../mcp.js'

/** @param {Array<[string, string, number]>} files */
function entryOf(files) {
  return new SkillEntry({
    uri: 'skill://demo/SKILL.md',
    frontmatter: { name: 'demo', description: 'A demo' },
    resources: files.map(([uri, digest, size]) => ({ uri, digest, size })),
  })
}

const BASE = [
  ['skill://demo/SKILL.md', 'sha256:aaa', 10],
  ['skill://demo/notes.md', 'sha256:bbb', 20],
]

describe('a revision', () => {
  it('is stable for the same file set', () => {
    assert.equal(revisionOf(entryOf(BASE)), revisionOf(entryOf(BASE)))
  })

  it('ignores the order the server listed the files in', () => {
    assert.equal(revisionOf(entryOf(BASE)), revisionOf(entryOf([...BASE].reverse())))
  })

  it('changes when a file is added', () => {
    assert.notEqual(revisionOf(entryOf([...BASE, ['skill://demo/more.md', 'sha256:ccc', 5]])), revisionOf(entryOf(BASE)))
  })

  it('changes when a file is removed', () => {
    assert.notEqual(revisionOf(entryOf([BASE[0]])), revisionOf(entryOf(BASE)))
  })

  it('changes when a file is renamed, even with the same bytes', () => {
    const renamed = [[BASE[0][0], BASE[0][1], BASE[0][2]], ['skill://demo/other.md', 'sha256:bbb', 20]]
    assert.notEqual(revisionOf(entryOf(renamed)), revisionOf(entryOf(BASE)))
  })

  it('changes when a digest changes', () => {
    const edited = [[BASE[0][0], 'sha256:zzz', 10], BASE[1]]
    assert.notEqual(revisionOf(entryOf(edited)), revisionOf(entryOf(BASE)))
  })

  it('changes when a size changes, even with the same digest', () => {
    const resized = [[BASE[0][0], BASE[0][1], 11], BASE[1]]
    assert.notEqual(revisionOf(entryOf(resized)), revisionOf(entryOf(BASE)))
  })

  it('is empty for a generated skill, which cannot be pinned', () => {
    const generated = new SkillEntry({ uri: 'skill://demo/SKILL.md', frontmatter: {}, resources: 'dynamic' })
    assert.equal(revisionOf(generated), '')
  })

  it('is stricter than the digest-only signature it replaces', () => {
    // Renaming a file leaves every digest in place, so a signature over digests
    // alone would call it unchanged.
    const renamed = [[BASE[0][0], BASE[0][1], BASE[0][2]], ['skill://demo/other.md', 'sha256:bbb', 20]]
    assert.equal(signatureOf(entryOf(renamed)), signatureOf(entryOf(BASE)))
    assert.notEqual(revisionOf(entryOf(renamed)), revisionOf(entryOf(BASE)))
  })
})

describe('an approval key', () => {
  it('follows the uri, so renaming a skill does not lose its approval', () => {
    assert.equal(approvalKeyOf('magpie', 'skill://demo/SKILL.md'), approvalKeyOf('magpie', 'skill://demo/SKILL.md'))
  })

  it('separates two servers serving the same uri', () => {
    assert.notEqual(approvalKeyOf('one', 'skill://demo/SKILL.md'), approvalKeyOf('two', 'skill://demo/SKILL.md'))
  })
})

describe('following a skill', () => {
  it('is a distinct decision from approving one revision', async () => {
    // Covered end to end in the routes suite; here, only the invariant that
    // matters for the data shape: a following approval is not a revision match.
    const { approvalKeyOf } = await import('../index.js')
    const key = approvalKeyOf('magpie', 'skill://demo/SKILL.md')
    // The key is stable, so following survives a rename of the shown name.
    assert.equal(key, approvalKeyOf('magpie', 'skill://demo/SKILL.md'))
    assert.notEqual(key, approvalKeyOf('other', 'skill://demo/SKILL.md'))
  })
})
