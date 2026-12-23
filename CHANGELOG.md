# Changelog — An-Nour site public

Toutes les évolutions notables de ce dépôt sont consignées ici.
Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) · versions : [SemVer](https://semver.org/lang/fr/).

## [Non publié]
### Modifié — inscription retrouvée au lieu d'un doublon (2026-12-23)
- Étape Paiement : quand l'API reprend l'inscription en attente du même séminariste (formulaire recommencé avant le
  paiement, réponse `reprise: true`), le message annonce « Nous avons retrouvé votre inscription en cours » avec le
  même matricule, au lieu d'une nouvelle inscription. Contrat : dépôt Backend, `docs/features/doublons-inscriptions.md`.
  **Mise en production : après l'API** (sans l'API, le site fonctionne comme avant).

### Tests — dette technique, lot 5 (2026-12-22)
- Caractérisation de l'enchaînement des étapes de l'inscription (`RegistrationPage.parcours.test.js`) : dortoir
  Pépinière attribué selon le sexe (5 à 11 ans, étape Dortoir sautée), étape Dortoir à partir de 12 ans, retours en
  arrière, données et consentement santé transmis au paiement, confirmation avec le montant payé (P-05).

### Modifié — consentement du recensement CO, version 2 (2026-12-22, dette B-52 de l'API)
- « En savoir plus sur l'utilisation de vos données » affiche le texte de la version renvoyée par l'API :
  `2026-11-co-v2` (accès aux données de santé de la commission Santé et de l'administration, conservation jusqu'à la
  clôture de l'édition suivante) ou, tant que l'API n'est pas mise à jour, le texte `2026-11-co-v1`. L'ordre de
  déploiement du site et de l'API est donc indifférent.

### Ajouté — logo de l'exposant sur le reçu de stand (2026-12-17)
- Reçu de paiement produit depuis le formulaire : le logo envoyé avec la demande est imprimé en entier dans un cadre à
  droite (nom de l'entreprise resserré). Sans logo, ou si son envoi a échoué, reçu inchangé. La page de retour Wave
  produit toujours le reçu sans logo (l'API ne renvoie pas le logo).
### Corrigé — reçus et retour après le paiement Wave (2026-12-17)
- Reçu d'inscription sans photo : avatar gris selon le sexe (homme, femme voilée) dans le cadre photo, au lieu du
  seul texte « Photo d'identité » (fichiers `public/avatars/`, copies de ceux du back-office) ; repli sur le texte si
  l'image ne se charge pas, chargement d'image limité à 8 s.
- Après le paiement, l'onglet de l'inscription passe seul à « Inscription confirmée » et au téléchargement du reçu ;
  le bouton « Terminer l'inscription » disparaît. Même chose pour les stands (« Envoyer ma demande » retiré).
- Page de retour Wave (nouvel onglet) : elle prévient l'onglet du formulaire de la même référence (BroadcastChannel,
  sans jeton ni donnée personnelle) et se ferme s'il répond, ce qui ramène à cet onglet ; sinon elle reste ouverte
  avec ses consignes.
- Avertissement avant de quitter sans avoir téléchargé le reçu (écran « Inscription confirmée », écran final des
  stands, page de retour Wave d'un stand) : message du navigateur à la fermeture ou au rechargement de l'onglet,
  fenêtre « Quitter sans votre reçu ? » (matricule ou référence rappelés) pour les liens du site, le bouton Précédent,
  « Inscrire une autre personne » et « Faire une autre demande ». Hook commun `hooks/useAvertissementSortie.js`.
### Ajouté — reçu de paiement des stands (2026-12-17)
- Reçu PDF (référence, entreprise, offre, montant, exposants ou stands attribués, statut de la demande) depuis
  l'écran final du formulaire et depuis la page de retour Wave (`GET /stands/paiement`, sans coordonnées).

### Modifié — formulaires à la charte, accueil inchangé (2026-12-16, à déployer après l'API)
- Inscription, stands, paiement, recensement CO, visiteurs et avis : charte commune, logo, corrections de saisie ; page
  404 et page d'erreur en français.
- Santé : description obligatoire si une allergie ou un antécédent est coché.
- Paramètres de l'édition lus depuis l'API (`services/edition.js`), valeurs du code en repli ; téléphones à jour.
- Accueil : style actuel conservé (`pages/accueil-actuel.css`, provisoire) ; seule l'écriture des dates change.

### Ajouté — expiration des inscriptions impayées (2026-12-15, à déployer après l'API)
- Étape Paiement : date limite affichée après l'enregistrement, si l'API applique la règle des 5 jours.
- Pages de paiement : message de l'API affiché quand un paiement en retard trouve le dortoir complet.

### Sécurité — en-têtes et dépendances (revue du 2026-12-15, lot C)
- `vercel.json` : Content-Security-Policy (aucun script d'un autre domaine), anti-cadre, `nosniff`,
  Referrer-Policy et Permissions-Policy.
- `npm audit fix` sans rupture ; les alertes restantes viennent des outils de build de `react-scripts`.
- Retrait de `utils/cloudinaryUpload.js`, inutilisé depuis la fin de l'envoi des reçus, et de ses variables.

### Sécurité — anti-robot et reprise du paiement (revue du 2026-12-15, lot B, à déployer après l'API)
- Étape Paiement : `POST /registrations` envoie le jeton du formulaire (`hooks/useJetonFormulaire.js`, renouvelé une
  fois s'il est refusé) et un champ piège. L'API peut ensuite exiger le jeton (`INSCRIPTION_JETON_OBLIGATOIRE`).
- Nouvelle page `/inscription/paiement?j=…` : reprise du paiement d'une inscription par le lien renvoyé par
  l'administration (matricule et montant seulement).

### Modifié — paiement Wave en ligne (2026-12-14)
- Étape Paiement : bouton « Payer avec Wave ». L'inscription est enregistrée (en attente de paiement), la page Wave
  s'ouvre dans un nouvel onglet et l'étape interroge l'API. Le bouton « Terminer l'inscription » reste **grisé**
  tant que l'API n'a pas renvoyé le statut « paye » (webhook Wave ou relecture de la session). Montant fixé par l'API.
- Stands : le paiement Wave se fait **à l'envoi du formulaire, avant la validation** par l'organisation (hook commun
  `hooks/usePaiementWave.js`). « Payer X FCFA avec Wave » crée la demande puis ouvre Wave ; « Envoyer ma demande »
  reste grisé jusqu'au paiement confirmé. Demande non retenue : remboursement annoncé.
- Nouvelles pages `/paiement/retour` (retour de Wave : statut, relance en cas d'échec) et `/stands/paiement`
  (reprise du paiement d'une demande de stand par le lien renvoyé par l'organisation).
- Textes FAQ, stands et confirmation mis à jour.

### Supprimé — envoi de la capture du reçu (2026-12-14)
- Plus d'upload du reçu ni de `POST /registrations/verify-receipt` (`verifierRecu` retiré de `services/api.js`).

### Modifié — reçu d'inscription v2 (lot 7, 2026-12-14)
- Nouveau reçu PDF (`PDFGenerator.jsx`, règles `utils/recu.js`) : charte commune (bleu, sarcelle, vert anis), QR plus
  grand avec légende, matricule, statut de paiement **honnête** (« vérifié » seulement si l'API l'indique ; sinon
  « preuve de paiement reçue, vérification en cours » ou « en attente »), photo d'identité si elle a été envoyée,
  séjour et mode d'emploi en 3 étapes. **Plus aucune donnée de santé** sur le reçu (document qui circule).
- QR code généré **dans le navigateur** (dépendance `qrcode` ^1.5.4, déjà utilisée par le back-office) : le matricule
  n'est plus envoyé à `api.qrserver.com` (P-21 résolu). Contenu du QR inchangé (matricule seul).
- Bouton « Télécharger mon reçu (PDF) » ; message d'erreur si la génération échoue.

### Modifié — stands : offres, exposants et règlement (2026-12-07, à déployer après l'API)
- Fiche `/stands` en deux étapes. **Fiche** : choix de l'offre (Petit stand à 15 000 FCFA, Grand stand à 25 000 FCFA,
  offres et prix lus dans la configuration de l'API), nom, prénoms et sexe du titulaire, puis du second exposant pour
  le grand stand ; plus de nombre de stands ni d'accompagnants. **Règlement et envoi** : rappel de la demande,
  règlement des exposants affiché en entier (version `2026-12-reglement-v1`, limite des gérants à l'article 5), case
  d'acceptation et consentement obligatoires. Paiement après validation, annoncé sur la fiche et à la confirmation.
- Textes et versions : `src/utils/stands/textes.js`. La version envoyée est celle du texte affiché (409 de l'API s'il
  a changé). Consentement en version `2026-12-stands-v2`, **à valider** (logement, diplômes, second exposant).
- Accueil : la section « Exposez au séminaire » présente les deux offres avec leur prix
  (`src/utils/stands/offres.js`, **à modifier avec les prix de l'API**).
- **Incompatible avec l'API actuelle** : déployer d'abord l'API (Backend, branche `feature/stands-offres`).

### Modifié — stands : logo avec aperçu, accès depuis l'accueil (2026-12-05)
- Fiche `/stands` : le logo utilise le champ photo du recensement CO (`PhotoField`). L'exposant voit son logo entier
  sur fond blanc, comme sur le badge, et peut le changer ou le retirer. Le logo est compressé dans le navigateur
  (`utils/stands/logo.js`, JPEG, métadonnées supprimées), et l'envoi est bloqué pendant cette préparation. Le fichier
  choisi peut peser jusqu'à 25 Mo ; l'API reçoit au plus 5 Mo.
- `PhotoField` : options facultatives `id`, `textes`, `ajustement` (`contain`), `vide` et `preparer`. Sans ces
  options, le recensement CO et l'inscription gardent le même comportement.
- Accueil : bouton « Réserver un stand » dans le menu (contour, à côté de « S'inscrire »), qui ouvre `/stands`.
  Nouvelle section « Exposez au séminaire » (`#stands`, entre Tarif et FAQ), sans tarif.
- Menu : il se replie jusqu'à 1099 px au lieu de 968 px, sinon le logo « AN-NOUR » passait sur deux lignes. Le menu
  mobile défile s'il dépasse la hauteur de l'écran.

### Ajouté — réservation de stand (lot 6, 2026-12-04)
- Page `/stands` « Fiche de réservation de stand » : nom et prénoms, entreprise / activité, domaine (liste, précision
  pour « Autre »), téléphone / WhatsApp, email (facultatif), nombre de stands, personnes accompagnant le titulaire,
  description, besoin en électricité, logo facultatif (envoyé à l'API après la demande), consentement. Référence de
  demande affichée ; aucun tarif (confirmés par l'organisation). Lien « Réserver un stand » en pied de page.
- Formulaire fermé tant que l'API ne l'ouvre pas (`STANDS_OPEN`) ; champ piège, jeton de formulaire, messages
  d'erreur du recensement CO (doublon de téléphone, formulaire expiré, limitation). **Texte de consentement à valider.**
- `services/recensementCo.js` : la fonction de requête est exportée pour être partagée.

### Ajouté — consentement santé (TAF lot 4, 2026-11-28)
- Inscription et réinscription : case de consentement obligatoire à l'étape santé dès qu'une allergie ou un
  antécédent est déclaré (y compris pré-rempli depuis l'an dernier), accord du parent ou tuteur pour un mineur ;
  `healthInfo.consentementSante` envoyé à l'API (texte version `2026-11-sante-v1`, validé le 2026-11-28).
- Déployable **avant** l'API : l'API actuelle ignore ce champ ; l'API du lot 4 refuse (422) une donnée de santé
  sans consentement.
- Revue de sécurité des lots 3-4 (2026-11-28) : un retour à « RAS / Néant » décoche le consentement (il ne
  réapparaît plus déjà coché pour une autre information) et le consentement n'est envoyé qu'avec une donnée de santé
  déclarée. `docs/SECURITY.md` : stockage de la santé mis à jour (P-S4 résolu au lot 2).

### Documentation
- Recensement CO : texte d'information et de consentement validé le 2026-11-27 (version `2026-11-co-v1`,
  inchangée) ; mention « À VALIDER » retirée du commentaire de `StepRecapitulatif.jsx`, texte affiché identique.
- Domaine de production `https://annour.ci` (`www` redirigé) : `docs/ENVIRONMENTS.md` ; aucune adresse en dur dans le
  code. L'origine doit être ajoutée à `CORS_ORIGINS` de l'API (procédure : Backend `docs/DEPLOYMENT.md` §6).

### Modifié
- Recensement CO (branche `feature/co-qualites-par-commission`, 2026-11-24) : surtitre « Séminaire An-Nour 8.0 —
  An-Nour 2026 » agrandi ; qualités proposées selon la commission (`qualites_par_commission` de l'API : Comité
  Managérial → Manager Général / Manager Général Adjoint ; Secrétaire Régional, Président de Sous-Comité,
  Superviseur → champ « Qualité » masqué, `qualite: null` envoyé, ligne absente du récapitulatif) ; qualité remise à
  choisir quand la commission change ; sur grand écran, libellés, aides, champs et erreurs alignés d'une colonne à
  l'autre (CSS `subgrid`, plus de décalage Commission / Qualité). **Nécessite le backend
  `feature/co-qualites-par-commission` déployé AVANT ce site.**

### Sécurité
- Recensement CO (branche `fix/recensement-co-securite`, revue du 2026-11-23) : le champ piège anti-robot rempli à
  l'étape 1 est transmis à l'identification du parcours « non » (il partait toujours vide) ; santé non réaffichée
  par l'API au-delà de 3 lectures (`sante_masquee`) expliquée à l'étape 2 et au récapitulatif.
  **Nécessite le backend `fix/recensement-co-securite` (et la PR #9) déployé AVANT ce site** : le site n'envoie plus
  `date_naissance`, exigée par les versions antérieures de l'API.

### Corrigé
- Tests (P-01) : suite Jest exécutable (`moduleNameMapper` pour `react-router/dom`, `TextEncoder` fourni en test),
  test gabarit CRA remplacé par un test de fumée du routage ; tests bloquants en CI (`continue-on-error` retiré).
- Sécurité (P-16) : l'étape Paiement ne journalise plus en console la charge d'inscription (identité, santé), la
  réponse de l'API ni les erreurs axios qui les contiennent.
- Paiement (P-17) : une erreur de validation 422 (`detail` tableau) ou une erreur réseau à l'envoi final est
  traduite en message lisible en français (`src/utils/apiErrors.js`) au lieu d'être rendue telle quelle.
- Paiement (P-23) : l'échec de l'envoi final de l'inscription est affiché quel que soit l'état de l'étape, avec un
  bouton « Réessayer » qui relance l'envoi sans redemander de paiement.
- Accessibilité (P-25) : cartes dortoir, étoiles et échelle de la page Avis utilisables au clavier (radios natifs
  nommés, masqués visuellement) ; champ du reçu atteignable au clavier ; contour de focus visible.
- Configuration (P-19) : URL de l'API lue par un module unique (`src/config.js`) ; plus de repli silencieux sur l'API
  de production : erreur explicite si `REACT_APP_API_URL` manque au build de production, repli sur
  `http://localhost:8000` en développement et en test. Journal de l'URL au chargement de l'étape Dortoir retiré.
- Recensement CO : passer de « Oui » à « Non » après une erreur du serveur ne bloque plus « Continuer » ; focus et
  annonce de l'alerte « fiche déjà validée » dans le parcours « non » ; « Retour » inactif pendant la vérification ;
  saisie conservée en changeant de réponse (Oui ↔ Non) ; message « déjà envoyée » dans le parcours « non » ;
  libellés (« l'an passé », « Complétez votre fiche », exemple de téléphone, texte alternatif « avatar ») ; une
  ancienne sauvegarde « Nouveau membre / aucune » est reprise comme la réponse « Non ».
- Manifeste PWA : icônes `logo192.png` / `logo512.png` absentes (erreur « Download error or resource isn't a valid
  image ») — icônes carrées générées depuis `ANNOUR_LOGO.png`, entrée `image/x-icon` erronée retirée.

### Modifié
- Recensement CO (branche `fix/recensement-co-retours`) : l'étape 1 commence par « Étiez-vous membre du comité
  d'organisation l'an passé ? » — oui : nom, prénoms, téléphone et commission de l'an passé (option « Nouveau
  membre / aucune » retirée) pour retrouver la fiche ; non : fiche vide, l'identification est envoyée au passage au
  récapitulatif. Champ date de naissance retiré (identification, fiche, récapitulatif).
- Recensement CO : photo par défaut = avatars `avatar-homme-transparent.png` / `avatar-femme-transparent.png`
  (`public/`) au lieu des silhouettes dessinées (silhouette neutre conservée sans sexe choisi) ; mention « Il servira
  à créer votre compte… » retirée de l'aide du champ e-mail.

### Ajouté
- Photo d'identité facultative à l'étape « Informations » de l'inscription et de la réinscription (2026-11-27) :
  champ photo du recensement réutilisé (compression, silhouette), photo de l'an dernier affichée et reprise par
  défaut en réinscription, consentement obligatoire dès qu'une photo est retenue (texte validé le 2026-11-27), envoi après
  la création de l'inscription (`POST /registrations/photo`) ; un échec de la photo n'empêche pas la confirmation,
  qui propose « Réessayer » (30 min) ou la prise à l'accueil.
- Réinscription des séminaristes de l'édition précédente (`/inscription`) : question préalable « Étiez-vous
  inscrit(e) à l'édition précédente ? », recherche (nom, prénom, téléphone, matricule facultatif) avec champ
  piège et jeton de formulaire, pré-remplissage des étapes existantes (santé comprise) si l'inscription est
  retrouvée, écran « déjà inscrit(e) », `reinscription: {jeton}` envoyé dans `POST /registrations` (jeton
  renouvelé automatiquement s'il a expiré pendant le paiement) ; date de clôture affichée depuis
  `GET /registrations/status` et écran « inscriptions closes ».
- Recensement des membres du CO : formulaire public `/recensement-co` en 3 étapes (identification, vérification /
  saisie, récapitulatif + consentement), API `/api/v1/co/*`, photo facultative compressée dans le navigateur,
  silhouette `IdPhotoPlaceholder`, progression conservée dans l'onglet (`sessionStorage`, sans date de naissance,
  téléphone, santé ni jetons), contact d'aide facultatif `REACT_APP_RECENSEMENT_CONTACT`, et tests (logique pure,
  service, parcours de la page). Aucun lien depuis la page d'accueil.
- Sécurité du cadre (revues du 2026-11-19) : hook `PreToolUse` de protection des secrets, permissions de l'assistant
  resserrées (`git branch`, `git diff --no-index`, exports, réécritures), CI durcie (SHA-256 de gitleaks épinglé,
  `persist-credentials: false`, expressions via `env:`, repli si le commit précédent est introuvable).
- Script `prepare` tolérant (`.husky/install.mjs`) : ignoré en CI, en production et sans devDependencies.
- CI : Node 22, `npm ci`, scan des secrets gitleaks (`.gitleaks.toml`), audit npm en rapport, contrôles sur `mDev`,
  action Vercel épinglée par SHA, déploiement après le scan et sous l'environnement GitHub `production`.
- Règles de collaboration : `.claude/settings.json` (permissions partagées de l'assistant), modèles de PR et
  d'issues, `CODEOWNERS`, hook pré-commit Husky + lint-staged (ESLint sur les fichiers indexés, gitleaks si installé).
- Agents spécialisés (`.claude/agents/`) et commandes partagées du workflow (`.claude/commands/`).
- Documentation de référence du projet existant : `CLAUDE.md`, `CONTRIBUTING.md`, `CHANGELOG.md` et `docs/`
  (architecture, conventions, fonctionnalités, sécurité, tests, environnements, déploiement, exploitation,
  design system, lignes directrices UX, dette technique, audit initial, ADR, modèles).
- `README.md` : section de présentation du projet (le guide Create React App est conservé).
### Corrigé
- Pépinière (P-30) : sélection automatique du dortoir par code (`PEPINIERE-G` / `PEPINIERE-F`).
- Étape Paiement : envoi final protégé contre le double clic ; « déjà inscrit(e) » (409) et session de
  réinscription expirée affichés dans le message d'échec de l'envoi (P-23, avec « Réessayer ») ; journalisation
  console de débogage retirée de `StepDormitory.jsx`.
- Réinscription : avertissement si le nom ou le prénom de l'inscription retrouvée est modifié (vérification par
  l'administration) ; téléphone de recherche limité au numéro national à 10 chiffres.
### Sécurité
- Inscription en cours : `sessionStorage` (onglet) au lieu de `localStorage` (ancienne clé supprimée au
  chargement), sans données de santé ni jeton de réinscription ; santé lue en mémoire pour l'envoi et la
  confirmation (P-06).
- `.env.example` : valeurs réelles (Cloudinary, URL de l'API) remplacées par des marqueurs ; variables documentées.

## [0.1.0] — état au 2026-11-19
Version de `package.json` (`an-nour25`) au moment de la mise en place du cadre de travail (aucun tag Git n'existait).
Fonctionnalités existantes : voir `docs/FEATURES.md`.
