/**
 * Small builders for n8n workflow JSON.
 *
 * Only standard nodes (n8n-nodes-base), so every template imports on n8n Cloud
 * without community nodes. Kom360 calls go through the "HTTP Request" node with
 * a generic "Header Auth" credential: `Authorization: Bearer k360_...`.
 */
import { createHash } from 'node:crypto'

export const API = 'https://api.kom360.com'

/** Stable uuid-shaped id, derived from the workflow and node names (reproducible builds). */
export function stableId(...parts) {
  const h = createHash('sha256').update(parts.join('/')).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

/** HTTP Request node calling the Kom360 API with the Header Auth credential. */
export function kom360Request(name, position, { method = 'GET', path, query, body, idempotencyKey, executeOnce, keepErrors } = {}) {
  const parameters = {
    method,
    url: `=${API}${path}`,
    authentication: 'genericCredentialType',
    genericAuthType: 'httpHeaderAuth',
  }
  if (query) {
    parameters.sendQuery = true
    parameters.queryParameters = { parameters: Object.entries(query).map(([name, value]) => ({ name, value })) }
  }
  if (idempotencyKey) {
    parameters.sendHeaders = true
    parameters.headerParameters = { parameters: [{ name: 'Idempotency-Key', value: idempotencyKey }] }
  }
  if (body) {
    parameters.sendBody = true
    parameters.specifyBody = 'json'
    parameters.jsonBody = body
  }
  parameters.options = keepErrors
    // Keep 4xx answers as data (e.g. 409 "already in Kom360") instead of stopping the run.
    ? { response: { response: { fullResponse: true, neverError: true } } }
    : {}
  const node = {
    parameters,
    name,
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.2,
    position,
    // No credential id or name in a template (n8n Creator Portal rules): people
    // pick their own "Kom360 API key" Header Auth credential after import.
  }
  if (executeOnce) node.executeOnce = true
  return node
}

/** The organisation of the key: a key opens exactly one organisation. */
export function getOrganisation(position, name = 'Kom360: get organisation') {
  return kom360Request(name, position, { path: '/v1/organisations', executeOnce: true })
}

/** Expression reading the organisation id from the node above. */
export const ORG_ID = name => `{{ $('${name}').first().json.organisations[0].id }}`

export function code(name, position, jsCode) {
  return {
    parameters: { jsCode: jsCode.trim() + '\n' },
    name,
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position,
  }
}

/**
 * Sticky note. n8n template rules: one yellow note (color 1, the default) at
 * the top left with "How it works", "Setup" and "Customization"; white section
 * notes (color 7) under 50 words. Our French version is a second note (color 5).
 */
export function sticky(name, position, content, { width = 520, height = 640, color } = {}) {
  const parameters = { content: content.trim() + '\n', height, width }
  if (color) parameters.color = color
  return { parameters, name, type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position }
}

export function cronTrigger(name, position, expression) {
  return {
    parameters: { rule: { interval: [{ field: 'cronExpression', expression }] } },
    name,
    type: 'n8n-nodes-base.scheduleTrigger',
    typeVersion: 1.2,
    position,
  }
}

/** Connections from a simple list of edges `[from, to]` (main output 0 to main input 0). */
export function connect(edges) {
  const out = {}
  for (const [from, to] of edges) {
    out[from] ??= { main: [[]] }
    out[from].main[0].push({ node: to, type: 'main', index: 0 })
  }
  return out
}

/** A full workflow, with reproducible ids. */
export function workflow(name, nodes, edges, { tags = [] } = {}) {
  return {
    name,
    nodes: nodes.map(n => ({ id: stableId(name, n.name), ...n })),
    connections: connect(edges),
    pinData: {},
    settings: { executionOrder: 'v1' },
    meta: { templateCredsSetupCompleted: false },
    tags,
  }
}
