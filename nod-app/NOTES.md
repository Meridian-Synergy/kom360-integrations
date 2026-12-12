# App Nod « Kom360 » : notes de préparation (local, rien d'envoyé)

État au 12/12/2026. Dossier prêt à copier dans un clone de `n8n-io/nod` sous
`src/apps/kom360/`. **Rien n'a été forké, poussé, ni proposé** ; aucune dépendance de Nod
installée, aucun script de Nod exécuté (code tiers, lecture seule).

## Sources lues

- Pages officielles : <https://nod.n8n.io/docs/contribute/apps/> et ses sous-pages `plan`,
  `format`, `build`, `test`, `approval`, plus `contribute/pull-requests/`. Lues dans le
  clone de Nod (commit `e4e8714`, `git pull` sans nouveauté le 12/12), dossier
  `docs/src/content/docs/contribute/`, qui est la source du site.
- Skill `.agents/skills/create-nod-app/SKILL.md`, `CONTRIBUTING.md`,
  `.github/pull_request_template.md`.
- Dossiers de référence `src/apps/linear`, `src/apps/notion`, `src/apps/qontext` (MCP
  distant + OAuth) : même arborescence reprise ici.
- Code de Nod lu pour vérifier le comportement réel : `src/shared/app-definitions.ts`
  (schéma), `src/server/app-catalog.ts` (contrôles du chargeur),
  `src/providers/discovered/oauth.ts` (client OAuth), `src/server/discovered-connections.ts`
  (vérification à la connexion, adresse de retour), générateur `social.png` des docs.
- Côté Kom360 : `kom360-api/src/mcp/server.ts` (TOOL_RIGHTS, descriptions),
  `src/mcp/tools.ts` (`get_status: {}`), `src/services/agent.ts` (`getStatus`),
  `src/lib/oauth.ts` et `src/services/oauth.ts` (DCR, boucle locale, hébergement) ;
  métadonnées publiques relues en ligne le 12/12 (voir plus bas).

## Arborescence

```text
nod-app/src/apps/kom360/
  plugin.json               manifeste Agent Plugins 1.0.0, référence io.n8n.nod fixe
  mcp.json                  un serveur streamable-http : https://mcp.kom360.com
  io.n8n.nod/
    app.json                réglages Nod (nom, icône, OAuth + scopes, exemples, limites)
    contract.json           fixture MCP synthétique de get_status (lecture seule)
    icon.svg                favicon de kom360.com (identique au fichier en ligne)
```

Contrôle local hors Nod : `test/nod.test.mjs` (`npm test`), miroir partiel des règles du
profil v1 (tailles, schémas, scopes, pas de secret ni de tiret cadratin). Prouvé rouge sur
un scope `kom360:gestures` ajouté et sur un tiret cadratin. **Il ne remplace pas
`pnpm check:apps`.**

## Choix faits

- **Connexion** : `type: "mcp"`, serveur fixe, `authentication: ["oauth2"]` seule (une
  méthode par connexion fixe). Le jeton d'instance `k360_...` en `bearer` serait une
  seconde méthode : il faudrait un second dossier, ce que Nod ne prévoit pas ; non retenu.
- **Scopes** : `kom360:read` + `kom360:posts`, comme la page
  kom360.com/integrations/n8n-nod (`rights: ['read', 'posts']`). Sans scope déclaré, Kom360
  n'accorde que `read` par défaut (`DEFAULT_OAUTH_RIGHTS`). `kom360:gestures` volontairement
  absent (moindre accès ; aucun geste social depuis Nod).
- **Fixture** : `get_status` (droit `read`, `readOnlyHint: true`, entrée vide). Données
  entièrement fictives (UUID réservés, « Example Studio »). `source` pointe vers la page
  fournisseur Nod de Kom360. Le serveur réel émet aussi `"$schema": draft-07` dans
  `inputSchema` ; non recopié (Linear, Notion, Qontext ne l'ont pas, Nod valide en 2020-12).
- **Écritures** : aucune écriture n'est exigée dans la fixture (elle doit être une
  LECTURE). Mais l'app annonce des propositions (`submit_post`, `propose_post_idea`,
  `submit_post_revision`) : la page d'approbation exige alors un essai sur un
  enregistrement synthétique réversible. `submit_post` crée une proposition qu'une
  personne rejette dans l'App : c'est l'essai prévu (voir « Preuves manquantes »).
