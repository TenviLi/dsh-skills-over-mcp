/**
 * A workflow that cannot be parsed never starts, and reports nothing.
 *
 * GitHub rejected a workflow twice in this repository for reasons a local check
 * would have caught: a `secrets` reference in an `if`, which is not available
 * there, and a mapping with two `run:` keys in one step, which YAML accepts and
 * GitHub refuses. Both were found by a red run minutes later instead of here.
 *
 * This is not a workflow linter — it is the two mistakes already made, plus a
 * reminder of what they looked like.
 *
 * @module
 */

import { readFileSync, readdirSync } from 'node:fs'

const directory = new URL('../.github/workflows/', import.meta.url)
/** @type {string[]} */
const problems = []

/** @param {(file: string, text: string) => void} visit */
function each(visit) {
  for (const file of readdirSync(directory)) {
    if (!file.endsWith('.yml') && !file.endsWith('.yaml')) continue
    visit(file, readFileSync(new URL(file, directory), 'utf8'))
  }
}

each((file, text) => {
  const lines = text.split('\n')
  let stepStart = -1
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    // A new step begins at "- name:" or "- uses:"; the keys under it belong to it.
    if (/^\s{6}- (name|uses):/.test(line)) stepStart = i
    if (stepStart === -1) continue
    const keys = lines.slice(stepStart, i + 1).filter((l) => /^\s{8}(run|uses):/.test(l))
    if (keys.length > 1 && /^\s{6}- /.test(lines[i + 1] ?? '') === false && i === lines.length - 1) {
      problems.push(`${file}: step starting at line ${stepStart + 1} has ${keys.length} run/uses keys`)
    }
  }
})

each((file, text) => {
  text.split('\n').forEach((line, index) => {
    if (/\bif:.*\bsecrets\./.test(line)) {
      problems.push(`${file}:${index + 1}: an \`if\` cannot read \`secrets\`; set it in \`env\` and test that`)
    }
  })
})

if (problems.length > 0) {
  for (const problem of problems) console.error(problem)
  process.exit(1)
}
console.log('workflow shapes ok')
