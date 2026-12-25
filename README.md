# Imperium Urbis — version web

Bâtisseur de cités romaines en **React + Three.js**, **gratuit** : aucun achat, aucun compte. Le site est servi par un petit serveur Node **sans dépendance** (`server/index.mjs`) :

| Page | Rôle |
|---|---|
| `index.html` | Accueil : vidéo de présentation (motion design), présentation du jeu, campagne, FAQ, bouton « Jouer gratuitement », fenêtre de dons. |
| `jeu.html` | Le jeu, servi à tout le monde. À la première visite, le serveur pose le cookie signé du joueur (identifiant anonyme) pour ses sauvegardes en ligne. |

Le moteur (`src/game/engine/`) est le portage JavaScript du moteur Go d’`ImperiumUrbis.exe` : mêmes règles, et sauvegardes **compatibles dans les deux sens** (bouton « Exporter » dans le jeu, « Importer une sauvegarde » dans le menu).

## Traduction du site

Un sélecteur de langue (accueil, menu et barre du haut du jeu) traduit **tout le texte affiché** dans plus de 80 langues et écritures, de droite à gauche comprises (arabe, hébreu, persan, ourdou, kurde). Langue par défaut : celle du navigateur ; le choix est mémorisé (`imperium.lang`). Le français est la langue source.

| Fichier | Rôle |
|---|---|
| `src/i18n/moteur.js` | Parcourt les nœuds texte et les attributs `title`, `placeholder`, `aria-label`, `alt` ; un `MutationObserver` traduit ensuite ce que React écrit (HUD, messages, fenêtres). Cache mémoire + `localStorage` (3 000 textes par langue). |
| `src/i18n/mymemory.js` | Client du moteur **MyMemory** (gratuit, sans clé), requêtes de 380 caractères au plus, détection du quota épuisé. |
| `src/i18n/masque.js` | Remplace nombres et noms propres par des repères (`Pop : {0}`) avant l'envoi : les chiffres qui changent à chaque tour ne génèrent aucune requête, et « Imperium Urbis », Stripe, etc. ne sont jamais traduits. |
| `src/i18n/langues.js` | Liste des langues, détection de la langue du navigateur. |

Ajouter `translate="no"` (ou la classe `notranslate`) à un élément l'exclut de la traduction. Si le quota gratuit est atteint, les textes restent en français et le sélecteur l'indique dans son infobulle ; `VITE_TRADUCTION_EMAIL` relève ce quota (voir `.env.example`). Les textes dessinés dans le canvas 3D, s'il y en avait, ne sont pas traduits.

## Démarrer

```bash
npm install
cp .env.example .env      # facultatif : aucune variable n'est nécessaire pour jouer
npm run serveur           # API (sauvegardes, dons) sur http://localhost:3000
npm run dev               # site sur http://localhost:5173 (/api relayé vers le serveur)
npm test                  # tests du moteur et du serveur
npm run build && npm start # production : dist/ + API sur $PORT
```

## Jeu gratuit et cookie du joueur

Le paywall Stripe a été retiré : il n’y a plus de prix, de fenêtre d’achat ni de page de retour de paiement, et `/api/achat/…` n’existe plus.

- `jeu.html` est servi à tous. À la première visite, le serveur crée un joueur anonyme (`j_…`) et pose le cookie `imperium_achat` **signé HMAC, HttpOnly**, `SameSite=Lax`, `Secure` en HTTPS, 400 jours. Il sert uniquement à relier un navigateur à ses sauvegardes en ligne.
- Le nom du cookie est celui d’origine : les joueurs venus quand le jeu était payant (cookie d’une session Stripe `cs_…`) ou par l’ancien easter egg gardent leur identifiant, donc leurs sauvegardes.
- Le lien discret « start » des mentions légales ouvre simplement le jeu.

| Variable | Rôle |
|---|---|
| `COOKIE_SECRET` | Clé de signature du cookie du joueur (générée par Render ; sinon dérivée de la clé Stripe). Ne pas la changer une fois en ligne. |
| `STRIPE_SECRET_KEY` | Pour les dons seulement (`/api/dons/…`) : `sk_test_…` (mode test) ou `sk_live_…`. Vide = « dons pas encore ouverts ». |
| `PUBLIC_URL` | Facultatif : adresse publique pour les retours Stripe des dons. |

## Dons

Fenêtre « Faire un don » de l’accueil (`src/dons/`), sur le modèle de la composante Don de GobaiWebService : montants rapides (5, 10, 20, 50, 100 €) ou montant libre, pastille « Mode test », message « pas encore ouverts » sans clé Stripe. Ni objectif, ni total collecté ; le jeu reste gratuit.

1. Bouton « Donner … par carte bancaire » → `POST /api/dons/commande { montant }` : le serveur valide le montant (1 à 100 000 €, deux décimales) et crée la page **Stripe Checkout**.
2. Paiement chez Stripe → retour sur `index.html?don=merci&session_id=cs_…` (abandon : `index.html?don=annule#don`).
3. `POST /api/dons/capture` confirme le don auprès de Stripe (remerciement) ; `POST /api/dons/annule` ferme la page d’un don abandonné.

Liens `#don` : menu, carte « Gratuit », pied de page. Carte de test : `4242 4242 4242 4242`, date future, CVC quelconque.

## Origine du jeu

Imperium Urbis est une recréation inspirée du jeu Caesar IV, créée à l’aide de l’IA. La mention (`ORIGINE`, `src/config.js`) est affichée sur l’accueil (haut de page, section « genre », FAQ), dans les mentions légales, dans le menu du jeu et dans le contenu lisible sans JavaScript.

