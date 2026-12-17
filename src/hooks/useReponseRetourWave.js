// src/hooks/useReponseRetourWave.js
// Onglet d'un formulaire payé avec Wave (inscription, stand) : répond à la page de retour Wave ouverte dans un autre
// onglet pour la même référence (canal décrit dans src/services/paiementWave.js, 2026-12-17). `auSignal` est appelé
// d'abord (ex. relire le statut auprès de l'API), puis la réponse « present » permet à la page de retour de se fermer.
import { useEffect, useRef } from "react";
import { MESSAGE_PRESENT, MESSAGE_VERIFIER, ouvrirCanalPaiement } from "../services/paiementWave";

export const useReponseRetourWave = (reference, auSignal) => {
  const rappel = useRef(auSignal);
  rappel.current = auSignal;

  useEffect(() => {
    if (!reference) return undefined;
    const canal = ouvrirCanalPaiement();
    if (!canal) return undefined;
    canal.onmessage = ({ data }) => {
      if (data?.type !== MESSAGE_VERIFIER || data.reference !== reference) return;
      rappel.current?.();
      try {
        canal.postMessage({ type: MESSAGE_PRESENT, reference });
      } catch {
        // canal fermé entre-temps : la page de retour reste ouverte avec son message
      }
    };
    return () => canal.close();
  }, [reference]);
};
