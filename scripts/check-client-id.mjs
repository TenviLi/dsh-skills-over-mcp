/**
 * The browser half must register the name it is installed under.
 *
 * The shell looks a plugin's client module up by the package's full name; a
 * bundle that registers anything else installs cleanly and contributes nothing,
 * which is the worst shape of broken because it looks fine.
 *
 * Checked on the built artifact rather than the source: the banner that carries
 * the id is added by the bundler, so the artifact is what ships.
 *
 * @module
 */

import { readFileSync } from 'node:fs'

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const built = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')

const match = built.match(/__ModuleLoader__\s*\.\s*load\s*\(\s*\{\s*id:\s*(["'])([^"']+)\1/)
if (match === null) {
  console.error('lib/client.js does not register a module through window.__ModuleLoader__')
  process.exit(1)
}
const id = match[2]

// A tree-shaken-away or unimported module builds green and does nothing at
// runtime, which has already happened once. Each marker is a string that only
// exists if the client module actually contains that code.
const MARKERS = {
  'config-format': 'mcpServers',
  diff: 'removed',
  'body-viewer': 'reviewed',
}
for (const [name, marker] of Object.entries(MARKERS)) {
  if (!built.includes(marker)) {
    console.error(`lib/client.js is missing ${name} (no "${marker}"): the module was not bundled`)
    process.exit(1)
  }
}
if (id !== manifest.name) {
  console.error(`client module id ${id} is not the package name ${manifest.name}; the module would not load`)
  process.exit(1)
}
console.log(`client id ok: ${id}`)
