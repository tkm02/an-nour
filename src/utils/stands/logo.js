// src/utils/stands/logo.js
// Logo facultatif de la réservation de stand : même préparation que la photo du recensement CO (réduction, JPEG sur
// fond blanc, métadonnées supprimées), avec des messages propres au logo. L'API revérifie et recompresse.

import { compresserPhoto, ErreurPhoto } from "../recensementCo/photo";
import { verifierLogo } from "./validation";

export const ERREUR_LOGO = "Impossible de préparer ce logo. Choisissez une autre image (JPEG, PNG ou WEBP).";

/** Logo compressé (File JPEG « logo.jpg ») ; lève ErreurPhoto avec un message affichable. */
export const compresserLogo = async (fichier) => {
  const probleme = fichier ? verifierLogo(fichier) : "Aucun fichier sélectionné.";
  if (probleme) throw new ErreurPhoto(probleme);
  let compresse;
  try {
    compresse = await compresserPhoto(fichier);
  } catch (e) {
    const tropLourd = e instanceof ErreurPhoto && /trop lourde/.test(e.message);
    throw new ErreurPhoto(tropLourd ? "Le logo reste trop lourd après compression (5 Mo maximum)." : ERREUR_LOGO);
  }
  return new File([compresse], "logo.jpg", { type: "image/jpeg" });
};
