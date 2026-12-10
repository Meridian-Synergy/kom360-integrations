/** Refreshes the OpenAPI snapshot the tests check routes against. */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const res = await fetch('https://api.kom360.com/openapi.json')
if (!res.ok) throw new Error(`openapi.json: HTTP ${res.status}`)
const spec = await res.json()
writeFileSync(fileURLToPath(new URL('../openapi/kom360-openapi.json', import.meta.url)), JSON.stringify(spec, null, 2) + '\n')
console.log(`openapi/kom360-openapi.json: Kom360 API ${spec.info.version}`)
