/**
 * The line diff behind "what changed since you approved this".
 *
 * It exists so a change can be judged rather than clicked past, which makes the
 * failure mode of a wrong diff worse than no diff: a user who is told nothing
 * changed approves whatever arrived.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { diffLines, diffSummary } from '../src/client/diff.js'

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
