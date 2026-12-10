import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { API, ROOT, SECRET_LIKE, operationFor, read, readJson } from './helpers.mjs'

/**
 * The piece's calls, read from its TypeScript sources: each one exists in the
 * OpenAPI. The type check itself: `cd activepieces/typecheck && npm i && npm run typecheck`.
 */
const SRC = 'activepieces/kom360/src'
const sources = readdirSync(join(ROOT, SRC), { recursive: true }).filter(f => String(f).endsWith('.ts')).map(f => `${SRC}/${f}`)

describe('Activepieces piece', () => {
  it('has the community piece layout', () => {
    const pkg = readJson('activepieces/kom360/package.json')
    assert.equal(pkg.name, '@activepieces/piece-kom360')
    assert.equal(pkg.main, './dist/src/index.js')
    for (const f of ['tsconfig.json', 'tsconfig.lib.json', 'src/index.ts']) assert.ok(read(`activepieces/kom360/${f}`))
  })

  it('every call is in the OpenAPI, and the actions need read or posts only', () => {
    const calls = []
    for (const f of sources) {
      for (const m of read(f).matchAll(/kom360Request(?:<[^>]*>)?\(\s*\w+,\s*HttpMethod\.(\w+),\s*([`'])([^`']+)\2/g)) calls.push({ f, method: m[1], path: m[3] })
    }
    assert.ok(calls.length >= 5, `found ${calls.length} calls`)
    for (const c of calls) {
      const found = operationFor(c.method, API + c.path)
      assert.ok(found, `${c.f}: ${c.method} ${c.path}`)
      assert.ok(['read', 'posts'].includes(found.op['x-kom360-key-right']), c.path)
    }
  })

  it('three actions plus the custom API call', () => {
    const index = read(`${SRC}/index.ts`)
    for (const a of ['proposePost', 'listPostsAwaitingApproval', 'getPostStatistics', 'createCustomApiCallAction']) assert.ok(index.includes(a), a)
  })

  it('a proposed post never carries a planned time', () => {
    assert.ok(!read(`${SRC}/lib/actions/propose-post.ts`).includes('scheduled_at'))
  })

  it('carries no secret, no em dash', () => {
    for (const f of sources) {
      assert.doesNotMatch(read(f), SECRET_LIKE, f)
      assert.ok(!read(f).includes('—'), f)
    }
  })
})
