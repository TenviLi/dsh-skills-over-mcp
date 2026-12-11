/**
 * The line diff behind "what changed since you approved this".
 *
 * It exists so a change can be judged rather than clicked past, which makes the
 * failure mode of a wrong diff worse than no diff: a user who is told nothing
 * changed approves whatever arrived.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { diffLines, diffSummary, fileTree } from '../src/client/diff.js'

describe('diffLines', () => {
  it('says nothing changed for identical text', () => {
    const script = diffLines('a\nb', 'a\nb')
    assert.deepEqual(script.map((s) => s.kind), ['same', 'same'])
    assert.deepEqual(diffSummary(script), { added: 0, removed: 0 })
  })

  it('marks a rewritten line as one removal and one addition', () => {
    const script = diffLines('a\nb\nc', 'a\nB\nc')
    assert.deepEqual(diffSummary(script), { added: 1, removed: 1 })
    assert.deepEqual(script.map((s) => s.kind), ['same', 'removed', 'added', 'same'])
  })

  it('reports an added line and a removed line separately', () => {
    assert.deepEqual(diffSummary(diffLines('a\nc', 'a\nb\nc')), { added: 1, removed: 0 })
    assert.deepEqual(diffSummary(diffLines('a\nb\nc', 'a\nc')), { added: 0, removed: 1 })
  })

  it('handles an empty side', () => {
    assert.deepEqual(diffSummary(diffLines('', 'a\nb')), { added: 2, removed: 1 })
    assert.deepEqual(diffSummary(diffLines('a\nb', '')), { added: 1, removed: 2 })
  })

  it('keeps every line of both sides in the script', () => {
    const before = 'one\ntwo\nthree'
    const after = 'one\nTWO\nthree\nfour'
    const script = diffLines(before, after)
    assert.equal(script.filter((s) => s.kind !== 'added').length, before.split('\n').length)
    assert.equal(script.filter((s) => s.kind !== 'removed').length, after.split('\n').length)
  })

  it('does not rewrite an unchanged prefix as a removal', () => {
    // The common case: a line appended. A naive diff would report the whole body
    // as removed and re-added, which is exactly the noise that trains people to
    // ignore the diff.
    const script = diffLines('a\nb\nc', 'a\nb\nc\nd')
    assert.deepEqual(diffSummary(script), { added: 1, removed: 0 })
  })
})

describe('fileTree', () => {
  const uris = [
    'skill://d/SKILL.md',
    'skill://d/references/FORMS.md',
    'skill://d/references/notes/a.md',
    'skill://d/templates/invoice.md',
  ]

  it('puts the body first, because it is the entry point', () => {
    const rows = fileTree(uris, 'skill://d/SKILL.md')
    assert.equal(rows[0].label, 'SKILL.md')
    assert.equal(rows[0].uri, 'skill://d/SKILL.md')
  })

  it('nests files under their directories, at the right depth', () => {
    const rows = fileTree(uris, 'skill://d/SKILL.md')
    const forms = rows.find((r) => r.label === 'FORMS.md')
    const notes = rows.find((r) => r.label === 'notes')
    const a = rows.find((r) => r.label === 'a.md')
    assert.equal(forms.depth, 1)
    assert.equal(notes.depth, 1)
    assert.equal(a.depth, 2)
  })

  it('marks directories so they cannot be mistaken for files', () => {
    const rows = fileTree(uris, 'skill://d/SKILL.md')
    assert.equal(rows.find((r) => r.label === 'references').directory, true)
    assert.equal(rows.find((r) => r.label === 'FORMS.md').directory, false)
  })

  it('lists every file exactly once', () => {
    const rows = fileTree(uris, 'skill://d/SKILL.md')
    const files = rows.filter((r) => r.directory === false)
    assert.equal(files.length, uris.length)
    assert.deepEqual([...new Set(files.map((f) => f.uri))].length, uris.length)
  })

  it('survives a manifest with only the body', () => {
    const rows = fileTree(['skill://d/SKILL.md'], 'skill://d/SKILL.md')
    assert.deepEqual(rows.map((r) => r.label), ['SKILL.md'])
  })
})
