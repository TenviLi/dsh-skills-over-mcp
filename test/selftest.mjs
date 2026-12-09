/**
 * Self-test for the parts of this plugin that need no server.
 *
 * The verification path is the one that decides whether a skill loads at all,
 * so it is checked here against the cases that matter: bytes that changed, a
 * digest that does not match, a front matter that disagrees with its entry,
 * and the two ways a skill can be unverifiable. Everything else is parsing and
 * naming, which is cheap to pin.
 *
 * Run with `node test/selftest.mjs`. Exits non-zero on the first failure.
 *
 * @module
 */

import assert from 'node:assert/strict'

import {
  McpError,
  SkillEntry,
  digestOf,
  parseFrontMatter,
  verifyEntry,
} from '../mcp.js'

let passed = 0
let failed = 0

/**
 * Run one check and report it.
 * @param {string} name - what is being checked.
 * @param {() => void} body - the assertion.
 * @returns {void}
 */
function check(name, body) {
  try {
    body()
    passed += 1
    console.log(`  ok   ${name}`)
  } catch (error) {
    failed += 1
    console.error(`  FAIL ${name}`)
    console.error(`       ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * An entry whose manifest describes these exact bytes.
 * @param {string} text - the SKILL.md.
 * @param {Record<string, unknown>} [front] - the front matter the entry claims.
 * @returns {SkillEntry} the entry.
 */
function entryFor(text, front) {
  const bytes = new TextEncoder().encode(text)
  return new SkillEntry({
    uri: 'skill://demo/SKILL.md',
    frontmatter: front ?? { name: 'demo', description: 'A demo' },
    resources: [{ uri: 'skill://demo/SKILL.md', digest: digestOf(bytes), size: bytes.byteLength }],
  })
}

const GOOD = '---\nname: demo\ndescription: A demo\n---\n# Demo\n\nBody.\n'

console.log('verify:')

check('the bytes its manifest describes are accepted', () => {
  const result = verifyEntry(entryFor(GOOD), new TextEncoder().encode(GOOD))
  assert.equal(result.ok, true, result.ok === false ? result.why : '')
  assert.equal(result.body, '# Demo\n\nBody.\n')
})

check('a size that disagrees is refused before hashing', () => {
  const entry = entryFor(GOOD)
  const longer = new TextEncoder().encode(GOOD + 'extra')
  const result = verifyEntry(entry, longer)
  assert.equal(result.ok, false)
  assert.match(result.why, /bytes/)
})

check('a digest that disagrees is refused', () => {
  const entry = entryFor(GOOD)
  const swapped = new TextEncoder().encode(GOOD.replace('Body.', 'Body!'))
  const result = verifyEntry(entry, swapped)
  assert.equal(result.ok, false)
  assert.match(result.why, /digest/)
})

check('front matter that disagrees with the entry is refused', () => {
  const entry = entryFor(GOOD, { name: 'demo', description: 'Something else' })
  const result = verifyEntry(entry, new TextEncoder().encode(GOOD))
  assert.equal(result.ok, false)
  assert.match(result.why, /description/)
})

check('a generated skill is refused, having no digest', () => {
  const entry = new SkillEntry({ uri: 'skill://demo/SKILL.md', frontmatter: {}, resources: 'dynamic' })
  const result = verifyEntry(entry, new TextEncoder().encode(GOOD))
  assert.equal(result.ok, false)
  assert.match(result.why, /generated/)
})

check('a file the manifest omits is refused', () => {
  const entry = new SkillEntry({
    uri: 'skill://demo/SKILL.md',
    frontmatter: { name: 'demo' },
    resources: [],
  })
  const result = verifyEntry(entry, new TextEncoder().encode(GOOD))
  assert.equal(result.ok, false)
  assert.match(result.why, /manifest/)
})

check('nested front matter is compared, not ignored', () => {
  const text = '---\nname: demo\nmetadata:\n  version: 2\n---\nBody\n'
  const entry = entryFor(text, { name: 'demo', metadata: { version: 2 } })
  const bytes = new TextEncoder().encode(text)
  const same = verifyEntry(entry, bytes)
  assert.equal(same.ok, true, same.ok === false ? same.why : '')

  const differs = verifyEntry(entryFor(text, { name: 'demo', metadata: { version: 3 } }), bytes)
  assert.equal(differs.ok, false)
})

console.log('front matter:')

check('a body is separated from its front matter', () => {
  const { front, body, present } = parseFrontMatter(GOOD)
  assert.equal(present, true)
  assert.equal(front.name, 'demo')
  assert.equal(body, '# Demo\n\nBody.\n')
})

check('a file with no front matter says so', () => {
  const { present } = parseFrontMatter('# Just a body\n')
  assert.equal(present, false)
})

check('CRLF is normalised', () => {
  const { front, present } = parseFrontMatter('---\r\nname: demo\r\ndescription: d\r\n---\r\nBody\r\n')
  assert.equal(present, true)
  assert.equal(front.name, 'demo')
})

check('quotes, numbers and booleans are read as values', () => {
  const { front } = parseFrontMatter('---\nname: "demo"\ncount: 3\nflag: true\nnone: null\n---\n')
  assert.equal(front.name, 'demo')
  assert.equal(front.count, 3)
  assert.equal(front.flag, true)
  assert.equal(front.none, null)
})

console.log('digest:')

check('the format is sha256: and 64 lowercase hex digits', () => {
  const value = digestOf(new TextEncoder().encode('x'))
  assert.match(value, /^sha256:[0-9a-f]{64}$/)
})

check('the same bytes give the same digest, a changed byte does not', () => {
  const a = digestOf(new TextEncoder().encode('abc'))
  const b = digestOf(new TextEncoder().encode('abc'))
  const c = digestOf(new TextEncoder().encode('abd'))
  assert.equal(a, b)
  assert.notEqual(a, c)
})

console.log('errors:')

check('an McpError keeps its code', () => {
  const error = new McpError(-32002, 'gone')
  assert.equal(error.code, -32002)
  assert.equal(error.message, 'gone')
})

console.log('')
console.log(`${passed} passed, ${failed} failed`)
if (failed > 0) process.exit(1)
