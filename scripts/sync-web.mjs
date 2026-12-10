/**
 * Copies the files the website serves for download into kom360-web/public.
 * This repository is the single source; the website holds copies.
 *
 *   npm run sync:web                       (../kom360-web)
 *   npm run sync:web -- ../kom360-web-xyz  (a worktree)
 */
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const web = resolve(ROOT, process.argv[2] ?? '../kom360-web')

const copies = [
  ...readdirSync(join(ROOT, 'n8n/templates')).filter(f => f.endsWith('.json')).map(f => [`n8n/templates/${f}`, `public/integrations/n8n/${f}`]),
  ...readdirSync(join(ROOT, 'make/blueprints')).filter(f => f.endsWith('.json')).map(f => [`make/blueprints/${f}`, `public/integrations/make/${f}`]),
]
for (const [from, to] of copies) {
  mkdirSync(join(web, to, '..'), { recursive: true })
  copyFileSync(join(ROOT, from), join(web, to))
  console.log(`${from} -> ${to}`)
}
