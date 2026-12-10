import { defineConfig } from 'tsdown'

/**
 * The browser half, as the shell expects to receive it.
 *
 * The shell loads a plugin's browser code by handing `window.__ModuleLoader__`
 * a factory: it resolves `require('react')` against its own frozen module table
 * and keeps the result. So the bundle is CJS, React is external — two copies of
 * React would break every hook in the file — and the factory wrapper is added
 * here rather than written by hand.
 *
 * The pattern is the one the mature plugins in this ecosystem use, recorded in
 * docs/TOOLING.md.
 */
export default defineConfig({
  name: 'dsh-skills-over-mcp/client',
  entry: { client: 'src/client/index.jsx' },
  outDir: 'lib',
  format: 'cjs',
  platform: 'browser',
  dts: false,
  sourcemap: false,
  clean: false,
  jsx: 'transform',
  deps: { neverBundle: ['react', 'react/jsx-runtime', 'react-dom/client'] },
  outputOptions: {
    entryFileNames: 'client.js',
    banner: `window.__ModuleLoader__.load({ id: "dsh-skills-over-mcp", factory: (require) => {`,
    footer: 'return module.exports; } });',
    intro: 'var module = { exports: {} }; var exports = module.exports;',
  },
})
