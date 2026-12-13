// src/services/stands.js
// Appels publics de la réservation de stand (lot 6, préfixe /api/v1, sans authentification).
// Contrat : dépôt Backend, docs/features/stands.md. Le logo est envoyé à l'API uniquement (aucun envoi direct vers
// Cloudinary) ; mêmes règles de connexion, de délai et d'erreurs que le recensement CO.

import { requete } from "./recensementCo";

/** GET /stands/configuration → {ouvert, edition, domaines, nb_stands_max, nb_accompagnants_max, jeton_formulaire, …} */
export const chargerConfigurationStands = () => requete("/stands/configuration");

/** POST /stands → {reference, statut, jeton_logo, email_envoye} */
export const envoyerDemandeStand = (corps) => requete("/stands", { methode: "POST", json: corps });

/** POST /stands/logo (multipart : jeton_logo + logo) → {reference, logo_url} */
export const envoyerLogoStand = (jetonLogo, fichier) => {
  const formulaire = new FormData();
  formulaire.append("jeton_logo", jetonLogo);
  formulaire.append("logo", fichier, fichier.name || "logo");
  return requete("/stands/logo", { methode: "POST", formulaire });
};
