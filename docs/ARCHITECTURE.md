# Architecture — An-Nour site public

> Architecture **constatée** (2026-11-19). Vue des 4 applications : dépôt Backend, `docs/SYSTEME_GLOBAL.md`.

## 1. Arborescence
```
public/index.html            # gabarit CRA (titre « AN-NOUR2025 », lang="en")
src/
├── index.js                 # createBrowserRouter : / · /inscription · /visiteurs · /avis (enfants de App)
├── App.js                   # mise en page : <Outlet />
├── pages/                   # LandingPage, RegistrationPage, VisitorRegistrationPage, FeedbackPage (+ CSS)
├── components/
│   ├── Landing/             # Hero, ProgramSection, PricingSection, FAQ
│   ├── Registration/        # Stepper + StepPersonalInfo, StepHealthInfo, StepDormitory, StepPayment, StepConfirmation
│   ├── PDFGenerator.jsx     # PDF de confirmation (jspdf)
│   └── ReviewSummary.jsx
├── services/api.js          # createVisitor, createFeedback (+ fonctions inutilisées getRegistrations, update…)
├── utils/cloudinaryUpload.js# upload non signé vers Cloudinary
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
Wave → /paiement/retour?j=… (PaiementRetourPage : lecture du statut, relance en cas d'échec)
StepConfirmation : lecture du localStorage → PDF (jspdf) → effacement du localStorage
```
Visiteurs : `POST /api/v1/visiteurs` ; avis : `POST /api/v1/feedback` (routes publiques limitées en débit par l'API).

## 3. Configuration
`REACT_APP_API_URL` = URL de base **sans** `/api/v1` (les composants ajoutent `/api/v1/...`), lue **uniquement** par
`src/config.js` (`API_URL`) : obligatoire en production (erreur explicite au chargement sinon, aucun repli), repli
sur `http://localhost:8000` en développement et en test (P-19). `REACT_APP_CLOUDINARY_CLOUD_NAME`, `REACT_APP_CLOUDINARY_UPLOAD_PRESET`.

## 4. Points d'attention
- Les fonctions `createRegistration`, `getRegistrations`, `getRegistration`, `updateRegistration`,
  `deleteRegistration` de `services/api.js` appellent `/registrations` **sans** `/api/v1` et ne sont importées nulle
  part (code mort).
- `tesseract.js`, `scribe.js-ocr`, le SDK serveur `cloudinary` et `@cloudinary/*`, sans usage dans `src/`, ont été
  retirés ; `@testing-library/*` est en `devDependencies` (P-08, vague 3, 2026-11-29). L'envoi de reçus a été
  supprimé le 2026-12-14 (paiement Wave par l'API) : `utils/cloudinaryUpload.js` n'est plus utilisé (retrait à
  faire avec les variables `REACT_APP_CLOUDINARY_*`, voir `TECH_DEBT.md`).
- Outil de build CRA non maintenu. Décisions existantes : `adr/0001-etat-initial-et-choix-existants.md`.
