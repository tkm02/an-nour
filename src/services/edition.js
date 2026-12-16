// Paramètres de l'édition : dernières valeurs connues du navigateur, puis API. Une panne laisse le site tel quel.
import { appliquerParametres } from "../edition";
import { requete } from "./clientApi";

// Valeurs publiques de l'édition uniquement : aucune donnée personnelle
const CLE = "an-nour-edition";

export const chargerEdition = async () => {
  try {
    appliquerParametres(JSON.parse(localStorage.getItem(CLE)));
  } catch {
    // stockage indisponible ou valeur illisible
  }
  try {
    const parametres = await requete("/editions/affichage");
    if (appliquerParametres(parametres)) localStorage.setItem(CLE, JSON.stringify(parametres));
  } catch {
    // API injoignable : les valeurs déjà affichées restent
  }
};