## Sauvegardes en ligne (base BP)

Chaque sauvegarde d’un joueur (Sauver, Ctrl+S, sauvegarde automatique annuelle, Exporter) est aussi envoyée au serveur, qui l’enregistre en **fichier texte `.txt`** dans la base PostgreSQL **BP** (`DATABASE_URL`), table `imperium_sauvegardes` créée automatiquement : `joueur` (identifiant du cookie signé), `emplacement`, `nom_fichier` (`imperium_<joueur>_<emplacement>_<date>.txt`), `contenu` (partie au format JSON de l’exe), `taille`, `cree_le`.

- `POST /api/sauvegardes`, `GET /api/sauvegardes`, `GET /api/sauvegardes/<id>.txt` : propres à chaque joueur (cookie signé), chacun ne voit que ses fichiers ; 8 Mo maximum par sauvegarde.
- Dans le jeu : menu → « Mes sauvegardes en ligne » (charger ou télécharger le `.txt`).
- Sans `DATABASE_URL`, le jeu sauvegarde seulement dans le navigateur.
- Utilisation des données (affichée sur l’accueil et le menu des sauvegardes) : Toutes les données de sauvegarde de partie sont utilisées à des fins d’apprentissage de modèles d’IA, dans le but d’améliorer leurs performances de représentation d’arborescences de données.

## Référencement (SEO)

- `index.html` : titre et description, `canonical`, `robots`, Open Graph et Twitter (image et vidéo), données structurées JSON-LD (`WebSite`, `VideoGame` avec l’offre à 0 € et `isAccessibleForFree`, `VideoObject`). `jeu.html` est en `noindex`.
- Au build, `tools/seo.js` remplace `%SITE_URL%` et écrit `robots.txt` et `sitemap.xml` (avec la vidéo) dans `dist/`.
- Variables : `SITE_URL` (adresse publique, défaut `https://gobaispace.info`), `GOOGLE_SITE_VERIFICATION` (code de la balise donnée par Google Search Console).

Google Search Console : ajouter la propriété « Préfixe d’URL » avec l’adresse du site, choisir « Balise HTML », copier la valeur `content` dans `GOOGLE_SITE_VERIFICATION`, redéployer, valider, puis soumettre `sitemap.xml`.

## Déploiement

- **Render** : `render.yaml` décrit un **Web Service Node** (`npm install && npm run build`, puis `npm start`). Aucune variable n’est obligatoire ; `DATABASE_URL` active les sauvegardes en ligne.
- Tout hébergeur Node ≥ 20 convient : le serveur lit `PORT`.
- La CI GitHub (`.github/workflows/build.yml`) lance les tests et le build à chaque push et pull request.

## Vidéo de présentation

`public/video/presentation.mp4` (1280×720, 24 s) est rendue **avec le moteur 3D du jeu** : la cité de démonstration se construit (routes, tentes, production, villas, monuments, défense) pendant que la caméra la survole, avec titres animés.

```bash
npx vite                                                   # sert tools/motion/
python tools/motion/render.py http://localhost:5173/tools/motion/ public/video
```

`tools/motion/index.html?live` montre l’animation en temps réel.

## Arborescence

```
index.html, jeu.html                 pages (entrées Vite)
src/config.js                        configuration côté navigateur (traduction)
src/home/                            accueil + styles du site
server/index.mjs                     serveur : fichiers, cookie du joueur, sauvegardes, dons
src/legal/                           fenêtre des mentions légales
src/dons/                            fenêtre de dons, appels de l’API, retour Stripe
src/shared/                          bandeau d’information, styles communs des fenêtres
src/game/engine/                     moteur (définitions, simulation, sauvegardes)
src/game/render/                     rendu Three.js (terrain, bâtiments instanciés, passants)
src/game/ui/                         interface React (barres, panneau, fenêtres, minicarte, menu, interface smartphone)
tests/                               tests du moteur et du serveur, ville de démonstration
tools/motion/                        vidéo de présentation (page + script de rendu)
public/                              favicon, vidéo et affiche
```

## Jeu sur smartphone

Sur un téléphone (écran de 760 px de large au plus, ou de 500 px de haut au plus), `GameApp` remplace la barre du haut et le panneau latéral par l’interface de `src/game/ui/Mobile.jsx` (styles : `ui/mobile.css`). Ordinateurs et tablettes gardent l’interface d’origine.

- **Bandeau** : deniers (et solde du mois), population, vivres, emplois, date, vitesse.
- **Onglets au pouce** — en bas à la verticale, en rail à droite à l’horizontale : Bâtir, Cité, Objectifs, Carte, Menu. Chacun ouvre un tiroir ; choisir un bâtiment le referme. Une pastille signale une requête de César ou un raid (Cité) et un calque actif (Carte).
- **Fiche** au-dessus des onglets : outil en main (nom, coût sous le doigt, « ✕ Annuler ») ou bâtiment touché (ses informations).
- **Caméra d’une main** : boutons zoom + / − et rotation, en plus des gestes (un doigt : déplacer ; deux doigts : pincer, tourner).
- **Fenêtres** en plein écran ; le commerce passe d’un tableau de dix colonnes à une carte par marchandise.
- **Rendu allégé** (`CityRenderer`, option `light`) : densité de pixels plafonnée à 1,5 et carte d’ombres de 1024.

## Commandes du jeu

ZQSD / flèches : déplacer · molette : zoom · clic droit glissé ou A/E : tourner · clic : construire / inspecter · Échap : annuler · Espace : pause · 1–4 : vitesse · O : calques · M : commerce · K : conseillers · H : aide · Tab : minicarte · Ctrl+S : sauvegarder.
