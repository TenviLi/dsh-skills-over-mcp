/**
 * Publish a scoped mirror of this plugin to GitHub Packages.
 *
 * Three constraints make this a rewrite rather than a second `npm publish`:
 *
 * 1. GitHub Packages supports only scoped names, and only lowercase ones, so
 *    `dsh-skills-over-mcp` cannot be published there as itself.
 * 2. The harness loads a browser half by the package's full name, so a renamed
 *    package whose `client.js` still registers the old id would install and
 *    then contribute nothing. The mirror rewrites that id too.
 * 3. GitHub Packages needs an authenticated token even to read a public
 *    package, which makes it a poor install path — npm stays the one the README
 *    gives, and this mirror exists so the repository's Packages tab carries the
 *    release rather than for `dsh plugin add`.
 *
 * Run with `node scripts/publish-gh-package.mjs [--dry-run]`. It packs the
 * tracked files, unpacks them into a temporary directory, rewrites what the
 * rename requires, and publishes from there, so the working tree is untouched.
 *
 * @module
 */

import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const SCOPE = 'tenvili'
const REGISTRY = 'https://npm.pkg.github.com'
const dryRun = process.argv.includes('--dry-run')

/** Run a command and hand back its output. @param {string} command @param {string[]} args @param {string} [cwd] */
function run(command, args, cwd = process.cwd()) {
  return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
}

const repoRoot = new URL('..', import.meta.url).pathname
const source = JSON.parse(await readFile(join(repoRoot, 'package.json'), 'utf8'))
const scoped = `@${SCOPE}/${source.name}`

console.log(`mirroring ${source.name}@${source.version} as ${scoped}`)
const work = await mkdtemp(join(tmpdir(), 'gh-pkg-'))

try {
  // Pack from the repository, so `files` decides what the mirror contains and
  // the two artifacts cannot drift.
  const packed = run('npm', ['pack', '--silent', '--pack-destination', work], repoRoot).trim().split('\n').pop()
  run('tar', ['xzf', join(work, String(packed)), '-C', work])

  const target = join(work, 'package')
  const manifestPath = join(target, 'package.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  manifest.name = scoped
  // The registry is set at publish time; the access field follows this name.
  manifest.publishConfig = { registry: REGISTRY, access: 'public' }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

  // The browser half must register the name it is installed under, or the
  // harness looks up an id no package carries.
  const clientPath = join(target, 'client.js')
  const client = await readFile(clientPath, 'utf8')
  const before = client.indexOf(`id: '${source.name}'`)
  if (before === -1) throw new Error(`client.js does not register id '${source.name}'`)
  await writeFile(clientPath, client.replace(`id: '${source.name}'`, `id: '${scoped}'`))
  console.log(`  client.js id → ${scoped}`)

  const args = ['publish', '--registry', REGISTRY]
  if (dryRun) args.push('--dry-run')
  run('npm', args, target)
  console.log(dryRun ? '  dry run: nothing was published' : '  published')
} finally {
  await rm(work, { recursive: true, force: true })
}
