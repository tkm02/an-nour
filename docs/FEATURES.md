# Fonctionnalités — An-Nour site public

> Index des fonctionnalités **existantes** (2026-11-19). État apparent, à confirmer par recette (navigateur).
> Nouvelles fonctionnalités : spec dans `docs/features/` (modèle `_template.md`).

| Fonctionnalité | Route | Fichiers | API (`/api/v1`) | Tests | État |
|---|---|---|---|---|---|
| Accueil : présentation, programme, tarifs, stands, FAQ | `/` | `pages/LandingPage.jsx`, `components/Landing/*` | — | Jest (section et bouton des stands, test de fumée) | stable (contenu statique) |
| Inscription — réinscription (inscrit l'an dernier ?) | `/inscription` (écran préalable) | `pages/RegistrationPage.jsx`, `Registration/ReinscriptionRecherche.jsx`, `services/inscription.js`, `utils/inscription/*` | `GET /registrations/status`, `GET /registrations/reinscription/configuration`, `POST /registrations/reinscription/recherche`, `POST /registrations` (`reinscription`) | Jest (logique, service, parcours, paiement) | nouveau — recette navigateur à faire |
| Inscription — photo d'identité (facultative) | `/inscription` (étape 1, confirmation) | `Registration/PhotoInscription.jsx`, `utils/inscription/photo.js`, `StepPayment.jsx`, `StepConfirmation.jsx` | `POST /registrations` (`jeton_photo`, `reinscription.reprendre_photo`), `POST /registrations/photo` | Jest (logique, composant, paiement, parcours) | nouveau — recette navigateur (téléphone) à faire |
| Inscription — identité | `/inscription` (étape 1) | `StepPersonalInfo.jsx` | — | `StepPersonalInfo.test.js` | téléphones saisis librement, normalisés à 10 chiffres |
| Inscription — informations de santé | étape 2 | `StepHealthInfo.jsx` | — | aucun | partiel (données sensibles en `localStorage`) |
| Inscription — choix du dortoir | étape 3 | `StepDormitory.jsx` | `GET /registrations/dortoirs` | aucun | partiel |
| Inscription — paiement Wave (2026-12-14) | étape 4 | `StepPayment.jsx`, `services/paiementWave.js` | `POST /registrations` (→ `jeton_paiement`), `POST /paiements/wave/sessions`, `GET /paiements/wave/statut` | `StepPayment.test.js`, `paiementWave.test.js` | nouveau : plus d'envoi de reçu ; « Terminer l'inscription » grisé tant que l'API n'a pas renvoyé « paye » (hook `hooks/usePaiementWave.js`) ; recette navigateur (téléphone, vrai Wave) à faire |
| Retour de paiement Wave | `/paiement/retour?j=…[&echec=1]` | `pages/PaiementRetourPage.jsx` | `GET /paiements/wave/statut`, `POST /paiements/wave/sessions` (relance) | `PaiementRetourPage.test.js` | nouveau |
| Reprise du paiement d'une inscription | `/inscription/paiement?j=…` (lien renvoyé par l'administration) | `pages/InscriptionPaiementPage.jsx` | `GET /paiements/wave/statut`, `POST /paiements/wave/sessions` | `InscriptionPaiementPage.test.js` | nouveau |
| Reprise du paiement d'un stand | `/stands/paiement?j=…` (lien renvoyé par l'organisation) | `pages/StandPaiementPage.jsx` | `GET /stands/paiement`, `POST /paiements/wave/sessions` | `StandPaiementPage.test.js` | nouveau |
| Inscription — confirmation et reçu v2 (lot 7) | étape 5 | `StepConfirmation.jsx`, `PDFGenerator.jsx`, `utils/recu.js` | — (QR généré localement) | `PDFGenerator.test.js`, `utils/recu.test.js` | reçu v2 : sans données de santé, statut de paiement honnête ; rendu PDF à valider visuellement |
| Inscription des visiteurs | `/visiteurs` | `VisitorRegistrationPage.jsx` | `POST /visiteurs` | Jest (validation, envoi, erreurs) | refait le 2026-12-15 |
| Avis | `/avis` | `FeedbackPage.jsx` | `POST /feedback` | Jest (validation par question, envoi) | refait le 2026-12-15 |
| Page introuvable et page d'erreur | `*` | `pages/PageIntrouvable.jsx` | — | Jest (routage) | nouveau (2026-12-15) |
| Confirmation avant de quitter une inscription commencée | `/inscription` | `Commun/ConfirmationSortie.jsx`, `RegistrationPage.jsx` | — | Jest (parcours) | nouveau (2026-12-15) |
| Recensement des membres du CO (lien diffusé aux membres, sans lien public) | `/recensement-co` | `pages/RecensementCoPage.jsx`, `components/RecensementCo/*`, `services/recensementCo.js`, `utils/recensementCo/*` | `GET /co/configuration`, `POST /co/identification`, `POST /co/fiche`, `POST /co/photo` | Jest (logique, service, parcours) | nouveau — recette navigateur à faire |
| Réservation de stand (exposants ; bouton du menu, section « Exposez au séminaire » et pied de page de l'accueil) | `/stands` | `pages/StandsPage.jsx`, `services/stands.js`, `utils/stands/validation.js`, `utils/stands/logo.js`, `utils/stands/textes.js` (règlement, consentement), `utils/stands/offres.js` (offres de l'accueil), `components/Landing/StandsSection.jsx` (champ photo `PhotoField`, composants et styles du recensement CO) | `GET /stands/configuration`, `POST /stands` (→ `jeton_paiement`), `POST /stands/logo`, `POST /paiements/wave/sessions`, `GET /paiements/wave/statut` | Jest (validation, textes, logo, parcours en deux étapes, paiement Wave à l'envoi, accueil) | nouveau — offres à prix fixe et règlement (2026-12-07) ; paiement Wave avant envoi, « Envoyer ma demande » grisé jusqu'au paiement (2026-12-14) ; fermé tant que `STANDS_OPEN=false` ; consentement v2 à valider ; recette navigateur sur staging à faire |

Comportement attendu côté API lorsque les inscriptions sont closes (`REGISTRATIONS_OPEN=false`) : refus de
`POST /registrations` pour le public — affichage côté site **à vérifier** (`GET /registrations/status` n'est pas
appelé par le site).
