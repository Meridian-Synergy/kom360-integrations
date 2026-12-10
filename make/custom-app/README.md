# App personnalisée Make « Kom360 » : dossier de préparation

État : **préparée, non créée chez Make** (aucun compte ouvert). Faits relevés le
2026-12-10 sur developers.make.com et les dépôts officiels `integromat/*`.

## Contenu

| Fichier | Rôle |
|---|---|
| `app.json` | nom, libellé, description, couleur, liens (à saisir à la création) |
| `base.iml.json` | URL de base, `Authorization: Bearer {{connection.apiKey}}`, erreurs `[statut] code: message`, clé masquée des journaux |
| `connections/apikey/` | connexion « basic » par clé ; validée par `GET /v1/organisations`, qui garde l'identifiant d'organisation (`connection.organisationId`) |
| `modules/proposePost` | action : proposer un post (une variante par compte, sans heure : il arrive à relire) ; droit `posts` |
| `modules/listPostsAwaitingApproval` | recherche : posts `proposed` ou `revised`, lien vers l'App ; droit `read` |
| `modules/getPostStatistics` | recherche : posts publiés sur une période et leurs derniers relevés ; droit `read` |
| `modules/makeApiCall` | module universel « Make an API call », exigé par la revue |
| `rpcs/listSocialAccounts` | liste des comptes pour le choix d'un compte |

À vérifier en créant l'app (points que la documentation publique ne tranche pas) :
`{{uuid}}` pour l'en-tête `Idempotency-Key`, et la lecture de `connection.organisationId`
depuis `response.data` de la connexion. Repli : un RPC qui lit l'organisation.

## Ce que Denis doit faire

1. Ouvrir un compte Make (une offre gratuite suffit pour développer) au nom de Meridian Synergy.
2. **Custom Apps > Create a new app** : reprendre `app.json` (nom `kom360`, libellé Kom360,
   logo : `kom360-web/public/icon-512x512.png`).
3. Coller chaque fichier dans l'onglet correspondant de l'éditeur web (Base, Connections,
   Modules, RPCs). L'extension VS Code est dépréciée ; Make recommande désormais un agent
   (Claude Code) avec `integromat/make-apps-skill` et le SDK TypeScript : je peux le faire
   sur go, avec une clé d'API Make.
4. Construire les **scénarios de test** exigés par la revue : un par module, plus un qui
   provoque une erreur d'API (clé sans le droit `posts` : 403 `key.right_missing`), et les
   faire tourner (historique récent demandé).
5. Onglet **Review** : **Publish app** (irréversible), puis *Prepare for review* : auteur et
   relation avec l'éditeur, société et logo, contact de support, liens des scénarios de
   test, URL de la doc (`https://api.kom360.com/docs`) et de l'accueil
   (`https://kom360.com`), catégories, les deux déclarations ; *Submit for review*.
   Réponse de Make par e-mail ; toute modification ultérieure repasse en revue.
6. Après approbation : candidature au **Technology Partner Program**
   (make.com/en/technology-partners), réservé aux apps publiées et vérifiées.

Sources : `custom-apps-documentation` (app-components, app-review/prerequisites,
request-app-review), github.com/integromat/make-skills.
