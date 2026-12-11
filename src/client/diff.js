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


/**
 * Turn a skill's manifest uris into a directory tree for display.
 *
 * A skill is a directory, so its inspection view has to show that rather than a
 * flat list: `references/FORMS.md` and `references/notes/FORMS.md` are different
 * files, and flattening them hides the structure the body is written against.
 *
 * Empty parent directories are kept, because "there is a templates folder" is
 * itself information when reading a body that says "copy templates/invoice.md".
 *
 * @param {string[]} uris - every file uri in the manifest.
 * @param {string} rootUri - the skill's own `SKILL.md` uri, used to strip the prefix.
 * @param {Set<string>} [collapsed] - directory paths whose children are hidden.
 * @returns {Array<{label: string, depth: number, path: string, uri?: string, directory: boolean}>} rows, in display order.
 */
export function fileTree(uris, rootUri, collapsed = new Set()) {
  const root = String(rootUri ?? '').replace(/\/SKILL\.md$/, '/')
  /** @type {Map<string, Set<string>>} */
  const dirs = new Map([['', new Set()]])
  /** @type {Array<{path: string, uri: string}>} */
  const files = []

  for (const uri of uris) {
    const path = String(uri).startsWith(root) ? String(uri).slice(root.length) : String(uri)
    files.push({ path, uri: String(uri) })
    const parts = path.split('/')
    for (let i = 1; i < parts.length; i += 1) {
      const parent = parts.slice(0, i - 1).join('/')
      const dir = parts.slice(0, i).join('/')
      if (!dirs.has(dir)) dirs.set(dir, new Set())
      if (!dirs.has(parent)) dirs.set(parent, new Set())
      dirs.get(parent).add(dir)
    }
  }

  const rows = []
  const walk = (dir, depth) => {
    // Files at this level first, then subdirectories: `SKILL.md` is the entry
    // point and belongs at the top, not below three folders.
    const mine = files
      .filter((f) => {
        const parent = f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : ''
        return parent === dir
      })
      .sort((a, b) => a.path.localeCompare(b.path))
    for (const file of mine) {
      rows.push({ label: file.path.split('/').pop() ?? file.path, path: file.path, depth, uri: file.uri, directory: false })
    }
    const children = dirs.get(dir) ?? new Set()
    for (const child of [...children].sort()) {
      rows.push({ label: child.split('/').pop() ?? child, path: child, depth, directory: true })
      // A collapsed directory hides its subtree but stays visible itself, which
      // is how every file tree behaves and what makes a deep skill navigable.
      if (!collapsed.has(child)) walk(child, depth + 1)
    }
  }
  walk('', 0)
  return rows
}
