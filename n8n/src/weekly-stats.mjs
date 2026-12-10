import { ORG_ID, code, cronTrigger, getOrganisation, kom360Request, sticky, workflow } from '../lib.mjs'

export const slug = 'kom360-weekly-stats-to-google-sheet'
export const rights = ['read']

const ORG = 'Kom360: get organisation'

const en = `
## Kom360: weekly statistics to Google Sheets
### How it works
1. Every Monday at 7:00, computes last week (Monday 00:00 to Monday 00:00, UTC).
2. Reads from Kom360 the posts published that week with their latest metrics, and appends one row per post to the **Posts** tab.
3. Reads each social account's followers (current, 7-day and 30-day change) and appends one row per account to the **Accounts** tab.

Kom360 stores the readings you or your AI recorded. An empty cell means nothing was measured: a gap stays a gap.

### Setup
1. In the Kom360 App, **AI instances**: create a key with the \`read\` right only. It is shown once.
2. In n8n, create a **Header Auth** credential named \`Kom360 API key\`: name \`Authorization\`, value \`Bearer \` followed by your key. Select it in every Kom360 node.
3. Connect Google in both Sheets nodes and pick your spreadsheet.
4. **Posts** tab, first row: \`week_start\`, \`week_end\`, \`title\`, \`network\`, \`handle\`, \`format\`, \`published_at\`, \`published_url\`, \`views\`, \`reactions\`, \`comments\`, \`shares\`, \`clicks\`, \`engagement\`, \`measured_at\`.
5. **Accounts** tab, first row: \`week_start\`, \`week_end\`, \`network\`, \`handle\`, \`followers\`, \`followers_at\`, \`change_7d\`, \`change_30d\`.

### Customization
- Change the day and hour in the trigger cron (\`0 7 * * 1\`).
- \`sort\` on **Kom360: post statistics**: views, reactions, comments, shares, clicks or engagement.
`

const fr = `
## Version française
Chaque lundi à 7 h, lit les statistiques de la semaine passée dans Kom360 et les ajoute à un Google Sheet : une ligne par post publié (onglet **Posts**), une ligne par compte social (onglet **Accounts**). La feuille garde l'historique.

### Configuration
1. Dans l'App Kom360, **Instances d'IA** : créez une clé avec le seul droit \`read\` (elle ne s'affiche qu'une fois).
2. Dans n8n, créez une credential **Header Auth** nommée \`Kom360 API key\` : nom \`Authorization\`, valeur \`Bearer \` suivi de votre clé. Choisissez-la dans chaque nœud Kom360.
3. Connectez Google dans les deux nœuds Sheets et choisissez le classeur.
4. Créez les onglets **Posts** et **Accounts** avec les colonnes listées à gauche en première ligne.

Une case vide veut dire « non mesuré » : rien n'est inventé.
`

const weekCode = `
// Last full ISO week, Monday 00:00 to Monday 00:00 (UTC), computed, never typed.
const now = new Date();
const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
const weekday = (now.getUTCDay() + 6) % 7; // Monday = 0
const to = new Date(today - weekday * 86400000);
const from = new Date(to.getTime() - 7 * 86400000);
return [{ json: { from: from.toISOString(), to: to.toISOString(), week_start: from.toISOString().slice(0, 10), week_end: new Date(to.getTime() - 86400000).toISOString().slice(0, 10) } }];
`

const postRowsCode = `
const week = $('Last week').first().json;
const m = (p, k) => (p.metrics && p.metrics[k] !== null && p.metrics[k] !== undefined ? p.metrics[k] : '');
return $input.first().json.posts.map(p => ({ json: {
  week_start: week.week_start,
  week_end: week.week_end,
  title: p.title,
  network: p.account ? p.account.network : '',
  handle: p.account ? p.account.handle : '',
  format: p.format || '',
  published_at: p.published_at,
  published_url: p.published_url || '',
  views: m(p, 'views'),
  reactions: m(p, 'reactions'),
  comments: m(p, 'comments'),
  shares: m(p, 'shares'),
  clicks: m(p, 'clicks'),
  engagement: m(p, 'engagement'),
  measured_at: m(p, 'measured_at'),
} }));
`

const accountsCode = `
// One item per active social account.
return $input.first().json.social_accounts.map(a => ({ json: { id: a.id } }));
`

const accountRowsCode = `
const week = $('Last week').first().json;
const v = x => (x === null || x === undefined ? '' : x);
return $input.all().map(item => {
  const s = item.json;
  return { json: {
    week_start: week.week_start,
    week_end: week.week_end,
    network: s.account.network,
    handle: s.account.handle,
    followers: v(s.followers.current),
    followers_at: v(s.followers.current_at),
    change_7d: v(s.followers.change_7d),
    change_30d: v(s.followers.change_30d),
  } };
});
`

const sheet = { __rl: true, mode: 'list', value: '' }
const appendTo = (name, tab, position) => ({
  parameters: {
    operation: 'append',
    documentId: sheet,
    sheetName: { __rl: true, mode: 'name', value: tab },
    columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] },
    options: {},
  },
  name,
  type: 'n8n-nodes-base.googleSheets',
  typeVersion: 4.5,
  position,
})

export default workflow('Kom360: weekly statistics to Google Sheets', [
  sticky('How it works', [-1180, -400], en, { width: 620, height: 1000 }),
  sticky('Version française', [-1180, 640], fr, { width: 620, height: 620, color: 5 }),
  sticky('Note: posts', [740, -320], `Published posts of the week, with their latest reading.`, { width: 300, height: 160, color: 7 }),
  sticky('Note: accounts', [740, 260], `One call per social account: followers now and their change over 7 and 30 days.`, { width: 300, height: 160, color: 7 }),
  cronTrigger('Every Monday at 7:00', [100, 0], '0 7 * * 1'),
  code('Last week', [320, 0], weekCode),
  getOrganisation([540, 0], ORG),
  kom360Request('Kom360: post statistics', [760, -120], {
    path: `/v1/organisations/${ORG_ID(ORG)}/stats/posts`,
    query: { from: `={{ $('Last week').first().json.from }}`, to: `={{ $('Last week').first().json.to }}`, sort: 'views', limit: '500' },
  }),
  code('Rows for Posts tab', [980, -120], postRowsCode),
  appendTo('Append to Posts tab', 'Posts', [1200, -120]),
  kom360Request('Kom360: social accounts', [760, 120], {
    path: `/v1/organisations/${ORG_ID(ORG)}/social-accounts`,
  }),
  code('One item per account', [980, 120], accountsCode),
  kom360Request('Kom360: account statistics', [1200, 120], {
    path: `/v1/organisations/${ORG_ID(ORG)}/stats/accounts/{{ $json.id }}`,
    query: { from: `={{ $('Last week').first().json.from }}`, to: `={{ $('Last week').first().json.to }}` },
  }),
  code('Rows for Accounts tab', [1420, 120], accountRowsCode),
  appendTo('Append to Accounts tab', 'Accounts', [1640, 120]),
], [
  ['Every Monday at 7:00', 'Last week'],
  ['Last week', 'Kom360: get organisation'],
  ['Kom360: get organisation', 'Kom360: post statistics'],
  ['Kom360: get organisation', 'Kom360: social accounts'],
  ['Kom360: post statistics', 'Rows for Posts tab'],
  ['Rows for Posts tab', 'Append to Posts tab'],
  ['Kom360: social accounts', 'One item per account'],
  ['One item per account', 'Kom360: account statistics'],
  ['Kom360: account statistics', 'Rows for Accounts tab'],
  ['Rows for Accounts tab', 'Append to Accounts tab'],
])
