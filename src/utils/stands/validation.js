// src/utils/stands/validation.js
// Règles du formulaire de réservation de stand, alignées sur l'API (Backend, app/models/stands_schemas.py).
// L'API revalide tout : ces contrôles servent seulement à guider la saisie.

import { normaliserTelephone, validerTelephone } from "../commun/telephone";
import { VERSION_CONSENTEMENT, VERSION_REGLEMENT } from "./textes";

export const TYPES_LOGO = ["image/jpeg", "image/png", "image/webp"];
// Fichier choisi, avant compression dans le navigateur (utils/stands/logo.js) ; l'API reçoit au plus 5 Mo.
export const TAILLE_MAX_LOGO_ORIGINAL = 25 * 1024 * 1024;
export const DEBUT_DANGEREUX = /^\s*[=+\-@]/;

export const VALEURS_INITIALES = {
  offre: "",
  nom_prenoms: "",
  sexe: "",
  exposant2_nom_prenoms: "",
  exposant2_sexe: "",
  entreprise: "",
  domaine: "",
  domaine_precision: "",
  telephone: "",
  email: "",
  description: "",
  electricite: "",
  reglement_accepte: false,
  consentement: false,
};

export const CHAMPS = Object.keys(VALEURS_INITIALES);
/** Étape 2 (« Règlement et envoi ») ; tous les autres champs sont ceux de la fiche (étape 1). */
export const CHAMPS_ENGAGEMENTS = ["reglement_accepte", "consentement"];
export const CHAMPS_FICHE = CHAMPS.filter((c) => !CHAMPS_ENGAGEMENTS.includes(c));

/** Offre de la configuration de l'API correspondant au code choisi (null si inconnue). */
export const offreChoisie = (config, code) => (config?.offres || []).find((o) => o.code === code) || null;

/** Vrai si l'offre choisie compte un second exposant (grand stand). */
export const avecSecondExposant = (config, code) => (offreChoisie(config, code)?.nb_exposants || 1) > 1;

const LETTRE = /\p{L}/u;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const texte = (valeur, { min, max, libelle }) => {
  const v = String(valeur || "").trim();
  if (!v) return `${libelle} : champ obligatoire.`;
  if (v.length < min) return `${libelle} : ${min} caractères au moins.`;
  if (v.length > max) return `${libelle} : ${max} caractères au plus.`;
  if (DEBUT_DANGEREUX.test(v)) return `${libelle} : ne doit pas commencer par =, +, - ou @.`;
  return "";
};

const nomPrenoms = (valeur, libelle) => {
  const message = texte(valeur, { min: 2, max: 120, libelle });
  if (message) return message;
  return LETTRE.test(valeur) ? "" : `${libelle} : lettres attendues.`;
};

const SEXES = ["M", "F"];

/** Erreurs de la fiche (étape 1) par champ ({} si elle est valide). `config` : configuration de l'API (offres). */
export const validerFiche = (v, config = {}) => {
  const erreurs = {};
  const ajouter = (champ, message) => {
    if (message) erreurs[champ] = message;
  };

  if (!offreChoisie(config, v.offre)) erreurs.offre = "Choisissez une offre.";
  ajouter("nom_prenoms", nomPrenoms(v.nom_prenoms, "Nom et prénoms"));
  if (!SEXES.includes(v.sexe)) erreurs.sexe = "Indiquez votre sexe.";
  if (avecSecondExposant(config, v.offre)) {
    ajouter("exposant2_nom_prenoms", nomPrenoms(v.exposant2_nom_prenoms, "Nom et prénoms du second exposant"));
    if (!SEXES.includes(v.exposant2_sexe)) erreurs.exposant2_sexe = "Indiquez le sexe du second exposant.";
  }
  ajouter("entreprise", texte(v.entreprise, { min: 2, max: 80, libelle: "Entreprise / activité" }));
  if (!erreurs.entreprise && !LETTRE.test(v.entreprise)) erreurs.entreprise = "Entreprise / activité : lettres attendues.";
  if (!v.domaine) erreurs.domaine = "Choisissez un domaine d'activité.";
  if (v.domaine === "Autre") {
    ajouter("domaine_precision", texte(v.domaine_precision, { min: 2, max: 80, libelle: "Précision du domaine" }));
  }
  ajouter("telephone", validerTelephone(v.telephone));
  if (v.email && v.email.trim() && !EMAIL.test(v.email.trim())) erreurs.email = "Adresse email invalide.";
  ajouter("description", texte(v.description, { min: 10, max: 500, libelle: "Description" }));
  if (v.electricite !== "oui" && v.electricite !== "non") erreurs.electricite = "Indiquez si vous avez besoin d'électricité.";
  return erreurs;
};

/** Erreurs de l'étape 2 : règlement et consentement acceptés. */
export const validerEngagements = (v) => {
  const erreurs = {};
  if (!v.reglement_accepte) erreurs.reglement_accepte = "Vous devez accepter le règlement pour envoyer la demande.";
  if (!v.consentement) erreurs.consentement = "Votre accord est nécessaire pour envoyer la demande.";
  return erreurs;
};

/** Toutes les erreurs ({} si la demande peut être envoyée). */
export const validerDemande = (v, config = {}) => ({ ...validerFiche(v, config), ...validerEngagements(v) });

/**
 * Corps de POST /stands à partir des valeurs saisies (aucun champ inutile envoyé). Le prix n'est pas envoyé : l'API le
 * fixe d'après l'offre. Versions : celles des textes affichés (utils/stands/textes.js).
 */
export const construireCorps = (v, config, sitePiege = "") => {
  const second = avecSecondExposant(config, v.offre);
  return {
    offre: v.offre,
    nom_prenoms: v.nom_prenoms.trim(),
    sexe: v.sexe,
    exposant2_nom_prenoms: second ? v.exposant2_nom_prenoms.trim() : null,
    exposant2_sexe: second ? v.exposant2_sexe : null,
    entreprise: v.entreprise.trim(),
  domaine: v.domaine,
  domaine_precision: v.domaine === "Autre" ? v.domaine_precision.trim() : null,
    telephone: normaliserTelephone(v.telephone),
    email: v.email.trim() || null,
    description: v.description.trim(),
    electricite: v.electricite === "oui",
    consentement: Boolean(v.consentement),
    consentement_version: VERSION_CONSENTEMENT,
    reglement_accepte: Boolean(v.reglement_accepte),
    reglement_version: VERSION_REGLEMENT,
    jeton_formulaire: config.jeton_formulaire,
    site_web: sitePiege || null,
  };
};

/** Message d'erreur (ou "") pour le logo choisi, avant sa compression. */
export const verifierLogo = (fichier) => {
  if (!fichier) return "";
  if (!TYPES_LOGO.includes(fichier.type)) return "Format non accepté : JPEG, PNG ou WEBP.";
  if (fichier.size > TAILLE_MAX_LOGO_ORIGINAL) return "Logo trop lourd (25 Mo maximum avant compression).";
  return "";
};
