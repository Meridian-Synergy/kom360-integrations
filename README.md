# kom360-integrations

Intégrations de Kom360 avec n8n, Make et Activepieces. **Source unique** : le site
(`kom360-web/public/integrations/`) en sert des copies (`npm run sync:web`).

Toutes passent par l'API publique (`https://api.kom360.com/v1`, OpenAPI
`openapi/kom360-openapi.json`, instantané de l'API 1.5.0 du 2026-12-10) avec une clé
d'instance d'IA (`Authorization: Bearer k360_...`), dans la limite de ses droits
(`read`, `gestures`, `posts` ; jamais `settings`, `safeguards` ni `data`, les droits
d'administration, pour une intégration).

| Dossier | Contenu |
|---|---|
| `n8n/src/*.mjs` | sources des 4 modèles n8n ; `npm run build` écrit `n8n/templates/*.json` (importables) |
| `make/blueprints/` | scénario Make importable : alerte des posts à valider (HTTP v4 + e-mail) |
| `make/custom-app/` | préparation de l'app personnalisée Make (voir son README) |
| `activepieces/kom360/` | piece Activepieces (structure du dépôt Activepieces, voir `activepieces/README.md`) |
| `activepieces/typecheck/` | vérification de types de la piece hors du monodépôt (framework publié sur npm) |
| `nod-app/src/apps/kom360/` | app « custom » pour Nod (n8n Labs), prête pour une PR vers `n8n-io/nod` ; état et preuves manquantes dans `nod-app/NOTES.md` |
| `test/` | `npm test` : forme des fichiers, routes présentes dans l'OpenAPI, droits, aucun secret |

Commandes : `npm run build`, `npm test`, `npm run openapi:refresh` (relit l'OpenAPI en
ligne), `npm run sync:web -- <chemin de kom360-web>`,
`cd activepieces/typecheck && npm i && npm run typecheck`.

Vocabulaire : copilote, mémoire, validation humaine. Aucun modèle ne fait de geste sur un
réseau ni ne publie : ils lisent, proposent et alertent.
