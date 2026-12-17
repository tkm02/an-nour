// src/services/paiementWave.js
// Paiement en ligne Wave (décision du 2026-12-14 : plus d'envoi de capture de reçu). Contrat : dépôt Backend,
// docs/features/PAIEMENT_WAVE.md. Le jeton de paiement (remis à la création de l'inscription, ou lien de paiement
// d'un stand validé) ne permet que de payer et de lire le statut ; le montant est fixé par le serveur.

import { requete } from "./clientApi";

/** POST /paiements/wave/sessions → {statut: "ouvert"|"paye", objet, reference, montant, wave_launch_url, expire_at} */
export const creerSessionWave = (jetonPaiement) =>
  requete("/paiements/wave/sessions", { methode: "POST", json: { jeton_paiement: jetonPaiement } });

/** GET /paiements/wave/statut → {objet, reference, montant, statut: paye|en_attente|echec|expire|aucun, message} */
export const lireStatutPaiementWave = (jetonPaiement) =>
  requete(`/paiements/wave/statut?jeton=${encodeURIComponent(jetonPaiement)}`);

/** GET /stands/paiement → {reference, entreprise, offre, prix, stands, statut, statut_paiement, paiement_en_ligne} */
export const lireInformationsPaiementStand = (jetonPaiement) =>
  requete(`/stands/paiement?jeton=${encodeURIComponent(jetonPaiement)}`);

// Interrogation du statut pendant l'attente du paiement
export const INTERVALLE_STATUT_MS = 4000;

/** Message lisible d'une erreur du service (ErreurApi) ; `detail` de l'API s'il s'agit d'un texte. */
export const messageErreurPaiement = (erreur, parDefaut = "Le paiement en ligne est momentanément indisponible.") => {
  if (erreur?.type === "reseau") return "Impossible de contacter le serveur. Vérifiez votre connexion puis réessayez.";
  if (erreur?.type === "delai") {
    return "Le serveur met trop de temps à répondre. Il est peut-être en cours de démarrage : réessayez dans un instant.";
  }
  if (erreur?.type === "configuration") return "Le site est mal configuré : prévenez l'administration du séminaire.";
  const detail = erreur?.data?.detail;
  if (erreur?.status === 429) return "Trop de tentatives. Patientez une minute puis réessayez.";
  return typeof detail === "string" && detail.trim() ? detail : parDefaut;
};

/**
 * Ouvre un onglet vide PENDANT le clic (sinon le navigateur le bloque après un appel réseau), à rediriger ensuite
 * vers la page Wave. Wave exige un vrai navigateur (jamais une iframe). Renvoie null si l'onglet est bloqué.
 */
export const ouvrirOngletPaiement = (fenetre = typeof window !== "undefined" ? window : null) => {
  try {
    const onglet = fenetre?.open("", "_blank");
    if (onglet) onglet.opener = null;
    return onglet || null;
  } catch {
    return null;
  }
};

/** Dirige l'onglet ouvert vers Wave ; faux si l'onglet n'existe plus (lien à afficher). */
export const dirigerVersWave = (onglet, url) => {
  if (!onglet || onglet.closed || !url) return false;
  try {
    onglet.location.href = url;
    return true;
  } catch {
    return false;
  }
};

// Canal entre les onglets du site (même origine, 2026-12-17). La page de retour Wave demande « verifier » pour une
// référence (matricule ou référence de stand, déjà affichés à l'écran) ; l'onglet du formulaire de CETTE référence relit
// le statut auprès de l'API et répond « present » : la page de retour peut alors se refermer pour ramener à cet onglet.
// Aucun jeton ni donnée personnelle n'y circule, et un message ne vaut jamais confirmation du paiement.
export const CANAL_PAIEMENT = "annour-paiement-wave";
export const MESSAGE_VERIFIER = "verifier";
export const MESSAGE_PRESENT = "present";

/** Canal ouvert, ou null si le navigateur ne le connaît pas. À refermer avec close(). */
export const ouvrirCanalPaiement = () => {
  try {
    return typeof BroadcastChannel === "function" ? new BroadcastChannel(CANAL_PAIEMENT) : null;
  } catch {
    return null;
  }
};

/**
 * Page de retour : signale le paiement confirmé de `reference` ; `siFormulaireOuvert` est appelé si l'onglet du
 * formulaire de cette référence répond. Renvoie la fonction qui referme le canal.
 */
export const signalerPaiementConfirme = (reference, siFormulaireOuvert) => {
  const canal = reference ? ouvrirCanalPaiement() : null;
  if (!canal) return () => {};
  canal.onmessage = ({ data }) => {
    if (data?.type === MESSAGE_PRESENT && data.reference === reference) siFormulaireOuvert?.();
  };
  try {
    canal.postMessage({ type: MESSAGE_VERIFIER, reference });
  } catch {
    // canal indisponible : l'onglet du formulaire relit de toute façon le statut à intervalles réguliers
  }
  return () => canal.close();
};

export const fermerOnglet = (onglet) => {
  try {
    if (onglet && !onglet.closed) onglet.close();
  } catch {
    // onglet déjà fermé
  }
};

export const formaterMontant = (montant) =>
  typeof montant === "number" ? `${montant.toLocaleString("fr-FR").replace(/ | /g, " ")} FCFA` : "—";
