import { PieceAuth } from '@activepieces/pieces-framework';
import { AuthenticationType, HttpMethod, httpClient } from '@activepieces/pieces-common';

export const KOM360_API = 'https://api.kom360.com';

export const kom360Auth = PieceAuth.SecretText({
  displayName: 'API key',
  description:
    'A Kom360 AI instance key (k360_...). Create it in the Kom360 App, AI instances, with the rights you need: `read` to list posts and statistics, `posts` to propose a post. Never give `settings`, `safeguards` or `data` to an integration.',
  required: true,
  validate: async ({ auth }) => {
    try {
      await httpClient.sendRequest({
        method: HttpMethod.GET,
        url: `${KOM360_API}/v1/organisations`,
        authentication: { type: AuthenticationType.BEARER_TOKEN, token: auth },
      });
      return { valid: true };
    } catch {
      return { valid: false, error: 'Kom360 refused this key. Check it in the Kom360 App, AI instances.' };
    }
  },
});

export type Kom360Key = string;

/** Calls the Kom360 public API with an instance key. */
export async function kom360Request<T>(
  key: Kom360Key,
  method: HttpMethod,
  path: string,
  options: { query?: Record<string, string>; body?: unknown; idempotencyKey?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  // Every write carries an Idempotency-Key: a retried step never writes twice.
  if (method !== HttpMethod.GET) {
    if (!options.idempotencyKey) throw new Error('Kom360: a write needs an Idempotency-Key.');
    headers['Idempotency-Key'] = options.idempotencyKey;
  }
  const res = await httpClient.sendRequest<T>({
    method,
    url: `${KOM360_API}${path}`,
    headers,
    queryParams: options.query,
    body: options.body,
    authentication: { type: AuthenticationType.BEARER_TOKEN, token: key },
  });
  return res.body;
}

/** A key opens exactly one organisation: read its id. */
export async function organisationId(key: Kom360Key): Promise<string> {
  const res = await kom360Request<{ organisations: { id: string }[] }>(key, HttpMethod.GET, '/v1/organisations');
  const org = res.organisations[0];
  if (!org) throw new Error('This Kom360 key opens no organisation.');
  return org.id;
}

/** Short stable hash (FNV-1a), for idempotency keys built from a run and its content. */
export function stableHash(text: string): string {
  let h = 2166136261;
  for (const c of text) {
    h ^= c.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
