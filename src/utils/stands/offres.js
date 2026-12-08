// src/utils/stands/offres.js
// Offres de stand affichées sur l'accueil (section « Exposez au séminaire »), qui ne consulte pas l'API. La fiche
// /stands affiche, elle, les offres renvoyées par l'API (GET /stands/configuration), qui fixe aussi le prix enregistré.
// Source : Backend, OFFRES dans app/models/stands_schemas.py. Un changement de prix se fait AUX DEUX ENDROITS.

export const OFFRES_ACCUEIL = [
  {
    code: "petit",
    libelle: "Petit stand",
    prix: 15000,
    nb_exposants: 1,
    gerants_max: 2,
    inclus: [
      "1 petit stand d'exposition",
      "1 badge exposant (vendeur)",
      "La restauration de l'exposant",
      "Le logement de l'exposant",
      "1 diplôme de participation",
    ],
  },
  {
    code: "grand",
    libelle: "Grand stand",
    prix: 25000,
    nb_exposants: 2,
    gerants_max: 3,
    inclus: [
      "1 stand d'exposition",
      "2 badges exposants (vendeurs)",
      "La restauration des 2 exposants",
      "Le logement des 2 exposants",
      "2 diplômes de participation",
    ],
  },
];

/** 15000 → « 15 000 » (espace insécable fine, comme l'affichage des tarifs du site). */
export const formaterPrix = (prix) =>
  Number.isFinite(prix) ? String(Math.round(prix)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") : "";
