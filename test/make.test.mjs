import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, it } from 'node:test'
import { API, ROOT, SECRET_LIKE, operationFor, read, readJson } from './helpers.mjs'

const BLUEPRINT = 'make/blueprints/kom360-approval-alert.blueprint.json'

function files(dir) {
  const out = []
  for (const name of readdirSync(join(ROOT, dir))) {
    const full = join(ROOT, dir, name)
    if (statSync(full).isDirectory()) out.push(...files(relative(ROOT, full)))
    else out.push(relative(ROOT, full))
  }
  return out.sort()
}

describe('Make blueprint', () => {
  const bp = readJson(BLUEPRINT)

  it('has the blueprint shape (name, flow, metadata)', () => {
    assert.equal(typeof bp.name, 'string')
    assert.ok(Array.isArray(bp.flow) && bp.flow.length >= 3)
    assert.equal(typeof bp.metadata.scenario, 'object')
    for (const m of bp.flow) {
      assert.equal(typeof m.id, 'number')
      assert.match(m.module, /^[a-z]+:[A-Za-z]+$/)
      assert.equal(typeof m.version, 'number')
    }
  })

  it('every Kom360 call is in the OpenAPI, open to a read key, through an API key connection', () => {
    const http = bp.flow.filter(m => m.module === 'http:MakeRequest')
    assert.equal(http.length, 2)
    for (const m of http) {
      const found = operationFor(m.mapper.method, m.mapper.url)
      assert.ok(found, m.mapper.url)
      assert.equal(found.op['x-kom360-key-right'], 'read')
      assert.equal(m.parameters.authenticationType, 'apiKeyConnection')
      assert.equal(m.parameters.apiKeyAccount, null, 'no connection id of ours')
      assert.deepEqual(m.mapper.headers, [], 'the key never sits in the headers')
    }
  })

  it('carries no secret, no e-mail address, no em dash', () => {
    const raw = read(BLUEPRINT)
    assert.doesNotMatch(raw, SECRET_LIKE)
    assert.doesNotMatch(raw, /[\w.+-]+@[\w-]+\.[\w.]+/)
    assert.ok(!raw.includes('—'))
  })
})

describe('Make custom app', () => {
  const all = files('make/custom-app')
  const comms = all.filter(f => f.endsWith('communication.iml.json'))

  it('every file is valid JSON', () => {
    for (const f of all.filter(f => f.endsWith('.json'))) assert.doesNotThrow(() => readJson(f), f)
  })

  it('the base sends the key as Bearer and hides it from logs', () => {
    const base = readJson('make/custom-app/base.iml.json')
    assert.equal(base.baseUrl, API)
    assert.equal(base.headers.Authorization, 'Bearer {{connection.apiKey}}')
    assert.ok(base.log.sanitize.includes('request.headers.authorization'))
  })

  it('has the universal module Make requires', () => {
    assert.equal(readJson('make/custom-app/modules/makeApiCall/module.json').type, 'universal')
  })

  it('every module and RPC call is in the OpenAPI; every write carries Idempotency-Key', () => {
    let checked = 0
    for (const f of comms) {
      const c = readJson(f)
      if (c.url === '{{parameters.url}}') continue
      const url = c.url.startsWith('http') ? c.url : API + c.url
      const found = operationFor(c.method, url)
      assert.ok(found, `${f}: ${c.method} ${c.url}`)
      assert.ok(['read', 'posts'].includes(found.op['x-kom360-key-right']), f)
      if (found.method !== 'GET') assert.ok(c.headers?.['Idempotency-Key'], `${f}: Idempotency-Key`)
      checked++
    }
    assert.ok(checked >= 5)
  })

  it('carries no secret', () => {
    for (const f of all) assert.doesNotMatch(read(f), SECRET_LIKE, f)
  })
})
