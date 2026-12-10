/**
 * Builds the importable n8n templates (n8n/templates/*.json) from their sources
 * (n8n/src/*.mjs). The JSON files are committed: they are what people import,
 * and what the website serves (scripts/sync-web.mjs copies them).
 */
import { readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

export async function loadTemplates() {
  const dir = join(ROOT, 'n8n/src')
  const out = []
  for (const file of readdirSync(dir).filter(f => f.endsWith('.mjs')).sort()) {
    const mod = await import(join(dir, file))
    out.push({ source: file, slug: mod.slug, rights: mod.rights, workflow: mod.default })
  }
  return out
}

export const serialize = wf => JSON.stringify(wf, null, 2) + '\n'

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const t of await loadTemplates()) {
    const target = join(ROOT, 'n8n/templates', `${t.slug}.json`)
    writeFileSync(target, serialize(t.workflow))
    console.log(`n8n/templates/${t.slug}.json`)
  }
}
