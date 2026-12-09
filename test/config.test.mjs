/**
 * The declared configuration.
 *
 * A `Config` schema is what lets the harness validate a patch and render a form
 * instead of asking for YAML by hand, so its defaults are the contract a fresh
 * install runs on. A default that drifts here would silently change what every
 * deployment does.
 */

import assert from 'node:assert/strict'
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
