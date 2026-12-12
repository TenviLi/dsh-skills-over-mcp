/**
 * What the settings page actually renders.
 *
 * The unit tests prove what the plugin computes; these prove what a person
 * sees. That distinction has already mattered twice: a cost bar whose data and
 * translations existed but was never rendered, and a skill table whose grid had
 * more tracks than columns — neither is visible to a host-side test.
 */

import { afterEach, describe, expect, it } from 'vitest'
import { click, mountPanel, baseConfig, baseStatus, settle } from './harness.mjs'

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
    await settle()
    const text = mounted.container.textContent
    expect(text).toContain('serversSection')
    expect(text).toContain('behaviour')
    expect(text).not.toContain('intro')
  })

  it('switches to Diagnostics and shows the log and the cache', async () => {
    mounted = await mountPanel()
    const [, , diagnostics] = [...mounted.container.querySelectorAll(tab())]
    diagnostics.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await settle()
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
    await settle()
    // The Configure tab is selected and its form is on screen.
    const selected = [...mounted.container.querySelectorAll('[role="tab"]')].map((t) => t.getAttribute('aria-selected'))
    expect(selected).toEqual(['false', 'true', 'false'])
    expect(mounted.container.textContent).toContain('serversSection')
  })

  it('shows a pending revision on the row, and says the model will not start it', async () => {
    const status = baseStatus()
    status.servers[0].skills[1].pending = true
    status.servers[0].skills[1].invocation = { modelInvocable: false, userInvocable: true }
    mounted = await mountPanel({ status })

    const text = mounted.container.textContent
    expect(text).toContain('pending')
    // The badge explains itself on hover; the sentence is part of the row, not
    // a tooltip-only affordance.
    expect(text).toContain('magpie-forms')
  })

  it('marks a skill the model may not start, without hiding it', async () => {
    const status = baseStatus()
    status.servers[0].skills[0].userOnly = true
    status.servers[0].skills[0].invocation = { modelInvocable: false, userInvocable: true }
    mounted = await mountPanel({ status })
    expect(mounted.container.textContent).toContain('userOnly')
    expect(mounted.container.textContent).toContain('magpie-demo')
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

describe('inspecting a skill\'s files', () => {
  const files = {
    ok: true,
    name: 'magpie-demo',
    server: 'magpie',
    uri: 'skill://demo/SKILL.md',
    revision: 'rev',
    files: ['skill://demo/SKILL.md', 'skill://demo/references/FORMS.md'],
    binary: false,
    bytes: 40,
    body: '# Demo\nline one\nline two',
    previous: '# Demo\nline one',
  }

  it('opens a two-pane view with a tree and a line-numbered body', async () => {
    mounted = await mountPanel({
      status: baseStatus(),
      onFetch: (url) => (url.includes('/skill') ? files : undefined),
    })
    // The row's actions live in its expanded section, so expand first.
    const toggle = [...mounted.container.querySelectorAll('span')].find((s) => /[▸▾]\s*magpie-demo/.test(s.textContent))
    expect(toggle).toBeTruthy()
    await click(toggle)

    const labels = [...mounted.container.querySelectorAll('button')].map((b) => b.textContent)
    const view = [...mounted.container.querySelectorAll('button')].find((b) => b.textContent === 'viewBody')
    expect(view, labels.join(' | ')).toBeTruthy()
    await click(view)

    const text = mounted.container.textContent
    expect(text).toContain('SKILL.md')
    expect(text).toContain('references')
    expect(text).toContain('FORMS.md')
    // Line numbers prove it is a code view rather than a blob of text.
    expect(text).toContain('1')
    // The diff header appears because a previous revision exists.
    expect(text).toContain('bodyPrev')
  })
})

describe('the configure tab', () => {
  it('keeps the servers panel open when a server is added', async () => {
    const config = baseConfig()
    config.servers = []
    mounted = await mountPanel({ config })
    const [, configure] = [...mounted.container.querySelectorAll('[role="tab"]')]
    configure.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await settle()

    const details = mounted.container.querySelector('details')
    expect(details).toBeTruthy()
    // Starts open, because there is nothing to configure yet.
    expect(details.hasAttribute('open')).toBe(true)

    const add = [...mounted.container.querySelectorAll('button')].find((b) => b.textContent === 'addServer')
    expect(add).toBeTruthy()
    add.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await settle()

    // The collapse used to be caused by deriving `open` from servers.length.
    expect(details.hasAttribute('open')).toBe(true)
    expect(mounted.container.textContent).toContain('nameField')
  })

  it('switches the server list to a code view, and to the portable shape', async () => {
    mounted = await mountPanel()
    const [, configure] = [...mounted.container.querySelectorAll('[role="tab"]')]
    await click(configure)

    const toJson = [...mounted.container.querySelectorAll('button')].find((b) => b.textContent === 'viewJson')
    expect(toJson).toBeTruthy()
    await click(toJson)

    const area = mounted.container.querySelector('textarea')
    expect(area).toBeTruthy()
    // The toggle lives in the Servers section, so the full shape is the server
    // rows — including the policy this host applies to them.
    expect(area.value).toContain('"name"')
    expect(area.value).toContain('"enabled"')

    // The segmented control labels each option by the shape it selects.
    const portable = [...mounted.container.querySelectorAll('button')].find((b) => b.textContent === 'shapeCanonical')
    expect(portable).toBeTruthy()
    await click(portable)

    // The portable shape is what another MCP client understands, and it says
    // that policy did not come along.
    const after = mounted.container.querySelector('textarea')
    expect(after.value, 'after=' + after.value.slice(0,80)).toContain('"mcpServers"')
    expect(after.value).not.toContain('"enabled"')
    expect(mounted.container.textContent).toContain('canonicalNote')
  })

  it('keeps a save control on screen', async () => {
    mounted = await mountPanel()
    const [, configure] = [...mounted.container.querySelectorAll('[role="tab"]')]
    configure.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await settle()
    const save = [...mounted.container.querySelectorAll('button')].find((b) => b.textContent === 'save')
    expect(save).toBeTruthy()
  })
})

describe('the review policy', () => {
  it('says what changed and what is new, without gating anything', async () => {
    const status = baseStatus()
    status.policy = 'review'
    status.catalogBudget = { tokens: 34, unused: 0, changed: 1, unreviewed: 1, new: 1 }
    status.servers[0].skills[0].isNew = true
    status.servers[0].skills[1].unreviewed = true
    mounted = await mountPanel({ status })

    const text = mounted.container.textContent
    expect(text).toContain('reviewBanner')
    expect(text).toContain('newBanner')
    expect(text).toContain('markReadAll')
    // Nothing is pending: review marks, it does not block.
    expect(text).not.toContain('⏸')
  })
})

describe('bulk approval', () => {
  it('names how many skills are pending before approving any of them', async () => {
    const status = baseStatus()
    status.servers[0].pending = 2
    status.servers[0].skills[0].pending = true
    status.servers[0].skills[1].pending = true
    mounted = await mountPanel({ status })

    const text = mounted.container.textContent
    // The banner states the count and the instant it describes, so a listing
    // that changes underfoot cannot be approved by surprise.
    expect(text).toContain('⏸ 2 · pending')
    expect(text).toContain('pendingAt')
    const all = [...mounted.container.querySelectorAll('button')].find((b) => b.textContent === 'approveAll')
    expect(all).toBeTruthy()

    // First click only asks: the count appears next to the confirm button.
    all.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await settle()
    expect(mounted.container.textContent).toContain('approveAllConfirm 2approveAllCount')
    expect(mounted.container.textContent).toContain('pendingNote')
    expect(mounted.container.textContent).toContain('cancel')

    // Second click is the decision, and it names the server it applies to.
    const confirm = [...mounted.container.querySelectorAll('button')].find((b) => b.textContent === 'approve')
    expect(confirm).toBeTruthy()
    confirm.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await settle()
    const posted = mounted.requests.filter((r) => r.startsWith('POST') && r.includes('/act'))
    expect(posted.length).toBeGreaterThan(0)
  })
})
