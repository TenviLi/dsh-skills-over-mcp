/**
 * The declared configuration.
 *
 * A `Config` schema is what lets the harness validate a patch and render a form
 * instead of asking for YAML by hand, so its defaults are the contract a fresh
 * install runs on. A default that drifts here would silently change what every
 * deployment does.
 */

import assert from 'node:assert/strict'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'

import * as plugin from '../index.js'

describe('the plugin module', () => {
  it('exports apply, which is how a host plugin activates', () => {
    assert.equal(typeof plugin.apply, 'function')
  })

  it('declares the services it cannot run without', () => {
    assert.ok(Array.isArray(plugin.inject))
    assert.ok(plugin.inject.includes('skills'))
  })

  it('exports a Config schema', () => {
    assert.equal(typeof plugin.Config, 'function')
  })
})

describe('Config defaults', () => {
  it('starts with no servers, so an install activates before it is configured', () => {
    const config = plugin.Config({})
    assert.deepEqual(config.servers, [])
  })

  it('defaults every global to the value the README documents', () => {
    const config = plugin.Config({})
    assert.equal(config.namespace, true)
    assert.equal(config.materialize, true)
    assert.equal(config.allowDynamic, false)
    assert.equal(config.refreshMs, 300_000)
    assert.equal(config.descriptionMaxChars, 1024)
  })

  it('fills a server row with the documented defaults', () => {
    const config = plugin.Config({ servers: [{ name: 'x', url: 'http://h/mcp' }] })
    const server = config.servers[0]
    assert.equal(server.enabled, true)
    assert.equal(server.maxSkills, 100)
    assert.equal(server.rank, 600)
    assert.equal(server.maxFileBytes, 0)
    assert.equal(server.timeoutMs, 30_000)
    assert.deepEqual(server.args, [])
  })
})

describe('header templating', () => {
  it('leaves a ${NAME} that names no variable exactly as written', () => {
    const config = plugin.Config({
      servers: [{ name: 'x', url: 'http://h/mcp', headers: { Authorization: 'Bearer ${NOT_SET_ANYWHERE}' } }],
    })
    assert.equal(config.servers[0].headers.Authorization, 'Bearer ${NOT_SET_ANYWHERE}')
  })
})

describe('the verification policy', () => {
  it('defaults to verifying every load, which is what the specification asks', () => {
    assert.equal(plugin.Config({}).verifyEveryLoad, true)
  })

  it('lets a deployment turn it off explicitly', () => {
    assert.equal(plugin.Config({ verifyEveryLoad: false }).verifyEveryLoad, false)
  })
})

describe('the default cache directory', () => {
  /** @param {string | undefined} value */
  function withDshHome(value, run) {
    const before = process.env.DSH_HOME
    if (value === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = value
    try {
      run()
    } finally {
      if (before === undefined) delete process.env.DSH_HOME
      else process.env.DSH_HOME = before
    }
  }

  it('sits under DSH_HOME when the environment sets one', () => {
    const home = join(tmpdir(), 'dsh-home-test')
    withDshHome(home, () => {
      assert.equal(plugin.defaultCacheDir(), join(home, 'mcp-skill-cache'))
    })
  })

  it('falls back to ~/.dsh, not the temporary directory, when DSH_HOME is unset or blank', () => {
    // A profile-launched host can lack DSH_HOME in its process environment
    // (dsh-tui's does), while DSH itself still resolves its home as ~/.dsh.
    // The cache, approvals and saved settings must not move into a directory
    // that gets cleaned without warning.
    for (const value of [undefined, '', '   ']) {
      withDshHome(value, () => {
        assert.equal(plugin.defaultCacheDir(), join(homedir(), '.dsh', 'mcp-skill-cache'))
      })
    }
  })
})
