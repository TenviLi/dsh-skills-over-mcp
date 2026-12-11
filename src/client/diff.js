/**
 * A line diff small enough to read, for showing what a server changed.
 *
 * Longest-common-subsequence over lines: quadratic, which is fine because a
 * skill body is bounded by `maxSkillBytes` and nobody diffs a file they cannot
 * read. A library would be a real dependency for a few dozen lines of code, and
 * this one is testable without a DOM.
 *
 * @module
 */

/**
 * Compare two texts line by line.
 *
 * @param {string} before - the text that was reviewed.
 * @param {string} after - the text now.
 * @returns {Array<{kind: 'same'|'added'|'removed', text: string}>} an ordered script.
 */
export function diffLines(before, after) {
  const a = String(before ?? '').split('\n')
  const b = String(after ?? '').split('\n')

  // lcs[i][j] = length of the longest common subsequence of a[i:] and b[j:].
  const lcs = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }

  const out = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ kind: 'same', text: a[i] })
      i += 1
      j += 1
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push({ kind: 'removed', text: a[i] })
      i += 1
    } else {
      out.push({ kind: 'added', text: b[j] })
      j += 1
    }
  }
  while (i < a.length) out.push({ kind: 'removed', text: a[i++] })
  while (j < b.length) out.push({ kind: 'added', text: b[j++] })
  return out
}

/**
 * How many lines actually moved, for a summary line.
 * @param {Array<{kind: string}>} script - output of {@link diffLines}.
 * @returns {{added: number, removed: number}} the counts.
 */
export function diffSummary(script) {
  return {
    added: script.filter((line) => line.kind === 'added').length,
    removed: script.filter((line) => line.kind === 'removed').length,
  }
}
