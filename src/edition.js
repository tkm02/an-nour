// src/edition.js
// Source unique des informations de l'édition affichées par le site (P-29) : accueil, inscription, confirmation et
// PDF. À mettre à jour à chaque nouvelle édition (ainsi que le titre de public/index.html et public/manifest.json).
// Les textes de consentement validés (photo, santé, recensement CO) ne lisent PAS ces constantes : leur texte est
// versionné côté API et ne doit pas changer sans nouvelle version.

export const EDITION = {
  numero: "8.0",
  nom: "An-Nour 8.0",
  annee: 2026,
  theme: "Le transfert entre générations à l’épreuve du temps",
  sousTheme: "Pérenniser l’héritage de l’AEEMCI",
  lieu: "Bingerville",
  // Ouverture : mercredi 23 décembre 2026 à 14 h 00, heure de Côte d'Ivoire (= UTC)
  ouverture: "2026-12-23T14:00:00Z",
  jours: "23-29",
  mois: "Décembre",
  periodeLongue: "Du mercredi 23 au mardi 29 Décembre 2026",
  arrivee: "Mercredi 23 Décembre à partir de 14h00",
};

/** « 23-29 Décembre 2026 » */
export const periodeCourte = (edition = EDITION) => `${edition.jours} ${edition.mois} ${edition.annee}`;

/** Texte sans diacritiques, pour les polices standard du PDF (jsPDF) qui n'affichent pas tous les accents. */
export const sansAccents = (texte) => texte.normalize("NFD").replace(/[̀-ͯ]/g, "");
