# Design system — An-Nour site public

> Réécrit le 2026-12-15 (plan de correction UI, lots 2 et 8). Charte commune des applications : dépôt Backend,
> `docs/DESIGN_SYSTEM.md`. Les anciennes palettes (sarcelle, vert foncé, jaune) et les polices Inter et Playfair
> Display ont été retirées.

## 1. Couleurs (`src/index.css`, seul `:root` du site)
| Token | Valeur | Usage |
|---|---|---|
| `--an-bleu` | `#004576` | titres, boutons principaux, liens, focus |
| `--an-bleu-fonce` | `#003A63` | survol |
| `--an-nuit` | `#002A48` | fonds sombres (accueil, pied de page) |
| `--an-bleu-pale` | `#E6EDF2` | fonds d'information, sélection |
| `--an-vert` | `#AACD06` | **décor uniquement** (filets, pastilles, fond de bouton avec texte foncé) |
| `--an-vert-texte` | `#4D5E00` | texte vert sur fond clair |
| `--an-vert-pale` | `#F5F9E0` | fonds discrets |

Règles : jamais de texte `#AACD06` sur fond blanc ; jamais de texte blanc sur `#AACD06` ; aucune couleur écrite en dur
dans une feuille de page ; les états (erreur, succès, avertissement) passent par les tokens `--an-error`,
`--an-success`, `--an-warning`. Les variables `--rco-*` (formulaires) sont des alias de ces tokens, définies une seule
fois dans `src/pages/RecensementCoPage.css`. Contrôle automatique : `src/styles.test.js` (variable inconnue ou couleur hors charte = échec).

## 2. Typographie
Une seule famille : **Plus Jakarta Sans** (titres et texte). Le PDF du reçu l'embarque depuis `public/polices/`
(licence OFL jointe ; chargement dans `src/utils/recuRessources.js`, repli sur Helvetica si le fichier est indisponible).

## 3. Boutons et champs (`src/boutons.css`, importée en dernier)
`.btn` + `-primary` (bleu), `-secondary` (contour), `-accent` (vert, texte foncé), `-clair` (sur fond sombre), `-text`.
Désactivé = gris plein, sans transparence. Hauteur minimale 44 px. Une feuille de page ne redéfinit ni `:root` ni ces
classes. Un changement de page est un lien (`<Link className="btn …">`), pas un bouton.

## 4. Composants communs (`src/components/Commun/`)
| Composant | Rôle |
|---|---|
| `EntetePublic` | barre blanche à filet vert avec le logo, titre, retour ; toutes les pages hors accueil |
| `Icone` | pictogrammes Lucide, tracés intégrés ; remplace les emojis |
| `Telephones` | les numéros de `src/edition.js`, en liens d'appel |
| `ConfirmationSortie` | dialogue « Quitter sans terminer ? » |
| `RecensementCo/CoStepper` | progression « Étape N sur 5 », dense sur téléphone |

## 5. Logo et images
Logo : `src/images/logo-annour.png` (jamais déformé, toujours sur fond blanc). Icônes carrées, image de partage et
manifeste dans `public/`. Affiche de l'édition : `src/images/An nour.jpg`.

**Exception provisoire (2026-12-16)** : la refonte de l'accueil n'est pas livrée. L'accueil garde son ancien style,
figé dans `src/pages/accueil-actuel.css` et limité à `.landing-page` ; ne pas l'utiliser ailleurs. À supprimer avec la
refonte : ce fichier et son import, l'exception de `src/styles.test.js`, `jours` et `mois` de `src/edition.js`.

## 6. Contenu de l'édition
Nom officiel, dates, lieu, durée, tarif affiché et téléphones viennent de `src/edition.js`, mis à jour par
les « Paramètres de l'édition » de l'API (`src/services/edition.js`). Ne pas les recopier dans un composant ni dans une
constante de module (elle garderait l'ancienne valeur). Montants en « FCFA ».
