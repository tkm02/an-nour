// src/hooks/useJetonFormulaire.js
// Jeton anti-robot de POST /registrations (délai minimal de 3 s, 2 h de validité, 5 envois au plus) : demandé à
// l'affichage de l'étape, en mémoire uniquement. Si l'API ne le fournit pas, l'envoi se fait sans jeton : c'est elle
// qui décide de l'exiger (INSCRIPTION_JETON_OBLIGATOIRE). Contrat : dépôt Backend, app/routes/registrations.py.
import { useCallback, useEffect, useRef } from "react";
import { chargerConfigurationReinscription } from "../services/inscription";

// L'API refuse un envoi moins de 3 s après l'émission du jeton : marge de sécurité
export const DELAI_MINIMAL_MS = 3500;
const DUREE_MAX_MS = 100 * 60 * 1000; // renouvelé avant les 2 h de validité

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Renvoie obtenir({renouveler}) → Promise<jeton | null>, jamais rejetée. */
export const useJetonFormulaire = ({ delaiMinimalMs = DELAI_MINIMAL_MS } = {}) => {
  const demande = useRef(null);

  const charger = useCallback(() => {
    demande.current = (async () => {
      try {
        const reponse = await chargerConfigurationReinscription();
        return { valeur: reponse.jeton_formulaire || null, recuA: Date.now() };
      } catch {
        return { valeur: null, recuA: Date.now() };
      }
    })();
    return demande.current;
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  return useCallback(
    async ({ renouveler = false } = {}) => {
      let jeton = await (renouveler || !demande.current ? charger() : demande.current);
      if (!renouveler && (!jeton.valeur || Date.now() - jeton.recuA > DUREE_MAX_MS)) jeton = await charger();
      if (!jeton.valeur) return null;
      const attente = delaiMinimalMs - (Date.now() - jeton.recuA);
      if (attente > 0) await pause(attente);
      return jeton.valeur;
    },
    [charger, delaiMinimalMs]
  );
};
