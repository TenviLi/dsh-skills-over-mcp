/**
 * What the settings page actually renders.
 *
 * The unit tests prove what the plugin computes; these prove what a person
 * sees. That distinction has already mattered twice: a cost bar whose data and
 * translations existed but was never rendered, and a skill table whose grid had
 * more tracks than columns — neither is visible to a host-side test.
 */

import { afterEach, describe, expect, it } from 'vitest'
import { mountPanel, baseStatus } from './harness.mjs'

/** @type {Awaited<ReturnType<typeof mountPanel>> | undefined} */
let mounted

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** @param {string} label */
const tab = (label) => `[role="tab"]`

describe('the settings section', () => {
  it('renders the three tabs, with counts on two of them', async () => {
    mounted = await mountPanel()
    const tabs = [...mounted.container.querySelectorAll(tab())]
    expect(tabs.map((node) => node.textContent)).toEqual(['tabSkills2', 'tabConfig', 'tabDiagnostics3'])
    expect(tabs[0].getAttribute('aria-selected')).toBe('true')
  })

  it('shows the catalog cost, which the status route has carried since 1.5', async () => {
    mounted = await mountPanel()
    const text = mounted.container.textContent
    expect(text).toContain('~34')
    expect(text).toContain('budgetUnused 1')
    expect(text).toContain('budgetChanged 1')
  })

  it('lists each server with its skills, and their token cost', async () => {
    mounted = await mountPanel()
    const text = mounted.container.textContent
    expect(text).toContain('magpie')
    expect(text).toContain('magpie-demo')
    expect(text).toContain('magpie-forms')
    expect(text).toContain('25')
  })

  it('marks a skill whose content changed', async () => {
    mounted = await mountPanel()
    expect(mounted.container.textContent).toContain('changed')
  })

  it('switches to Configure and shows the server form', async () => {
    mounted = await mountPanel()
    const [, configure] = [...mounted.container.querySelectorAll(tab())]
    configure.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await Promise.resolve()
    const text = mounted.container.textContent
    expect(text).toContain('serversSection')
    expect(text).toContain('behaviour')
    expect(text).not.toContain('intro')
  })

  it('switches to Diagnostics and shows the log and the cache', async () => {
    mounted = await mountPanel()
    const [, , diagnostics] = [...mounted.container.querySelectorAll(tab())]
    diagnostics.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await Promise.resolve()
    const text = mounted.container.textContent
    expect(text).toContain('audit')
    expect(text).toContain('cacheTitle')
  })

  it('points an empty install at the tab that holds the form', async () => {
    const empty = baseStatus()
    empty.servers = []
    empty.totals = { servers: 0, enabled: 0, skills: 0, loads: 0, refusals: 0, files: 0, bytes: 0 }
    empty.catalogBudget = { tokens: 0, unused: 0, changed: 0 }
    mounted = await mountPanel({ status: empty })
    const cta = [...mounted.container.querySelectorAll('button')].find((b) => b.textContent === 'noServersCta')
    expect(cta).toBeTruthy()
    cta.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await Promise.resolve()
    // The Configure tab is selected and its form is on screen.
    const selected = [...mounted.container.querySelectorAll('[role="tab"]')].map((t) => t.getAttribute('aria-selected'))
    expect(selected).toEqual(['false', 'true', 'false'])
    expect(mounted.container.textContent).toContain('serversSection')
  })

  it('names an empty install rather than showing nothing', async () => {
    const empty = baseStatus()
    empty.servers = []
    empty.totals = { servers: 0, enabled: 0, skills: 0, loads: 0, refusals: 0, files: 0, bytes: 0 }
    empty.catalogBudget = { tokens: 0, unused: 0, changed: 0 }
    mounted = await mountPanel({ status: empty })
    expect(mounted.container.textContent).toContain('noServers')
  })

  it('keeps a render failure inside the section instead of blanking the page', async () => {
    // A status body shaped wrong enough to break a row, but not the shell.
    const broken = baseStatus()
    // @ts-expect-error deliberately wrong: the panel must survive a bad payload
    broken.servers[0].skills = [{ name: 'broken' }]
    mounted = await mountPanel({ status: broken })
    // Either the row degrades or the boundary shows its message; what must not
    // happen is an empty container.
    expect(mounted.container.textContent.length).toBeGreaterThan(0)
  })
})
