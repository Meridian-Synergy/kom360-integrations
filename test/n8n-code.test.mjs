import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { loadTemplates } from '../scripts/build.mjs'

/**
 * The JavaScript of every Code node compiles, and the key ones are run here
 * against fictitious data shaped like the real API answers (OpenAPI schemas).
 */
const templates = await loadTemplates()
const codeOf = (slug, name) => templates.find(t => t.slug === slug).workflow.nodes.find(n => n.name === name).parameters.jsCode
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor

/** Runs a Code node with a fake `$`, `$input` and static data. */
function run(js, { nodes = {}, input = [], staticData = {} } = {}) {
  const $ = name => {
    const items = nodes[name]
    if (!items) throw new Error(`unknown node ${name}`)
    return { all: () => items.map(json => ({ json })), first: () => ({ json: items[0] }) }
  }
  const $input = { all: () => input.map(json => ({ json })), first: () => ({ json: input[0] }) }
  return new AsyncFunction('$', '$input', '$getWorkflowStaticData', js)($, $input, () => staticData)
}

describe('n8n Code nodes', () => {
  it('every Code node compiles', () => {
    for (const t of templates) {
      for (const n of t.workflow.nodes.filter(n => n.type === 'n8n-nodes-base.code')) {
        assert.doesNotThrow(() => new AsyncFunction('$', '$input', '$getWorkflowStaticData', n.parameters.jsCode), `${t.slug} / ${n.name}`)
      }
    }
  })

  it('approval alert: announces each awaiting variant version once', async () => {
    const js = codeOf('kom360-post-approval-alert', 'Keep posts not yet announced')
    const account = { id: 'a', network: 'linkedin', handle: 'atelier.exemple', label: null }
    const posts = [{ id: 'p1', title: 'Atelier Exemple <ouvre>', variants: [
      { id: 'v1', version: 1, awaiting_approval: true, will_publish_without_approval: true, scheduled_at: '2026-12-14T09:00:00+00:00', account },
      { id: 'v2', version: 3, awaiting_approval: false, scheduled_at: null, account },
    ] }]
    const staticData = {}
    const first = await run(js, { input: [{ posts }], staticData })
    assert.equal(first.length, 1)
    assert.equal(first[0].json.count, 1)
    assert.match(first[0].json.slack_text, /https:\/\/app\.kom360\.com\/posts\/p1/)
    assert.match(first[0].json.html, /&lt;ouvre&gt;/)
    assert.match(first[0].json.slack_text, /without approval/)
    const second = await run(js, { input: [{ posts }], staticData })
    assert.deepEqual(second, [])
    posts[0].variants[0].version = 2
    assert.equal((await run(js, { input: [{ posts }], staticData })).length, 1, 'a new version is announced again')
  })

  it('weekly stats: last full week, Monday to Monday', async () => {
    const out = await run(codeOf('kom360-weekly-stats-to-google-sheet', 'Last week'))
    const { from, to, week_start, week_end } = out[0].json
    assert.equal(new Date(from).getUTCDay(), 1)
    assert.equal(new Date(to).getUTCDay(), 1)
    assert.equal(Date.parse(to) - Date.parse(from), 7 * 86400000)
    assert.ok(Date.parse(to) <= Date.now() && Date.now() - Date.parse(to) < 7 * 86400000)
    assert.equal(week_start, from.slice(0, 10))
    assert.equal(new Date(week_end).getUTCDay(), 0)
  })

  it('weekly stats: an unmeasured post leaves empty cells, never zeros', async () => {
    const js = codeOf('kom360-weekly-stats-to-google-sheet', 'Rows for Posts tab')
    const rows = await run(js, {
      nodes: { 'Last week': [{ week_start: '2026-11-30', week_end: '2026-12-06' }] },
      input: [{ posts: [{ title: 'T', account: { network: 'x', handle: 'atelier.exemple' }, format: null, published_at: '2026-12-01T10:00:00Z', published_url: null, metrics: null }] }],
    })
    assert.equal(rows[0].json.views, '')
    assert.equal(rows[0].json.network, 'x')
  })

  it('RSS: one proposal per item, no planned time, stable slug', async () => {
    const js = codeOf('rss-feed-to-kom360-post-proposal', 'Build post proposals')
    const nodes = {
      'Settings': [{ account_handles: '@Atelier.Exemple, autre' }],
      'Kom360: social accounts': [{ social_accounts: [
        { id: '11111111-1111-4111-8111-111111111111', handle: 'atelier.exemple', state: 'active' },
        { id: '22222222-2222-4222-8222-222222222222', handle: 'ailleurs', state: 'active' },
      ] }],
      'RSS Feed Trigger': [{ title: 'Nouvel article', link: 'https://example.org/blog/1' }],
    }
    const a = await run(js, { nodes })
    const b = await run(js, { nodes })
    assert.equal(a.length, 1)
    const body = a[0].json.body
    assert.equal(body.variants.length, 1)
    assert.equal(body.variants[0].social_account_id, '11111111-1111-4111-8111-111111111111')
    assert.equal('scheduled_at' in body.variants[0], false, 'never a planned time: it cannot leave without approval')
    assert.match(body.slug, /^[a-z0-9][a-z0-9-]{0,79}$/)
    assert.equal(a[0].json.idempotency_key, b[0].json.idempotency_key)
  })

  it('RSS: no matching account is a clear error', async () => {
    const js = codeOf('rss-feed-to-kom360-post-proposal', 'Build post proposals')
    await assert.rejects(run(js, { nodes: { 'Settings': [{ account_handles: 'inconnu' }], 'Kom360: social accounts': [{ social_accounts: [] }], 'RSS Feed Trigger': [] } }), /account_handles/)
  })

  it('Sheet: skips rows already sent, builds a valid body', async () => {
    const js = codeOf('google-sheet-to-kom360-targets', 'Build target rows')
    const out = await run(js, { nodes: { 'Read Targets tab': [
      { row_number: 2, network: 'Instagram', handle: '@cible.exemple', audience: '800', country: 'fr', language: 'FR', kom360_id: '' },
      { row_number: 3, network: 'linkedin', handle: 'deja', kom360_id: 'li-001' },
      { row_number: 4, network: 'x', handle: '' },
    ] } })
    assert.equal(out.length, 1)
    assert.deepEqual(out[0].json.body, { network: 'instagram', handle: 'cible.exemple', audience: 800, country: 'FR', language: 'fr' })
    assert.equal(out[0].json.row_number, 2)
  })
})
