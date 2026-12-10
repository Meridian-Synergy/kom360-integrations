import { ORG_ID, code, getOrganisation, kom360Request, sticky, workflow } from '../lib.mjs'

export const slug = 'rss-feed-to-kom360-post-proposal'
export const rights = ['read', 'posts']

const ORG = 'Kom360: get organisation'

const en = `
## Kom360: propose a post from an RSS feed
### How it works
1. Watches your RSS feed (blog, news page, tender watch).
2. For each new article, builds a **post proposal**: one variant per chosen social account, with the title and link as a starting text.
3. Sends it to Kom360. The post arrives **to review**: a person approves it, asks for changes or rejects it in the App.

The proposal has no planned time, so it can never leave without approval. This workflow publishes nothing.

### Setup
1. In the Kom360 App, **AI instances**: create a key with the \`read\` and \`posts\` rights. It is shown once.
2. In n8n, create a **Header Auth** credential named \`Kom360 API key\`: name \`Authorization\`, value \`Bearer \` followed by your key. Select it in every Kom360 node.
3. **RSS Feed Trigger**: your feed URL.
4. **Settings**: \`account_handles\`, your Kom360 social account handles separated by commas (without @).
5. Activate the workflow.

### Customization
- Change \`format\` or the text built in **Build post proposals**.
- The same article always gets the same slug: proposing it twice is refused by Kom360 (409), never duplicated.
`

const fr = `
## Version française
Chaque nouvel article de votre flux RSS devient une **proposition de post** dans Kom360, avec une variante par compte choisi. Le post arrive **à relire** : une personne le valide, demande une correction ou le refuse dans l'App. Sans heure prévue, il ne peut jamais partir sans validation.

### Configuration
1. Dans l'App Kom360, **Instances d'IA** : créez une clé avec les droits \`read\` et \`posts\` (elle ne s'affiche qu'une fois).
2. Dans n8n, créez une credential **Header Auth** nommée \`Kom360 API key\` : nom \`Authorization\`, valeur \`Bearer \` suivi de votre clé. Choisissez-la dans chaque nœud Kom360.
3. **RSS Feed Trigger** : l'adresse de votre flux.
4. **Settings** : \`account_handles\`, vos comptes Kom360 séparés par des virgules (sans @).
5. Activez le workflow.
`

const buildCode = `
// One post proposal per new feed item, one variant per chosen account.
const settings = $('Settings').first().json;
const wanted = String(settings.account_handles || '').split(',').map(h => h.trim().replace(/^@/, '').toLowerCase()).filter(Boolean);
const accounts = $('Kom360: social accounts').first().json.social_accounts
  .filter(a => a.state !== 'archived' && wanted.includes(String(a.handle).replace(/^@/, '').toLowerCase()));
if (accounts.length === 0) {
  throw new Error('No Kom360 social account matches account_handles in Settings: ' + wanted.join(', '));
}
// Short stable hash of the link: same article, same slug and same idempotency key.
const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const out = [];
for (const item of $('RSS Feed Trigger').all()) {
  const a = item.json;
  const link = a.link || a.guid;
  if (!link) continue;
  const title = String(a.title || link).trim().slice(0, 200);
  const id = hash(link);
  out.push({ json: {
    idempotency_key: 'rss-post-' + id,
    body: {
      title,
      slug: 'rss-' + id,
      type: 'share',
      source_url: link,
      variants: accounts.map(acc => ({
        social_account_id: acc.id,
        format: 'text',
        text: title + '\\n\\n' + link,
        note: 'Proposed from the RSS feed. Edit before approving.',
      })),
    },
  } });
}
return out;
`

export default workflow('Kom360: propose a post from an RSS feed', [
  sticky('How it works', [-1180, -400], en, { width: 620, height: 1000 }),
  sticky('Version française', [-1180, 640], fr, { width: 620, height: 620, color: 5 }),
  sticky('Note: settings', [300, -200], `Edit \`account_handles\` here: the Kom360 accounts that get a variant.`, { width: 300, height: 160, color: 7 }),
  {
    parameters: { pollTimes: { item: [{ mode: 'everyHour' }] }, feedUrl: 'https://example.org/feed.xml' },
    name: 'RSS Feed Trigger',
    type: 'n8n-nodes-base.rssFeedReadTrigger',
    typeVersion: 1,
    position: [100, 0],
  },
  {
    parameters: {
      assignments: { assignments: [{ id: 'a1f3c0de-0000-4000-a000-000000000001', name: 'account_handles', value: 'atelier.exemple', type: 'string' }] },
      options: {},
    },
    name: 'Settings',
    type: 'n8n-nodes-base.set',
    typeVersion: 3.4,
    position: [320, 0],
    executeOnce: true,
  },
  getOrganisation([540, 0], ORG),
  kom360Request('Kom360: social accounts', [760, 0], {
    path: `/v1/organisations/${ORG_ID(ORG)}/social-accounts`,
    executeOnce: true,
  }),
  code('Build post proposals', [980, 0], buildCode),
  kom360Request('Kom360: propose the post', [1200, 0], {
    method: 'POST',
    path: `/v1/organisations/${ORG_ID(ORG)}/posts`,
    idempotencyKey: '={{ $json.idempotency_key }}',
    body: '={{ JSON.stringify($json.body) }}',
    // 409 post.duplicate_slug: this article was already proposed. Not an error.
    keepErrors: true,
  }),
], [
  ['RSS Feed Trigger', 'Settings'],
  ['Settings', 'Kom360: get organisation'],
  ['Kom360: get organisation', 'Kom360: social accounts'],
  ['Kom360: social accounts', 'Build post proposals'],
  ['Build post proposals', 'Kom360: propose the post'],
])