- **Auteur** : `author.name = "Meridian Synergy"`, `author.url = "https://github.com/Meridian-Synergy/kom360-integrations"` (dépôt public, issues ouvertes pour signaler un changement ; contact support@kom360.com, accord de Denis du 2026-12-12).
- **Pas de skill** dans le dossier (Linear, Notion, Qontext n'en ont pas). Option pour plus
  tard : un `skills/kom360/SKILL.md` court (appeler `get_onboarding` d'abord, mode
  observation, rien ne se publie sans une personne), en s'appuyant sur kom360-skills.

## Exigences de la page d'approbation, une par une

| Domaine | Exigence | État |
|---|---|---|
| Contrat fournisseur | Doc officielle de l'interface, de l'authentification, des droits et de la lecture | **Partiel.** Interface et OAuth : métadonnées RFC 9728/8414 publiques (relues le 12/12), page kom360.com/en/integrations/n8n-nod. Mais **aucune page publique ne documente l'outil MCP `get_status`** ni la liste des outils : api.kom360.com/docs décrit le REST, pas le MCP. À combler (voir bloquants). |
| Mise en service | Essai fournisseur séparé pour chaque méthode d'authentification annoncée (OAuth seule ici) | **Non fait.** Compte jetable requis. |
| Périmètre utile | Exemples concrets, exigences de compte, limites honnêtes | **Fait** (`prompts` 4, `requirements` 3, `limitations` 5). À relire par Denis. |
| Tests requis | `pnpm check:apps` et les contrôles d'intégration applicables passent | **Non lancé** (interdit dans cette mission). Contrôle local miroir vert (7/7). |
| Vie privée et Trust | Aucun identifiant dans les fichiers ; liaisons de compte, Trust et erreurs précises préservées | **Fait côté fichiers** (aucun secret, aucune adresse de messagerie, aucun nom de personne). Les erreurs Kom360 sont précises (refus motivés `code` + `message`, `isError` pour les fautes d'appel). Le reste dépend du runtime de Nod, inchangé. |
| Reprise | Reconnexion, déconnexion, accès refusé, identifiants expirés ou révoqués vérifiés | **Non fait.** Compte jetable requis. |
| Écritures | Toute écriture annoncée vérifiée avec un enregistrement synthétique réversible ; pas de rejeu automatique après échec | **Non fait.** Essai `submit_post` puis rejet dans l'App. `submit_post` est idempotent par `slug` : un rejeu ne duplique pas. |
| Page publique | Nom, droits sur l'icône, exigences, exemples, limites, liens, aperçu social | **Partiel.** Droits sur l'icône : Meridian Synergy. Aperçu `social.png` et page non construits (build des docs de Nod interdit ici). |
| Maintenance | Mainteneur nommé et moyen de signaler un changement fournisseur | **Fait** : Meridian Synergy, issues de kom360-integrations, support@kom360.com (Denis, 2026-12-12). |

Exigences générales relevées ailleurs dans les pages et toutes satisfaites par les fichiers :
dossier `src/apps/<id>/` avec `name` identique ; ID `kom360` conforme (2 à 40 caractères) ;
version sémantique ; description de 90 caractères (au plus 1 000) ; un seul serveur
`streamable-http` ; adresse publique HTTPS sur 443 sans requête ni fragment ; endpoints OAuth
sur 443 ; scopes : 2 sur 30 maximum, 25 caractères joints sur 500 ; icône SVG de 311 octets
(au plus 128 Ko) ; pas de script ni de hook ; nom de l'outil sans préfixe `replace_`.

## Bloquants et points à trancher

1. ~~**`TODO-MAINTAINER`**~~ levé le 2026-12-12 (Meridian Synergy, support@kom360.com, issues du dépôt kom360-integrations). Nod exige « un mainteneur nommé et un lien de contact
   public ». À remplacer par Denis dans `plugin.json` (`author.url`, par exemple une page de
   contact Kom360 ou les issues de github.com/Meridian-Synergy/kom360-skills), et nommer la
   personne dans la description de la PR. ⚠️ **`pnpm check:apps` ne l'attrapera pas** : le
   contrôle de Nod ne cherche que `Replace with` / `replace_with_`, et `author.url` est une
   chaîne libre dans le schéma.
2. ~~**Doc publique de l'outil MCP manquante**~~ levé le 2026-12-12 : `https://api.kom360.com/docs/mcp` et `/mcp-tools.json` (API 1.14.0), générés depuis le `tools/list` réel ; `contract.json.source` y pointe. (bloquant pour « Provider contract »). Il faut
   une page Kom360 qui liste les outils MCP, leurs droits et le schéma de `get_status`
   (par exemple une section « Outils MCP » sur la page n8n-nod ou une page dédiée), puis y
   pointer `contract.json > source`. Sans elle, le relecteur ne peut vérifier la fixture
   que contre notre parole.
3. **Le relecteur demandera des preuves du serveur lui-même** : « When the contributor
   supplies the MCP server, include its source or supported service documentation and its
   own test results. » Kom360 fournit le serveur : joindre les résultats de la suite de
   tests de `kom360-api` (MCP + OAuth) à la PR ; le code est privé, donc la doc publique
   (point 2) doit suffire comme « supported service documentation ».
4. ~~**Incohérence produit à arbitrer (Denis)**~~ levé le 2026-12-12 : outil `get_context` au droit `read` (API 1.14.0), `submit_post` renvoie vers lui. : la description de `submit_post` dit « Read
   get_brief.strategy first », mais `get_brief` exige le droit `gestures`, que la page Nod
   de Kom360 ne recommande pas. Avec `read` + `posts`, l'IA de Nod ne lit ni la stratégie
   éditoriale ni la charte. Deux voies : exposer la stratégie à une clé `posts` (outil ou
   champ de lecture), ou ajouter `kom360:gestures` aux scopes (contraire au moindre accès
   et à la page publique). La limite est écrite telle quelle dans `app.json`.
5. **Icône à texte** (non bloquant, risque d'aperçu) : le favicon dessine le « K » avec
   `<text font-family="Barlow,...">`. Le générateur `social.png` de Nod passe l'icône par
   `sharp` (librsvg) : sans la police Barlow, le K sera rendu dans une police de repli.
   Mieux : une version du SVG avec le K vectorisé (chemin), à produire côté marque.
6. **Inscription dynamique (DCR) bornée par IP** (risque, pas un refus de Nod) : Kom360
   limite `/oauth/register` à 10 inscriptions par heure et par IP et purge les clients
   jamais utilisés après 24 h. Nod (client MCP SDK) s'inscrit sous le nom `Nod` à chaque
   nouvelle demande de connexion sans client enregistré. Un Nod auto-hébergé servant
   beaucoup d'utilisateurs derrière une seule IP peut buter sur la limite. À noter dans la
   PR ; Kom360 annonce aussi `client_id_metadata_document_supported`, que Nod n'utilise pas.
7. **Rotation du jeton de rafraîchissement** (à vérifier pendant l'essai) : Kom360 fait
   tourner le refresh token à chaque usage. Nod fusionne la réponse
   (`{ ...saved.tokens, ...tokens }`), donc garde le nouveau. Deux rafraîchissements
   concurrents du même compte pourraient présenter l'ancien jeton ; vérifier le
   comportement de Kom360 dans ce cas pendant l'essai « reconnexion ».
8. **Mode observation selon l'hébergement de Nod** (documenté, pas bloquant) : Nod renvoie
   vers `<baseUrl>/api/apps/callback` ; `localhost` devient `127.0.0.1`. Nod de bureau =
   boucle locale `http://127.0.0.1:<port>/...` (port libre accepté par Kom360, RFC 8252),
   instance `local` en mode complet par défaut. Nod auto-hébergé sur HTTPS public = instance
   `cloud` en observation (propose, n'agit pas) jusqu'à ce qu'un owner change le mode.
9. **Règles d'adresse de Nod** : satisfaites. `https://mcp.kom360.com` est public, port 443
   implicite, sans chemin ni requête. La ressource RFC 9728 annoncée est
   `https://mcp.kom360.com` (même origine) et Kom360 compare la ressource sans la barre
   finale, donc `https://mcp.kom360.com/` envoyé par le SDK est accepté.

Aucune exigence de Nod que Kom360 ne puisse techniquement satisfaire n'a été trouvée : PKCE
S256, DCR client public (`token_endpoint_auth_method: none`), `resource`, `iss`, refresh,
Streamable HTTP, port 443 sont tous en place côté Kom360 (métadonnées relues le 12/12).

## Preuves encore manquantes (essai fournisseur, compte jetable, contenu fictif)

À faire par Denis (ou avec son autorisation explicite d'opérateur du compte), hors tests
automatisés, sur une organisation Kom360 jetable sans vrai réseau social branché. Noter pour
chaque point : date, version de l'API Kom360 et de Nod, résultat, sans jeton ni contenu privé.

1. **Connexion OAuth complète** depuis Nod de bureau (boucle locale) : Apps > Kom360 >
   Connect, écran de consentement, choix de l'organisation et des droits `read` + `posts`,
   retour dans Nod, compte connecté, instance visible dans Kom360 sous « Connected apps ».
2. **Même chose depuis un Nod auto-hébergé en HTTPS public** si on veut annoncer ce cas :
   instance créée en `cloud`, `activity_scope: observation` (lu par `get_status`).
3. **Lecture connue** : `get_status` renvoie l'organisation jetable, `key_rights` = droits
   consentis.
4. **Écriture réversible** : `submit_post` d'un post fictif (slug d'essai), visible
   « proposé » dans l'App, puis **rejeté** dans l'App ; vérifier qu'aucune publication n'a
   eu lieu et qu'un second appel identique ne crée pas de doublon.
5. **Reconnexion** : Reconnect dans Nod ; vérifier que l'instance reprend (même historique)
   ou qu'une nouvelle est créée, selon le choix sur l'écran de consentement.
6. **Accès refusé** : refuser sur l'écran de consentement ; Nod doit afficher une raison
   utile (`access_denied`), pas un succès.
7. **Droit manquant** : consentir `read` seul, appeler `submit_post` ; refus motivé
   `key_right_missing` lisible dans Nod.
8. **Accès révoqué** : révoquer l'instance sous « Connected apps » dans Kom360 ; l'appel
   suivant de Nod doit échouer proprement et demander une reconnexion.
9. **Jeton expiré** : après 1 h, l'appel suivant rafraîchit sans intervention ; refresh
   rejeté (révoqué) = demande de reconnexion.
10. **Déconnexion** côté Nod : identifiants retirés. D'après le code lu, le client OAuth de
    Nod n'appelle pas d'endpoint de révocation (aucune occurrence de `revocation_endpoint`
    dans `src/providers/discovered/`) : l'instance reste alors listée et ses jetons valides
    (accès 1 h, refresh 30 j) dans Kom360 jusqu'à révocation sous « Connected apps ». À
    constater pendant l'essai et à écrire dans la PR.
11. **Trust** : vérifier que Nod demande l'approbation habituelle avant `submit_post`
    (le `readOnlyHint` de la fixture ne la contourne pas).
12. **Limite de débit** : facultatif, un refus 429 ne doit pas être rejoué en boucle.
13. **Page publique et `social.png`** : build des docs de Nod, page
    `/docs/connect/community-apps/kom360/` relue en bureau et mobile, image vérifiée
    (titre, logo, description, recadrage).

## Commandes à lancer dans le dépôt Nod, une fois autorisé

Prérequis (CONTRIBUTING.md) : Node.js 24.21.0 ou plus, pnpm 10.34.5, installation depuis
les sources (`docs/.../get-started/install-from-source`).

```sh
git clone https://github.com/<fork>/nod.git && cd nod
git switch -c feat/kom360-app
cp -r <kom360-integrations>/nod-app/src/apps/kom360 src/apps/kom360
pnpm install --frozen-lockfile
pnpm check:apps                 # tous les dossiers, format et fixtures
pnpm check:apps kom360          # la fixture MCP de Kom360 seule
pnpm exec tsx --test tests/integrations.test.ts
# intégration complète : base PostgreSQL jetable, jamais la base locale habituelle
TEST_DATABASE_URL=postgres://.../nod_test_jetable pnpm test:integration
pnpm --dir docs install --frozen-lockfile
pnpm --dir docs build
pnpm --dir docs preview         # /docs/connect/community-apps/kom360/ et son social.png
pnpm dev                        # Apps > Kom360 : relire la carte sans connecter de compte
```

Sans `TEST_DATABASE_URL`, les cas base de données sont ignorés : le dire dans la PR (le
runner Linux de Nod les compte comme des échecs). Ne pas utiliser `pnpm create:app` : le
dossier existe déjà (la commande refuse de remplacer un dossier).

## Brouillon de PR (à ne pas ouvrir sans go de Denis)

Titre (Conventional Commits) : `feat(apps): add Kom360`

Contenu attendu par la page d'approbation et le modèle de PR : ID `kom360` ; doc
fournisseur (kom360.com/en/integrations/n8n-nod, kom360.com/en/how-it-works,
api.kom360.com/docs, github.com/Meridian-Synergy/kom360-skills, page des outils MCP à
créer) ; droits demandés (`kom360:read`, `kom360:posts`, consentement d'un owner) ;
résultats de `pnpm check:apps` et des intégrations ; résultats de l'essai fournisseur
(liste ci-dessus) ; ce qui n'a pas été vérifié ; mainteneur nommé et lien de contact ;
mention que Meridian Synergy détient les droits sur l'icône. Cocher la case du modèle
« For an app connector, I ran `pnpm check:apps`, included separate provider acceptance
results... ».
