# An-Nour — site public d'inscription

Site public du Séminaire Islamique et Managérial An-Nour : présentation, inscription des séminaristes (5 étapes,
reçu de paiement vérifié par l'API), inscription des visiteurs et avis.

- Démarrer : `CONTRIBUTING.md` (installation, workflow) et `CLAUDE.md` (commandes, carte du code, règles).
- Référence : `docs/` (architecture, fonctionnalités, sécurité, tests, déploiement, design system, dette technique) ;
  historique : `CHANGELOG.md`.
- Vue d'ensemble des 4 applications An-Nour : dépôt Backend (`ym-0-bm/An-Nour-Backend`), `docs/SYSTEME_GLOBAL.md`.

## Commandes

```bash
npm ci                                            # installation stricte (lockfile)
cp .env.example .env                              # puis renseigner les valeurs (REACT_APP_API_URL sans /api/v1)
npm start                                         # http://localhost:3000
CI=true npx react-scripts test --watchAll=false   # tests
npm run build                                     # build de production (ESLint inclus) → build/
```

Outillage : Create React App (`react-scripts` 5.0.1) ; documentation d'origine : https://create-react-app.dev/.
