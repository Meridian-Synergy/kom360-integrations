import { ORG_ID, code, cronTrigger, getOrganisation, kom360Request, sticky, workflow } from '../lib.mjs'

export const slug = 'kom360-post-approval-alert'
export const rights = ['read']

const ORG = 'Kom360: get organisation'

const en = `
## Kom360: alert when a post awaits approval
### How it works
1. Twice a working day, asks Kom360 which posts wait for a human decision (\`proposed\` or \`revised\`).
2. Keeps only the versions not announced yet (stored in the workflow's static data).
3. Posts one list to Slack and sends one e-mail, each with the link to the post in the Kom360 App.

Kom360 already sends a daily e-mail digest. If a social account allows it (setting \`publish_without_approval\`), a post nobody arbitrates can leave at its planned time after that digest. This workflow brings the news where your team works.

### Setup
1. In the Kom360 App, **AI instances**: create a key with the \`read\` right only. It is shown once.
2. In n8n, create a **Header Auth** credential named \`Kom360 API key\`: name \`Authorization\`, value \`Bearer \` followed by your key. Select it in every Kom360 node.
3. Slack node: connect Slack and choose the channel. E-mail node: your SMTP credential, sender and recipient. Keep one or both.
4. Activate the workflow.

### Customization
- Hours: the cron of the trigger (\`0 9,14 * * 1-5\`).
- \`LANGUAGE\` (\`en\` or \`fr\`) at the top of **Keep posts not yet announced**.
`

const fr = `
## Version française
Deux fois par jour ouvré, demande à Kom360 quels posts attendent une décision humaine et envoie la liste sur Slack et par e-mail, avec le lien vers chaque post. Chaque version n'est annoncée qu'une fois.

### Configuration
1. Dans l'App Kom360, **Instances d'IA** : créez une clé avec le seul droit \`read\` (elle ne s'affiche qu'une fois).
2. Dans n8n, créez une credential **Header Auth** nommée \`Kom360 API key\` : nom \`Authorization\`, valeur \`Bearer \` suivi de votre clé. Choisissez-la dans chaque nœud Kom360.
3. Slack : le canal. E-mail : votre credential SMTP, l'expéditeur et le destinataire.
4. Mettez \`LANGUAGE = 'fr'\` en tête du nœud **Keep posts not yet announced**, puis activez le workflow.

Kom360 envoie déjà un récapitulatif quotidien par e-mail ; ce workflow porte la nouvelle là où travaille votre équipe.
`

const filterCode = `
// Posts waiting for a human decision, announced once per variant version.
const LANGUAGE = 'en'; // 'en' or 'fr'
const APP = 'https://app.kom360.com/posts/';
const seen = $getWorkflowStaticData('global');
seen.announced = seen.announced || {};

const waiting = [];
for (const post of $input.first().json.posts) {
  for (const v of post.variants) {
    if (!v.awaiting_approval) continue;
    const key = v.id + ':' + v.version;
    if (seen.announced[key]) continue;
    seen.announced[key] = new Date().toISOString();
    waiting.push({ post, v });
  }
}
// Forget announcements older than 60 days.
const limit = Date.now() - 60 * 86400000;
for (const [k, at] of Object.entries(seen.announced)) if (Date.parse(at) < limit) delete seen.announced[k];

if (waiting.length === 0) return [];

const T = {
  en: { subject: n => n + ' post(s) await your approval in Kom360', at: 'planned', none: 'no time set', auto: 'will leave without approval at its time' },
  fr: { subject: n => n + ' post(s) attendent votre validation dans Kom360', at: 'prévu', none: 'sans heure', auto: 'partira sans validation à son heure' },
}[LANGUAGE];
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const line = ({ post, v }) => {
  const when = v.scheduled_at ? T.at + ' ' + v.scheduled_at.slice(0, 16).replace('T', ' ') + ' UTC' : T.none;
  const auto = v.will_publish_without_approval ? ' (' + T.auto + ')' : '';
  return { post, v, when: when + auto, url: APP + post.id };
};
const lines = waiting.map(line);
return [{ json: {
  count: lines.length,
  subject: T.subject(lines.length),
  slack_text: T.subject(lines.length) + '\\n' + lines.map(l => '• <' + l.url + '|' + l.post.title + '> · ' + l.v.account.network + ' @' + l.v.account.handle + ' · ' + l.when).join('\\n'),
  html: '<p>' + esc(T.subject(lines.length)) + '</p><ul>' + lines.map(l => '<li><a href="' + l.url + '">' + esc(l.post.title) + '</a>, ' + esc(l.v.account.network + ' @' + l.v.account.handle) + ', ' + esc(l.when) + '</li>').join('') + '</ul>',
} }];
`

export default workflow('Kom360: alert when a post awaits approval', [
  sticky('How it works', [-1180, -400], en, { width: 620, height: 1000 }),
  sticky('Version française', [-1180, 640], fr, { width: 620, height: 620, color: 5 }),
  sticky('Note: deliver', [960, -300], `Keep Slack, e-mail or both. Each message lists the posts with their planned time and the App link.`, { width: 300, height: 160, color: 7 }),
  cronTrigger('Every working day, 9:00 and 14:00', [100, 0], '0 9,14 * * 1-5'),
  getOrganisation([320, 0], ORG),
  kom360Request('Kom360: posts awaiting approval', [540, 0], {
    path: `/v1/organisations/${ORG_ID(ORG)}/posts`,
    query: { status: 'proposed,revised', limit: '500' },
  }),
  code('Keep posts not yet announced', [760, 0], filterCode),
  {
    parameters: {
      select: 'channel',
      channelId: { __rl: true, mode: 'name', value: '#social-media' },
      text: '={{ $json.slack_text }}',
      otherOptions: {},
    },
    name: 'Slack: post the list',
    type: 'n8n-nodes-base.slack',
    typeVersion: 2.3,
    position: [1000, -100],
  },
  {
    parameters: {
      fromEmail: '',
      toEmail: '',
      subject: '={{ $json.subject }}',
      emailFormat: 'html',
      html: '={{ $json.html }}',
      options: {},
    },
    name: 'E-mail: send the list',
    type: 'n8n-nodes-base.emailSend',
    typeVersion: 2.1,
    position: [1000, 100],
  },
], [
  ['Every working day, 9:00 and 14:00', 'Kom360: get organisation'],
  ['Kom360: get organisation', 'Kom360: posts awaiting approval'],
  ['Kom360: posts awaiting approval', 'Keep posts not yet announced'],
  ['Keep posts not yet announced', 'Slack: post the list'],
  ['Keep posts not yet announced', 'E-mail: send the list'],
])
