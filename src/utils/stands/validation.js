// src/utils/stands/validation.js
// Règles du formulaire de réservation de stand, alignées sur l'API (Backend, app/models/stands_schemas.py).
// L'API revalide tout : ces contrôles servent seulement à guider la saisie.

import { normaliserTelephone, validerTelephone } from "../commun/telephone";

export const TYPES_LOGO = ["image/jpeg", "image/png", "image/webp"];
// Fichier choisi, avant compression dans le navigateur (utils/stands/logo.js) ; l'API reçoit au plus 5 Mo.
export const TAILLE_MAX_LOGO_ORIGINAL = 25 * 1024 * 1024;
export const DEBUT_DANGEREUX = /^\s*[=+\-@]/;

export const VALEURS_INITIALES = {
  nom_prenoms: "",
  entreprise: "",
  domaine: "",
  domaine_precision: "",
  telephone: "",
  email: "",
  nb_stands: "1",
  nb_accompagnants: "0",
  description: "",
  electricite: "",
  consentement: false,
};

export const CHAMPS = Object.keys(VALEURS_INITIALES);

const LETTRE = /\p{L}/u;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const entier = (valeur) => (/^\d+$/.test(String(valeur).trim()) ? Number(valeur) : NaN);

const texte = (valeur, { min, max, libelle }) => {
  const v = String(valeur || "").trim();
  if (!v) return `${libelle} : champ obligatoire.`;
  if (v.length < min) return `${libelle} : ${min} caractères au moins.`;
  if (v.length > max) return `${libelle} : ${max} caractères au plus.`;
  if (DEBUT_DANGEREUX.test(v)) return `${libelle} : ne doit pas commencer par =, +, - ou @.`;
  return "";
};

/** Erreurs par champ ({} si le formulaire est valide). `config` : bornes renvoyées par l'API. */
export const validerDemande = (v, config = {}) => {
  const maxStands = config.nb_stands_max || 5;
  const maxAccompagnants = config.nb_accompagnants_max ?? 10;
  const erreurs = {};
  const ajouter = (champ, message) => {
    if (message) erreurs[champ] = message;
  };

  ajouter("nom_prenoms", texte(v.nom_prenoms, { min: 2, max: 120, libelle: "Nom et prénoms" }));
  if (!erreurs.nom_prenoms && !LETTRE.test(v.nom_prenoms)) erreurs.nom_prenoms = "Nom et prénoms : lettres attendues.";
  ajouter("entreprise", texte(v.entreprise, { min: 2, max: 80, libelle: "Entreprise / activité" }));
  if (!erreurs.entreprise && !LETTRE.test(v.entreprise)) erreurs.entreprise = "Entreprise / activité : lettres attendues.";
  if (!v.domaine) erreurs.domaine = "Choisissez un domaine d'activité.";
  if (v.domaine === "Autre") {
    ajouter("domaine_precision", texte(v.domaine_precision, { min: 2, max: 80, libelle: "Précision du domaine" }));
  }
  ajouter("telephone", validerTelephone(v.telephone));
  if (v.email && v.email.trim() && !EMAIL.test(v.email.trim())) erreurs.email = "Adresse email invalide.";
  const stands = entier(v.nb_stands);
  if (!(stands >= 1 && stands <= maxStands)) erreurs.nb_stands = `Entre 1 et ${maxStands} stands.`;
  const accompagnants = entier(v.nb_accompagnants);
  if (!(accompagnants >= 0 && accompagnants <= maxAccompagnants)) {
    erreurs.nb_accompagnants = `Entre 0 et ${maxAccompagnants} personnes.`;
  }
  ajouter("description", texte(v.description, { min: 10, max: 500, libelle: "Description" }));
  if (v.electricite !== "oui" && v.electricite !== "non") erreurs.electricite = "Indiquez si vous avez besoin d'électricité.";
  if (!v.consentement) erreurs.consentement = "Votre accord est nécessaire pour envoyer la demande.";
  return erreurs;
};

/** Corps de POST /stands à partir des valeurs saisies (aucun champ inutile envoyé). */
export const construireCorps = (v, config, sitePiege = "") => ({
  nom_prenoms: v.nom_prenoms.trim(),
  entreprise: v.entreprise.trim(),
  domaine: v.domaine,
  domaine_precision: v.domaine === "Autre" ? v.domaine_precision.trim() : null,
  telephone: normaliserTelephone(v.telephone),
  email: v.email.trim() || null,
  nb_stands: Number(v.nb_stands),
  nb_accompagnants: Number(v.nb_accompagnants),
  description: v.description.trim(),
  electricite: v.electricite === "oui",
  consentement: Boolean(v.consentement),
  consentement_version: config.consentement_version,
  jeton_formulaire: config.jeton_formulaire,
  site_web: sitePiege || null,
});

/** Message d'erreur (ou "") pour le logo choisi, avant sa compression. */
export const verifierLogo = (fichier) => {
  if (!fichier) return "";
  if (!TYPES_LOGO.includes(fichier.type)) return "Format non accepté : JPEG, PNG ou WEBP.";
  if (fichier.size > TAILLE_MAX_LOGO_ORIGINAL) return "Logo trop lourd (25 Mo maximum avant compression).";
  return "";
};
