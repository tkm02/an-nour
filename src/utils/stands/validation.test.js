// Tests de src/utils/stands/validation.js — données fictives uniquement
import {
  avecSecondExposant, CHAMPS_ENGAGEMENTS, CHAMPS_FICHE, construireCorps, validerDemande, validerEngagements,
  validerFiche, VALEURS_INITIALES, verifierLogo,
} from "./validation";
import { VERSION_CONSENTEMENT, VERSION_REGLEMENT } from "./textes";

const CONFIG = {
  offres: [
    { code: "petit", libelle: "Petit stand", prix: 15000, nb_exposants: 1 },
    { code: "grand", libelle: "Grand stand", prix: 25000, nb_exposants: 2 },
  ],
  jeton_formulaire: "jeton",
};
const VALIDE = {
  ...VALEURS_INITIALES,
  offre: "grand",
  nom_prenoms: "Kone Awa Fictive",
  sexe: "F",
  exposant2_nom_prenoms: "Kone Mariam Fictive",
  exposant2_sexe: "F",
  entreprise: "Délices Fictifs",
  domaine: "Alimentation et boissons",
  telephone: "+225 07 01 02 03 04",
  email: "awa@exemple.ci",
  description: "Jus naturels et pâtisseries fictives",
  electricite: "oui",
  reglement_accepte: true,
  consentement: true,
};

test("demande complète : aucune erreur", () => {
  expect(validerDemande(VALIDE, CONFIG)).toEqual({});
});

test("étape 1 et étape 2 : champs séparés", () => {
  expect(CHAMPS_ENGAGEMENTS).toEqual(["reglement_accepte", "consentement"]);
  expect(CHAMPS_FICHE).not.toContain("consentement");
  expect(CHAMPS_FICHE).toContain("offre");
  expect(validerFiche({ ...VALIDE, reglement_accepte: false, consentement: false }, CONFIG)).toEqual({});
  expect(Object.keys(validerEngagements(VALEURS_INITIALES)).sort()).toEqual(["consentement", "reglement_accepte"]);
});

test("fiche vide : champs obligatoires signalés (sans second exposant tant qu'aucune offre n'est choisie)", () => {
  expect(Object.keys(validerFiche(VALEURS_INITIALES, CONFIG)).sort()).toEqual(
    ["description", "domaine", "electricite", "entreprise", "nom_prenoms", "offre", "sexe", "telephone"].sort()
  );
});

test("grand stand : second exposant obligatoire ; petit stand : ignoré", () => {
  const sansSecond = { ...VALIDE, exposant2_nom_prenoms: "", exposant2_sexe: "" };
  expect(Object.keys(validerFiche(sansSecond, CONFIG)).sort()).toEqual(["exposant2_nom_prenoms", "exposant2_sexe"]);
  expect(validerFiche({ ...sansSecond, offre: "petit" }, CONFIG)).toEqual({});
  expect(avecSecondExposant(CONFIG, "grand")).toBe(true);
  expect(avecSecondExposant(CONFIG, "petit")).toBe(false);
});

test.each([
  [{ offre: "moyen" }, "offre"],
  [{ sexe: "X" }, "sexe"],
  [{ exposant2_nom_prenoms: "1234" }, "exposant2_nom_prenoms"],
  [{ exposant2_nom_prenoms: "=SOMME(A1)" }, "exposant2_nom_prenoms"],
  [{ exposant2_sexe: "H" }, "exposant2_sexe"],
  [{ domaine: "Autre" }, "domaine_precision"],
  [{ telephone: "123" }, "telephone"],
  [{ email: "pas-un-email" }, "email"],
  [{ description: "court" }, "description"],
  [{ description: "=HYPERLINK(1) produits" }, "description"],
  [{ nom_prenoms: "1234" }, "nom_prenoms"],
  [{ reglement_accepte: false }, "reglement_accepte"],
  [{ consentement: false }, "consentement"],
])("valeur refusée %p", (surcharge, champ) => {
  expect(validerDemande({ ...VALIDE, ...surcharge }, CONFIG)).toHaveProperty(champ);
});

test("corps envoyé à l'API : offre, exposants, versions des textes affichés, sans prix", () => {
  expect(construireCorps({ ...VALIDE, domaine_precision: "ignorée" }, CONFIG)).toEqual({
    offre: "grand",
    nom_prenoms: "Kone Awa Fictive",
    sexe: "F",
    exposant2_nom_prenoms: "Kone Mariam Fictive",
    exposant2_sexe: "F",
    entreprise: "Délices Fictifs",
    domaine: "Alimentation et boissons",
    domaine_precision: null,
    telephone: "0701020304",
    email: "awa@exemple.ci",
    description: "Jus naturels et pâtisseries fictives",
    electricite: true,
    consentement: true,
    consentement_version: VERSION_CONSENTEMENT,
    reglement_accepte: true,
    reglement_version: VERSION_REGLEMENT,
    jeton_formulaire: "jeton",
    site_web: null,
  });
});

test("petit stand : le second exposant saisi auparavant n'est pas envoyé", () => {
  expect(construireCorps({ ...VALIDE, offre: "petit", email: " ", electricite: "non" }, CONFIG)).toMatchObject({
    offre: "petit",
    exposant2_nom_prenoms: null,
    exposant2_sexe: null,
    email: null,
    electricite: false,
  });
});

test("logo : formats et taille", () => {
  expect(verifierLogo(null)).toBe("");
  expect(verifierLogo({ type: "image/png", size: 1000 })).toBe("");
  expect(verifierLogo({ type: "image/gif", size: 1000 })).toMatch(/Format/);
  expect(verifierLogo({ type: "image/jpeg", size: 6 * 1024 * 1024 })).toBe(""); // compressé avant l'envoi
  expect(verifierLogo({ type: "image/jpeg", size: 26 * 1024 * 1024 })).toMatch(/25 Mo/);
});
