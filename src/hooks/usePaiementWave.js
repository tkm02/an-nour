// src/hooks/usePaiementWave.js
// Paiement Wave commun à l'inscription des séminaristes et à la réservation de stand (décisions du 2026-12-14) :
// l'objet (inscription ou demande de stand) est enregistré une seule fois au premier clic sur « Payer », la page Wave
// s'ouvre dans un nouvel onglet, puis le statut est demandé à l'API. Seule la réponse « paye » de l'API rend le
// paiement effectif : le formulaire passe alors de lui-même à l'écran final (2026-12-17). Le jeton de paiement reste en
// mémoire (jamais dans le stockage du navigateur). Contrat : dépôt Backend, docs/features/PAIEMENT_WAVE.md.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  creerSessionWave,
  dirigerVersWave,
  fermerOnglet,
  INTERVALLE_STATUT_MS,
  lireStatutPaiementWave,
  messageErreurPaiement,
  ouvrirOngletPaiement,
} from "../services/paiementWave";
import { useReponseRetourWave } from "./useReponseRetourWave";

const MESSAGES_STATUT = {
  expire: "La session de paiement a expiré. Relancez le paiement.",
  echec: "Le paiement n'a pas abouti. Vous pouvez relancer le paiement.",
};

/**
 * etat : "pret" → "creation" (enregistrement de l'objet) → "attente" (paiement en cours) → "paye".
 * payer(creerObjet, messageCreation) : creerObjet() n'est appelé qu'une fois et renvoie le jeton de paiement ;
 * messageCreation(erreur) donne le message affiché si l'enregistrement échoue.
 */
export const usePaiementWave = ({ intervalleMs = INTERVALLE_STATUT_MS } = {}) => {
  const [etat, setEtat] = useState("pret");
  const [erreur, setErreur] = useState("");
  const [session, setSession] = useState(null);
  const [statut, setStatut] = useState(null);
  const [montantPaye, setMontantPaye] = useState(null);
  const [ongletBloque, setOngletBloque] = useState(false);
  const [verification, setVerification] = useState(false);
  const [objetCree, setObjetCree] = useState(false);
  const jeton = useRef(null);
  const occupe = useRef(false);
  const paye = useRef(false);

  const confirmer = useCallback((montant) => {
    if (paye.current) return;
    paye.current = true;
    setMontantPaye(montant);
    setStatut(null);
    setErreur("");
    setEtat("paye");
  }, []);

  const verifierStatut = useCallback(async () => {
    if (!jeton.current || paye.current) return;
    try {
      const reponse = await lireStatutPaiementWave(jeton.current);
      if (reponse.statut === "paye") confirmer(reponse.montant);
      else setStatut(reponse);
    } catch {
      // Réseau ou serveur momentanément indisponible : nouvel essai au prochain tour
    }
  }, [confirmer]);

  // Page de retour Wave ouverte dans un autre onglet : relecture immédiate du statut et réponse « présent »
  useReponseRetourWave(session?.reference, verifierStatut);

  // Attente : interrogation régulière et au retour sur l'onglet ; avertissement avant de quitter la page
  useEffect(() => {
    if (etat !== "attente") return undefined;
    const minuterie = setInterval(verifierStatut, intervalleMs);
    const auRetour = () => {
      if (typeof document === "undefined" || document.visibilityState !== "hidden") verifierStatut();
    };
    const avantDepart = (evenement) => {
      evenement.preventDefault();
      evenement.returnValue = "";
    };
    document.addEventListener("visibilitychange", auRetour);
    window.addEventListener("focus", auRetour);
    window.addEventListener("beforeunload", avantDepart);
    return () => {
      clearInterval(minuterie);
      document.removeEventListener("visibilitychange", auRetour);
      window.removeEventListener("focus", auRetour);
      window.removeEventListener("beforeunload", avantDepart);
    };
  }, [etat, verifierStatut, intervalleMs]);

  const payer = async (creerObjet, messageCreation) => {
    if (occupe.current || paye.current) return;
    occupe.current = true;
    setErreur("");
    // Onglet ouvert pendant le clic (les navigateurs bloquent une ouverture après un appel réseau)
    const onglet = ouvrirOngletPaiement();
    try {
      if (!jeton.current) {
        setEtat("creation");
        try {
          jeton.current = await creerObjet();
          setObjetCree(true);
        } catch (error) {
          fermerOnglet(onglet);
          setErreur(messageCreation(error));
          setEtat("pret");
          return;
        }
      }
      let reponse;
      try {
        reponse = await creerSessionWave(jeton.current);
      } catch (error) {
        fermerOnglet(onglet);
        setErreur(messageErreurPaiement(error));
        setEtat("attente");
        return;
      }
      if (reponse.statut === "paye") {
        fermerOnglet(onglet);
        confirmer(reponse.montant);
        return;
      }
      setSession(reponse);
      setStatut(null);
      setOngletBloque(!dirigerVersWave(onglet, reponse.wave_launch_url));
      setEtat("attente");
    } finally {
      occupe.current = false;
    }
  };

  const verifierMaintenant = async () => {
    setVerification(true);
    try {
      await verifierStatut();
    } finally {
      setVerification(false);
    }
  };

  // Nouveau formulaire (ex. « Faire une autre demande ») : oublie l'objet créé et son jeton
  const reinitialiser = useCallback(() => {
    jeton.current = null;
    paye.current = false;
    occupe.current = false;
    setEtat("pret");
    setErreur("");
    setSession(null);
    setStatut(null);
    setMontantPaye(null);
    setOngletBloque(false);
    setObjetCree(false);
  }, []);

    const messageStatut = statut ? statut.message || MESSAGES_STATUT[statut.statut] || "" : "";

  return {
    etat,
    erreur,
    session,
    messageStatut,
    montantPaye,
    ongletBloque,
    verification,
    objetCree,
    payer,
    verifierMaintenant,
    reinitialiser,
  };
};
