/**
 * Mount the plugin's browser half the way the harness does.
 *
 * A browser half is a script whose only entry point is
 * `window.__ModuleLoader__.load({ id, factory })`. So a test sets that global,
 * imports the file, and renders whatever the module registered into the
 * `settings.section` slot — with `react` resolved through the factory's
 * `require`, exactly as the shell provides it.
 *
 * What this catches that no unit test can: a component that throws while
 * rendering, a hook order that changes between renders, a tab that renders
 * nothing, an error that escapes to a blank page.
 */

// React 18 warns on every act() unless the environment says it supports it.
globalThis.IS_REACT_ACT_ENVIRONMENT = true

import { act } from 'react-dom/test-utils'
import { createRoot } from 'react-dom/client'
import React from 'react'
import * as jsxRuntime from 'react/jsx-runtime'

/** The section component, registered by the module on first load. */
let Section

/** @returns {Promise<any>} the registered component, loading the module once. */
async function section() {
  if (Section !== undefined) return Section
  globalThis.window.__ModuleLoader__ = {
    load({ id, factory }) {
      // The shell's module table carries `react` and `react/jsx-runtime` as seed
      // entries, which is why the bundle is built against the automatic runtime.
      const module = factory((name) => {
        if (name === 'react') return React
        if (name === 'react/jsx-runtime') return jsxRuntime
        throw new Error(`unexpected require: ${name}`)
      })
      const t = (key) => key
      const ctx = {
        effect: (fn) => {
          fn()
          return () => {}
        },
        locale: { register: () => () => {}, bind: () => t },
        slots: {
          inject: (_name, fn) => fn(),
          register: (_options, component) => {
            Section = component
            return () => {}
          },
        },
      }
      module.apply(ctx)
      module.__id = id
    },
  }
  // Imported once: an ES module body runs a single time, so the registration
  // happens here and every later mount reuses the component it captured.
  await import('../../lib/client.js')
  if (Section === undefined) throw new Error('the module registered no settings.section')
  return Section
}

/** @returns {Promise<void>} resolves once the DOM is ready for a mount. */
export async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

/**
 * Click an element with the state update wrapped in `act`.
 *
 * Dispatching outside `act` still fires the handler, but React defers the
 * re-render, so an assertion that follows sees the old tree. That mistake reads
 * as "the component does not render" rather than "the test did not flush".
 *
 * @param {Element} element - what to click.
 * @returns {Promise<void>} resolves after the re-render.
 */
export async function click(element) {
  await act(async () => {
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
  })
}

/**
 * Load the browser half and mount the section it registers.
 *
 * @param {object} [options] - what to answer instead of the real routes.
 * @param {Record<string, any>} [options.status] - the status body.
 * @param {Record<string, any>} [options.config] - the config body.
 * @param {Record<string, any>} [options.log] - the log body.
 * @param {Record<string, any>} [options.cache] - the cache body.
 * @param {(url: string) => any} [options.onFetch] - overrides a route by URL.
 * @returns {Promise<{container: HTMLElement, unmount: () => void, requests: string[]}>} the mounted tree.
 */
export async function mountPanel(options = {}) {
  const requests = []
  globalThis.fetch = async (url, init) => {
    const href = String(url)
    requests.push(`${init?.method ?? 'GET'} ${href}`)
    const body =
      options.onFetch?.(href) ??
      (href.includes('/cache')
        ? options.cache ?? { root: '/tmp/cache', entries: [], totals: { skills: 0, files: 0, bytes: 0 } }
        : href.includes('/log')
          ? options.log ?? { size: { held: 0, max: 500, total: 0, byKind: {}, bodies: false }, records: [] }
          : href.includes('/config')
            ? options.config ?? baseConfig()
            : href.includes('/act')
              ? { ok: true, status: options.status ?? baseStatus() }
              : options.status ?? baseStatus())
    return { ok: true, status: 200, json: async () => body }
  }

  const Component = await section()

  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(React.createElement(Component))
  })
  await settle()

  return {
    container,
    requests,
    unmount: () => {
      act(() => root.unmount())
      container.remove()
    },
  }
}

/** A status body with one server and two skills. */
export function baseStatus() {
  return {
    updatedAt: new Date().toISOString(),
    cacheDir: '/tmp/cache',
    namespace: true,
    materialize: true,
    allowDynamic: false,
    refreshMs: 300_000,
    descriptionMaxChars: 1024,
    catalogBudget: { tokens: 34, unused: 1, changed: 1 },
    audit: { held: 3, max: 500, total: 3, byKind: { config: 3 }, bodies: false, enabled: true },
    servers: [
      {
        name: 'magpie',
        enabled: true,
        url: 'http://127.0.0.1:3425/mcp',
        connected: true,
        era: '2026-07-28',
        skillsExtension: true,
        directoryRead: true,
        latency: { name: 'magpie', ok: true, connectMs: 3, listMs: 6, ms: 9, at: new Date().toISOString(), detail: '2 skill(s)' },
        latencyHistory: [9, 11],
        skills: [
          {
            name: 'magpie-demo',
            declared: 'demo',
            uri: 'skill://demo/SKILL.md',
            description: 'A demo skill',
            integrity: 'sha256 manifest',
            tokens: 9,
            files: 2,
            bytes: 400,
            frontmatter: { name: 'demo' },
            resourceFiles: [{ uri: 'skill://demo/SKILL.md', digest: 'sha256:abc', size: 400 }],
            uses: { loads: 4, lastLoadAt: new Date().toISOString(), refusals: 0 },
          },
          {
            name: 'magpie-forms',
            declared: 'forms',
            uri: 'skill://forms/SKILL.md',
            description: 'Fill a PDF form',
            integrity: 'sha256 manifest',
            tokens: 25,
            files: 1,
            bytes: 60,
            frontmatter: { name: 'forms' },
            changed: { at: new Date().toISOString(), previous: 'sha256:1111', current: 'sha256:2222' },
            uses: { loads: 0, lastLoadAt: '', refusals: 1 },
          },
        ],
      },
    ],
    totals: { servers: 1, enabled: 1, skills: 2, loads: 4, refusals: 1, files: 3, bytes: 460 },
  }
}

/** A config body matching what the panel edits. */
export function baseConfig() {
  return {
    servers: [{ name: 'magpie', url: 'http://127.0.0.1:3425/mcp', enabled: true }],
    namespace: true,
    materialize: true,
    allowDynamic: false,
    verifyEveryLoad: true,
    cacheDir: '',
    refreshMs: 300_000,
    descriptionMaxChars: 1024,
    audit: true,
    auditMaxEntries: 500,
    auditFile: '',
    auditBodies: false,
  }
}
