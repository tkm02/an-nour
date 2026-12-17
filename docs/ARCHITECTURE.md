# Architecture — An-Nour site public

> Architecture **constatée** (2026-11-19). Vue des 4 applications : dépôt Backend, `docs/SYSTEME_GLOBAL.md`.

## 1. Arborescence
```
public/index.html            # gabarit (titre de l'édition, lang="fr", image de partage)
src/
├── index.js                 # createBrowserRouter : routes enfants de App, page 404 (`*`) et page d'erreur (errorElement)
├── App.js                   # mise en page : <Outlet />
├── pages/                   # une page par route (+ CSS), PageIntrouvable
├── components/
│   ├── Commun/              # EntetePublic, Icone, Telephones, ConfirmationSortie (voir DESIGN_SYSTEM §4)
│   ├── Landing/             # Hero, ProgramSection, PricingSection, StandsSection, FAQ
│   ├── Registration/        # StepPersonalInfo, StepHealthInfo, StepDormitory, StepPayment, StepConfirmation
│   └── PDFGenerator.jsx     # PDF de confirmation (jspdf)
├── services/api.js          # createVisitor, createFeedback (+ fonctions inutilisées getRegistrations, update…)
└── images/                  # logos
```

## 2. Parcours d'inscription
```
StepPersonalInfo → StepHealthInfo → StepDormitory ──GET /api/v1/registrations/dortoirs──► API
      │                                   │
      └──── état local + localStorage("an-nour-registration") ◄────┘
StepPayment (« Payer avec Wave ») : POST /api/v1/registrations (en attente, → jeton_paiement)
            └─POST /api/v1/paiements/wave/sessions → onglet Wave (wave_launch_url)
            └─GET /api/v1/paiements/wave/statut (toutes les 4 s) → confirmation seulement si « paye »
Wave → /paiement/retour?j=… (PaiementRetourPage : lecture du statut, relance en cas d'échec ; une fois payé, signal à
  l'onglet du formulaire par BroadcastChannel et fermeture si cet onglet répond — hooks/useReponseRetourWave.js)
StepConfirmation : lecture du localStorage → PDF (jspdf) → effacement du localStorage
```
Visiteurs : `POST /api/v1/visiteurs` ; avis : `POST /api/v1/feedback` (routes publiques limitées en débit par l'API).

Édition : au chargement, `src/services/edition.js` applique les dernières valeurs connues (`localStorage`) puis
`GET /api/v1/editions/affichage` ; `useEdition` (`src/edition.js`) redessine les pages. API injoignable : valeurs du code.

## 3. Configuration
`REACT_APP_API_URL` = URL de base **sans** `/api/v1` (les composants ajoutent `/api/v1/...`), lue **uniquement** par
`src/config.js` (`API_URL`) : obligatoire en production (erreur explicite au chargement sinon, aucun repli), repli
sur `http://localhost:8000` en développement et en test (P-19).

## 4. Points d'attention
- Les fonctions `createRegistration`, `getRegistrations`, `getRegistration`, `updateRegistration`,
  `deleteRegistration` de `services/api.js` appellent `/registrations` **sans** `/api/v1` et ne sont importées nulle
  part (code mort).
- `tesseract.js`, `scribe.js-ocr`, le SDK serveur `cloudinary` et `@cloudinary/*`, sans usage dans `src/`, ont été
  retirés ; `@testing-library/*` est en `devDependencies` (P-08, vague 3, 2026-11-29). L'envoi de reçus a été
  supprimé le 2026-12-14 (paiement Wave par l'API) , puis `utils/cloudinaryUpload.js` et
  les variables `REACT_APP_CLOUDINARY_*` le 2026-12-15.
- Outil de build CRA non maintenu. Décisions existantes : `adr/0001-etat-initial-et-choix-existants.md`.
