// src/hooks/useAvertissementSortie.js
// Avertissement avant de quitter une page tant que `actif` est vrai (saisie non enregistrée, reçu pas encore
// téléchargé…) :
// - fermeture ou rechargement de l'onglet, adresse saisie : message du navigateur (texte imposé par celui-ci ; il ne
//   s'affiche que si la personne a déjà interagi avec la page) ;
// - navigation dans le site (liens, bouton Précédent du navigateur) : `sortie` (useBlocker de React Router) passe à
//   l'état "blocked" ; la page affiche alors ConfirmationSortie et appelle sortie.reset() ou sortie.proceed().
// `autoriserSortie()` lève l'avertissement pour une sortie déjà confirmée (ex. rechargement volontaire).
import { useCallback, useEffect, useRef } from "react";
import { useBlocker } from "react-router-dom";

export const useAvertissementSortie = (actif) => {
  const libre = useRef(false);
  const sortie = useBlocker(
    ({ currentLocation, nextLocation }) =>
      actif && !libre.current && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (!actif) return undefined;
    const avertir = (evenement) => {
      if (libre.current) return;
      evenement.preventDefault();
      evenement.returnValue = ""; // navigateurs plus anciens
    };
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [actif]);

  const autoriserSortie = useCallback(() => {
    libre.current = true;
  }, []);

  return { sortie, autoriserSortie };
};
