import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const API = 'https://api.kom360.com'
export const read = path => readFileSync(join(ROOT, path), 'utf8')
export const readJson = path => JSON.parse(read(path))
export const list = (dir, ext) => readdirSync(join(ROOT, dir)).filter(f => f.endsWith(ext)).sort()

export const spec = readJson('openapi/kom360-openapi.json')

/**
 * The OpenAPI operation a call reaches, or null. `url` may hold template
 * expressions (`{{ ... }}` in n8n and Make, `${...}` in TypeScript): each one
 * stands for one path segment.
 */
export function operationFor(method, url) {
  let path = url.replace(/^=/, '')
  if (!path.startsWith(API)) return null
  path = path.slice(API.length).split('?')[0]
    .replace(/\{\{[\s\S]*?\}\}/g, 'X')
    .replace(/\$\{[^}]*\}/g, 'X')
  for (const [template, ops] of Object.entries(spec.paths)) {
    const re = new RegExp('^' + template.replace(/\{[^}]+\}/g, '[^/]+') + '$')
    if (re.test(path) && ops[method.toLowerCase()]) return { path: template, method: method.toUpperCase(), op: ops[method.toLowerCase()] }
  }
  return null
}

/** A real key looks like `k360_` followed by many characters; the placeholder `k360_...` does not. */
export const SECRET_LIKE = /k360_[A-Za-z0-9]{8,}|Bearer\s+(?!k360_\.\.\.)[A-Za-z0-9._-]{16,}/
