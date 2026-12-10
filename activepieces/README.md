# Piece Activepieces « Kom360 » : dossier de préparation

État : **écrite et vérifiée par le typage, non soumise**. Faits relevés le 2026-12-10 dans
github.com/activepieces/activepieces (branche main, plateforme 0.95.0, framework 0.44.0).

## Contenu

`kom360/` suit la structure que crée `npm run create-piece` (dossier
`packages/pieces/community/kom360` ou `packages/pieces/custom/kom360`) : `package.json`
(dépendances `workspace:*`), `tsconfig.json`, `tsconfig.lib.json`, `.eslintrc.json`,
`src/index.ts`, `src/lib/actions/*`, `src/lib/common/*`. Pas de `project.json` (le dépôt est
passé de Nx à turbo).

- Auth : `PieceAuth.SecretText`, validée par `GET /v1/organisations` ; lue par
  `context.auth.secret_text`.
- Actions : **Propose a post** (droit `posts`, variantes par compte choisies dans une liste,
  sans heure : le post arrive à relire), **List posts awaiting approval** (`read`),
  **Get post statistics** (`read`), plus **Custom API call**.
- Toute écriture porte `Idempotency-Key` (identifiant de l'exécution et empreinte du contenu).
- `typecheck/` : `npm i && npm run typecheck` vérifie les types contre le framework publié
  sur npm (0.32.0, plus ancien : un shim ajoute `PieceCategory`). Vert le 2026-12-10.

## Comment la proposer : la PR n'est plus la voie

Depuis le 16/07/2026, le dépôt Activepieces **ferme d'office les PR externes** non
sollicitées (`.github/workflows/close-external-prs.yml` : seuls OWNER, MEMBER,
COLLABORATOR, CONTRIBUTOR déjà fusionné, ou le label `keep-open` donné par l'équipe sur
Slack). La page « Contribute » de leur doc est en retard sur ce point.

Deux voies réelles :

1. **Paquet npm à nous** (doc `build-pieces/sharing-pieces/community.mdx`) : cloner le dépôt
   Activepieces, copier `kom360/` dans `packages/pieces/custom/kom360`, renommer le paquet
   sous notre portée (par exemple `@meridian-synergy/piece-kom360`), héberger le logo
   (`https://kom360.com/icon-512x512.png` est déjà servi), générer les traductions
   (`npm run cli pieces generate-translation-file kom360`), puis
   `npm run publish-piece kom360`. Un utilisateur l'installe par *Settings > My Pieces >
   Install Piece*. Ne figure pas au catalogue public.
2. **Passer par l'équipe** : demander sur leur Slack communautaire l'intégration au
   catalogue (label `keep-open`), puis PR.

## Ce que Denis doit faire

- Choisir la voie. Pour la 1 : créer l'organisation npm (`meridian-synergy`) et un jeton de
  publication ; je fais le reste sur go.
- Pour la 2 : rejoindre le Slack Activepieces et demander l'ouverture ; aucun programme
  « éditeur » n'est publié (seule une affiliation PartnerStack existe).
