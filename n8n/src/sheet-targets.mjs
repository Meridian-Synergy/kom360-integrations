import { ORG_ID, code, getOrganisation, kom360Request, sticky, workflow } from '../lib.mjs'

export const slug = 'google-sheet-to-kom360-targets'
export const rights = ['read', 'gestures']

const ORG = 'Kom360: get organisation'

const en = `
## Google Sheet to Kom360: targets
### How it works
1. Reads the rows of a **Targets** tab in Google Sheets.
2. Finds the Kom360 organisation of your key.
3. Adds each new row to your Kom360 target list (CRM), signed by your key.
4. Writes the Kom360 id (\`ig-001\`) or the error back into the row, so the next run skips it.

Linking a target to one of your social accounts stays a human decision, in the Kom360 App. This workflow makes no gesture on any network.

### Setup
1. In the Kom360 App, **AI instances**: create a key with the \`read\` and \`gestures\` rights. It is shown once.
2. In n8n, create a **Header Auth** credential named \`Kom360 API key\`: name \`Authorization\`, value \`Bearer \` followed by your key. Select it in every Kom360 node.
3. Connect Google in both Sheets nodes and pick your spreadsheet and tab.
4. First row of the tab: \`network\`, \`handle\`, \`url\`, \`family\`, \`category\`, \`audience\`, \`country\`, \`language\`, \`kom360_id\`, \`kom360_status\`.

### Customization
- \`network\`: instagram, linkedin, tiktok, youtube, x, facebook_page, facebook_group, reddit, threads, bluesky, pinterest, google_business_profile, mastodon, telegram, discord or slack.
- Replace **Run manually** with a Schedule Trigger to import every morning.
`

const fr = `
## Version française
Lit l'onglet **Targets** (ou **Cibles**) d'un Google Sheet et ajoute chaque nouvelle ligne à vos cibles Kom360, signée par votre clé. L'identifiant Kom360 est réécrit dans la ligne : elle ne repart pas au passage suivant.

### Configuration
1. Dans l'App Kom360, **Instances d'IA** : créez une clé avec les droits \`read\` et \`gestures\` (elle ne s'affiche qu'une fois).
2. Dans n8n, créez une credential **Header Auth** nommée \`Kom360 API key\` : nom \`Authorization\`, valeur \`Bearer \` suivi de votre clé. Choisissez-la dans chaque nœud Kom360.
3. Connectez Google dans les deux nœuds Sheets, choisissez le classeur et l'onglet.
4. Première ligne : les colonnes listées à gauche, noms en anglais tels quels.

Le lien entre une cible et un de vos comptes reste une décision humaine, dans l'App.
`

const buildCode = `
// One Kom360 target per new row. Rows with a kom360_id were already sent.
const text = v => (v === undefined || v === null ? '' : String(v).trim());
const out = [];
for (const item of $('Read Targets tab').all()) {
  const row = item.json;
  if (text(row.kom360_id)) continue;
  const network = text(row.network).toLowerCase();
  const handle = text(row.handle).replace(/^@/, '');
  if (!handle) continue;
  const body = { network, handle };
  if (text(row.url)) body.url = text(row.url);
  if (text(row.family)) body.family = text(row.family);
  if (text(row.category)) body.category = text(row.category);
  if (text(row.audience) && /^\\d+$/.test(text(row.audience))) body.audience = Number(text(row.audience));
  if (/^[A-Za-z]{2}$/.test(text(row.country))) body.country = text(row.country).toUpperCase();
  if (/^[A-Za-z]{2}$/.test(text(row.language))) body.language = text(row.language).toLowerCase();
  out.push({ json: {
    row_number: row.row_number,
    body,
    // Same row, same key: a re-run within 24 h replays the first answer.
    idempotency_key: 'sheet-target-' + network + '-' + handle.toLowerCase(),
  } });
}
return out;
`

const resultCode = `
// Write the outcome back to the sheet, row by row.
const sent = $('Build target rows').all();
return $input.all().map((item, i) => {
  const row = sent[i].json;
  const res = item.json;
  let kom360_id = '';
  let kom360_status = '';
  if (res.statusCode === 201) { kom360_id = res.body.readable_id; kom360_status = 'added'; }
  else if (res.statusCode === 409) { kom360_status = 'already in Kom360'; }
  else { kom360_status = 'error ' + res.statusCode + ': ' + (res.body && res.body.error ? res.body.error.message : ''); }
  return { json: { row_number: row.row_number, kom360_id, kom360_status } };
});
`

const sheet = { __rl: true, mode: 'list', value: '' }
const tab = { __rl: true, mode: 'name', value: 'Targets' }

export default workflow('Google Sheet to Kom360: targets', [
  sticky('How it works', [-1180, -400], en, { width: 620, height: 1000 }),
  sticky('Version française', [-1180, 640], fr, { width: 620, height: 620, color: 5 }),
  sticky('Note: read', [300, -200], `Your sheet: one row per target. Rows with a \`kom360_id\` are skipped.`, { width: 300, height: 160, color: 7 }),
  sticky('Note: write', [960, -200], `One call per new row. A 409 means the target is already in Kom360: the row says so, nothing breaks.`, { width: 300, height: 160, color: 7 }),
  { parameters: {}, name: 'Run manually', type: 'n8n-nodes-base.manualTrigger', typeVersion: 1, position: [100, 0] },
  {
    parameters: { documentId: sheet, sheetName: tab, options: {} },
    name: 'Read Targets tab',
    type: 'n8n-nodes-base.googleSheets',
    typeVersion: 4.5,
    position: [320, 0],
  },
  getOrganisation([540, 0], ORG),
  code('Build target rows', [760, 0], buildCode),
  kom360Request('Kom360: add target', [980, 0], {
    method: 'POST',
    path: `/v1/organisations/${ORG_ID(ORG)}/targets`,
    idempotencyKey: '={{ $json.idempotency_key }}',
    body: '={{ JSON.stringify($json.body) }}',
    keepErrors: true,
  }),
  code('Prepare sheet update', [1200, 0], resultCode),
  {
    parameters: {
      operation: 'update',
      documentId: sheet,
      sheetName: tab,
      columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: ['row_number'], schema: [] },
      options: {},
    },
    name: 'Write Kom360 id back',
    type: 'n8n-nodes-base.googleSheets',
    typeVersion: 4.5,
    position: [1420, 0],
  },
], [
  ['Run manually', 'Read Targets tab'],
  ['Read Targets tab', 'Kom360: get organisation'],
  ['Kom360: get organisation', 'Build target rows'],
  ['Build target rows', 'Kom360: add target'],
  ['Kom360: add target', 'Prepare sheet update'],
  ['Prepare sheet update', 'Write Kom360 id back'],
])
