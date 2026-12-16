// src/edition.js
// Source unique des informations de l'édition affichées par le site (P-29) : accueil, inscription, confirmation et
// PDF. Depuis le 2026-12-15, le super_admin modifie ces valeurs dans le back-office (« Paramètres de l'édition ») :
// src/services/edition.js lit l'API au chargement et les applique ici. Les valeurs ci-dessous restent le repli.
// À mettre à jour à chaque nouvelle édition, ainsi que public/index.html, public/manifest.json, l'affiche
// src/images/affiche-annour-8.jpg et l'aperçu de partage public/partage-annour.png.
// Les textes de consentement validés (photo, santé, recensement CO) ne lisent PAS ces constantes : leur texte est
// versionné côté API et ne doit pas changer sans nouvelle version.

import { useSyncExternalStore } from "react";

export const EDITION = {
  numero: "8.0",
  nom: "An-Nour 8.0",
  libelle: "8ème édition",
  nomOfficiel: "Séminaire Intercommunal de Formation Islamique et Managériale",
  annee: 2026,
  theme: "Le transfert entre générations à l’épreuve du temps",
  sousTheme: "Pérenniser l’héritage de l’AEEMCI",
  lieu: "Bingerville",
  // Ouverture : mercredi 23 décembre 2026 à 14 h 00, heure de Côte d'Ivoire (= UTC)
  ouverture: "2026-12-23T14:00:00Z",
  // Découpage utilisé par l'accueil actuel seulement ; à retirer avec sa refonte
  jours: "23-29",
  mois: "Décembre",
  periode: "23 au 29 décembre 2026",
  periodeLongue: "Du mercredi 23 au mardi 29 décembre 2026",
  arrivee: "Mercredi 23 décembre à partir de 14h00",
  // Du mercredi 23 au mardi 29 : 7 jours, 6 nuits
  nombreJours: 7,
  nombreNuits: 6,
  // Montant affiché ; le montant réellement demandé est celui de l'API (paiement Wave)
  tarif: 7000,
  organisation: "AEEMCI · Sous-comités Cocody I & Bingerville",
  // Numéros de l'organisation, dans l'ordre d'affichage
  telephones: ["01 42 08 05 37", "05 74 41 65 29", "07 87 94 49 73"],
  site: "annour.ci",
};

let version = 0;
const abonnes = new Set();

/** Nouveau rendu du composant quand les paramètres de l'édition changent ; les textes se lisent dans EDITION. */
export const useEdition = () =>
  useSyncExternalStore(
    (rappel) => {
      abonnes.add(rappel);
      return () => abonnes.delete(rappel);
    },
    () => version
  );

const grouper = (numero) => numero.replace(/\D/g, "").replace(/(\d{2})(?=\d)/g, "$1 ");

/**
 * Applique les paramètres de GET /editions/affichage. Ignorés pour une autre année que celle du site (affiche et
 * textes de l'édition en cours) ; une valeur absente garde la précédente. Seul le sous-thème peut être retiré.
 */
export const appliquerParametres = (p) => {
  if (!p || p.annee !== EDITION.annee) return false;
  const recues = {
    numero: p.numero,
    nom: p.numero && `An-Nour ${p.numero}`,
    libelle: p.libelle_affiche,
    nomOfficiel: p.nom_officiel,
    theme: p.theme,
    lieu: p.lieu,
    ouverture: p.date_debut && p.heure_arrivee && `${p.date_debut}T${p.heure_arrivee}:00Z`,
    periode: p.dates,
    periodeLongue: p.periode_longue,
    arrivee: p.arrivee,
    organisation: p.organisation,
    site: p.site,
  };
  Object.entries(recues).forEach(([cle, valeur]) => {
    if (typeof valeur === "string" && valeur.trim()) EDITION[cle] = valeur;
  });
  EDITION.sousTheme = p.sous_theme || "";
  if (p.nombre_jours > 0) {
    EDITION.nombreJours = p.nombre_jours;
    EDITION.nombreNuits = p.nombre_jours - 1;
  }
  if (Array.isArray(p.telephones) && p.telephones.length > 0) EDITION.telephones = p.telephones.map(grouper);
  version += 1;
  abonnes.forEach((rappel) => rappel());
  return true;
};

/** « 23 au 29 décembre 2026 » */
export const periodeCourte = (edition = EDITION) => edition.periode;

/** « 7 jours / 6 nuits » */
export const dureeSejour = (edition = EDITION) => `${edition.nombreJours} jours / ${edition.nombreNuits} nuits`;

/** Lien d'appel d'un numéro ivoirien affiché par groupes de deux chiffres : « tel:+2250142080537 » */
export const lienTelephone = (numero) => `tel:+225${numero.replace(/\D/g, "")}`;

/** Montant en FCFA avec espace insécable entre les milliers : « 7 000 » */
export const montant = (valeur) => String(valeur).replace(/\B(?=(\d{3})+$)/g, "\u00A0");

/** Texte sans diacritiques, pour les polices standard du PDF (jsPDF) qui n'affichent pas tous les accents. */
export const sansAccents = (texte) => texte.normalize("NFD").replace(/[̀-ͯ]/g, "");
