import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { loadTemplates, serialize } from '../scripts/build.mjs'
import { SECRET_LIKE, list, operationFor, read, readJson } from './helpers.mjs'

const templates = await loadTemplates()

describe('n8n templates', () => {
  it('four templates, each built and committed (no drift)', () => {
    assert.equal(templates.length, 4)
    assert.deepEqual(list('n8n/templates', '.json'), templates.map(t => `${t.slug}.json`).sort())
    for (const t of templates) assert.equal(read(`n8n/templates/${t.slug}.json`), serialize(t.workflow), `${t.slug}: run npm run build`)
  })

  for (const t of templates) {
    describe(t.slug, () => {
      const wf = readJson(`n8n/templates/${t.slug}.json`)
      const names = new Set(wf.nodes.map(n => n.name))
      const http = wf.nodes.filter(n => n.type === 'n8n-nodes-base.httpRequest')
      const stickies = wf.nodes.filter(n => n.type === 'n8n-nodes-base.stickyNote')

      it('has the n8n workflow shape', () => {
        assert.equal(typeof wf.name, 'string')
        assert.ok(Array.isArray(wf.nodes) && wf.nodes.length > 2)
        assert.equal(typeof wf.connections, 'object')
        assert.equal(names.size, wf.nodes.length, 'node names are unique')
        for (const n of wf.nodes) {
          assert.match(n.type, /^n8n-nodes-base\./, `${n.name}: standard nodes only`)
          assert.equal(typeof n.typeVersion, 'number')
          assert.ok(Array.isArray(n.position) && n.position.length === 2)
          assert.match(n.id, /^[0-9a-f-]{36}$/)
        }
      })

      it('connections only point to existing nodes, and every node but notes is wired', () => {
        const wired = new Set()
        for (const [from, { main }] of Object.entries(wf.connections)) {
          assert.ok(names.has(from), from)
          wired.add(from)
          for (const out of main) for (const c of out) { assert.ok(names.has(c.node), c.node); wired.add(c.node) }
        }
        for (const n of wf.nodes) if (n.type !== 'n8n-nodes-base.stickyNote') assert.ok(wired.has(n.name), `${n.name} is not connected`)
      })

      it('every Kom360 call exists in the OpenAPI of the API and uses the Header Auth credential', () => {
        assert.ok(http.length > 0)
        for (const n of http) {
          const found = operationFor(n.parameters.method, n.parameters.url)
          assert.ok(found, `${n.name}: ${n.parameters.method} ${n.parameters.url} is not in the OpenAPI`)
          assert.equal(n.parameters.authentication, 'genericCredentialType')
          assert.equal(n.parameters.genericAuthType, 'httpHeaderAuth')
          assert.equal(n.credentials, undefined, `${n.name}: no credential id or name in a template`)
          if (found.method !== 'GET') {
            const header = n.parameters.headerParameters?.parameters?.find(h => h.name === 'Idempotency-Key')
            assert.ok(header?.value, `${n.name}: every write carries Idempotency-Key`)
          }
        }
      })

      it('declares exactly the key rights its calls need, and the notes name them', () => {
        const needed = new Set(http.map(n => operationFor(n.parameters.method, n.parameters.url).op['x-kom360-key-right']))
        assert.ok(!needed.has(undefined), 'every call is open to instance keys')
        assert.deepEqual([...needed].sort(), [...t.rights].sort())
        const notes = stickies.map(s => s.parameters.content).join('\n')
        for (const r of t.rights) assert.ok(notes.includes(`\`${r}\``), `notes name the right ${r}`)
        for (const r of ['admin', 'settings', 'safeguards', 'data']) assert.ok(!t.rights.includes(r), `no template needs ${r}`)
      })

      it('follows the n8n sticky note rules, with a French version', () => {
        const main = stickies.filter(s => !s.parameters.color || s.parameters.color === 1)
        assert.equal(main.length, 1, 'one yellow note')
        const text = main[0].parameters.content
        for (const h of ['### How it works', '### Setup', '### Customization']) assert.ok(text.includes(h), h)
        const words = text.split(/\s+/).filter(Boolean).length
        assert.ok(words >= 100 && words <= 300, `main note: ${words} words (100 to 300)`)
        assert.match(text, /Header Auth/)
        const left = Math.min(...wf.nodes.map(n => n.position[0]))
        assert.equal(main[0].position[0], left, 'main note at the left')
        const fr = stickies.filter(s => s.parameters.color === 5)
        assert.equal(fr.length, 1)
        assert.match(fr[0].parameters.content, /### Configuration/)
        for (const s of stickies.filter(s => s.parameters.color === 7)) {
          assert.ok(s.parameters.content.split(/\s+/).filter(Boolean).length < 50, `${s.name}: under 50 words`)
        }
      })

      it('carries no secret and no em dash', () => {
        const raw = read(`n8n/templates/${t.slug}.json`)
        assert.doesNotMatch(raw, SECRET_LIKE)
        assert.ok(!raw.includes('—'))
        assert.doesNotMatch(raw, /automat/i)
        assert.doesNotMatch(raw, /[\w.+-]+@[\w-]+\.[\w.]+/, 'no e-mail address in a template')
        assert.doesNotMatch(raw, /"pinData": \{[^}]/)
      })
    })
  }
})

describe('the secret detector (positive control)', () => {
  it('catches a real-looking key and spares the placeholder', () => {
    assert.match('Bearer k360_AbCdEf123456', SECRET_LIKE)
    assert.doesNotMatch('Bearer k360_...', SECRET_LIKE)
  })
  it('a route absent from the OpenAPI is refused', () => {
    assert.equal(operationFor('POST', 'https://api.kom360.com/v1/organisations/{{ x }}/likes'), null)
    assert.equal(operationFor('DELETE', 'https://api.kom360.com/v1/organisations/{{ x }}/posts'), null)
  })
})
