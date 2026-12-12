import assert from 'node:assert/strict'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { ROOT, SECRET_LIKE, read, readJson } from './helpers.mjs'

const APP = 'nod-app/src/apps/kom360'
const manifest = readJson(`${APP}/plugin.json`)
const mcp = readJson(`${APP}/mcp.json`)
const app = readJson(`${APP}/io.n8n.nod/app.json`)
const contract = readJson(`${APP}/io.n8n.nod/contract.json`)

const visible = (value, max) =>
  typeof value === 'string' && value.length > 0 && value.length <= max && value === value.trim()

describe('Nod app folder (offline mirror of the Nod app profile v1, not a substitute for pnpm check:apps)', () => {
  it('uses the Agent Plugins 1.0.0 manifest with the fixed io.n8n.nod reference', () => {
    assert.equal(manifest.$schema, 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json')
    assert.equal(manifest.name, 'kom360')
    assert.match(manifest.name, /^[a-z][a-z0-9-]{0,38}[a-z0-9]$/)
    assert.match(manifest.version, /^\d+\.\d+\.\d+$/)
    assert.ok(visible(manifest.description, 1000))
    assert.deepEqual(manifest.extensions, { 'io.n8n.nod': { app: './io.n8n.nod/app.json' } })
    const allowed = ['$schema', 'name', 'version', 'description', 'author', 'homepage', 'repository', 'license', 'keywords', 'extensions']
    for (const key of Object.keys(manifest)) assert.ok(allowed.includes(key), key)
    assert.ok(visible(manifest.author.name, 200))
  })

  it('declares one Streamable HTTP server on public HTTPS, default port, no query or fragment', () => {
    assert.equal(mcp.$schema, 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json')
    const names = Object.keys(mcp.mcpServers)
    assert.deepEqual(names, [app.connection.server])
    const server = mcp.mcpServers[names[0]]
    assert.equal(server.type, 'streamable-http')
    const url = new URL(server.url)
    assert.equal(url.protocol, 'https:')
    assert.equal(url.port, '')
    assert.equal(url.search + url.hash + url.username + url.password, '')
  })

  it('fills the Nod settings within their limits', () => {
    assert.equal(app.$schema, 'https://nod.n8n.io/docs/schemas/apps/v1/app.schema.json')
    assert.ok(visible(app.displayName, 80))
    assert.match(app.icon, /^\.\/io\.n8n\.nod\/[a-zA-Z0-9_-]+\.(?:svg|png|webp)$/)
    const icon = join(ROOT, APP, app.icon)
    assert.ok(existsSync(icon) && statSync(icon).size > 0 && statSync(icon).size <= 128 * 1024)
    assert.ok(app.prompts.length >= 2 && app.prompts.length <= 4)
    assert.ok(app.requirements.length >= 1 && app.requirements.length <= 8)
    assert.ok(app.limitations.length >= 1 && app.limitations.length <= 8)
    for (const p of app.prompts) assert.ok(visible(p, 240), p)
    for (const r of [...app.requirements, ...app.limitations]) assert.ok(visible(r, 300), r)
    const allowed = ['$schema', 'displayName', 'icon', 'categories', 'prompts', 'requirements', 'limitations', 'connection']
    for (const key of Object.keys(app)) assert.ok(allowed.includes(key), key)
  })

  it('asks only for scopes Kom360 publishes, never kom360:gestures', () => {
    assert.deepEqual(app.connection.authentication, ['oauth2'])
    const published = ['kom360:read', 'kom360:gestures', 'kom360:posts']
    for (const scope of app.connection.scopes) assert.ok(published.includes(scope), scope)
    assert.ok(!app.connection.scopes.includes('kom360:gestures'))
    assert.ok(app.connection.scopes.join(' ').length <= 500)
  })

  it('has a read-only MCP fixture whose sample input matches its schema', () => {
    assert.equal(contract.$schema, 'https://nod.n8n.io/docs/schemas/apps/v1/contract.schema.json')
    assert.equal(contract.type, app.connection.type)
    assert.equal(new URL(contract.source).protocol, 'https:')
    assert.equal(contract.tool.name, 'get_status')
    assert.ok(!contract.tool.name.startsWith('replace_'))
    assert.deepEqual(contract.tool.annotations, { readOnlyHint: true })
    assert.equal(contract.tool.inputSchema.type, 'object')
    for (const key of Object.keys(contract.input)) assert.ok(key in contract.tool.inputSchema.properties, key)
    for (const key of contract.tool.inputSchema.required ?? []) assert.ok(key in contract.input, key)
    assert.deepEqual(contract.output.runner.key_rights, app.connection.scopes.map(s => s.replace('kom360:', '')))
  })

  it('carries no secret, no e-mail address, no em dash, no scaffold placeholder', () => {
    const files = readdirSync(join(ROOT, APP), { recursive: true })
      .map(f => `${APP}/${f}`)
      .filter(f => statSync(join(ROOT, f)).isFile())
    for (const f of files) {
      const text = read(f)
      assert.doesNotMatch(text, SECRET_LIKE, f)
      assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[\w.]+/, f)
      assert.doesNotMatch(text, /—/, f)
      assert.doesNotMatch(text, /Replace with|replace[_-]with[_-]/, f)
    }
  })

  it('gives a public HTTPS contact link, or the TODO-MAINTAINER marker that blocks submission (NOTES.md)', () => {
    if (manifest.author.url === 'TODO-MAINTAINER') return
    assert.equal(new URL(manifest.author.url).protocol, 'https:')
  })
})
