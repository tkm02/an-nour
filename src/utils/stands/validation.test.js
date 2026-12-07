// Tests de src/utils/stands/validation.js — données fictives uniquement
import { construireCorps, validerDemande, VALEURS_INITIALES, verifierLogo } from "./validation";

const CONFIG = { nb_stands_max: 5, nb_accompagnants_max: 10, consentement_version: "v-test", jeton_formulaire: "jeton" };
const VALIDE = {
  ...VALEURS_INITIALES,
  nom_prenoms: "Kone Awa Fictive",
  entreprise: "Délices Fictifs",
  domaine: "Alimentation et boissons",
  telephone: "+225 07 01 02 03 04",
  email: "awa@exemple.ci",
  nb_stands: "2",
  nb_accompagnants: "3",
  description: "Jus naturels et pâtisseries fictives",
  electricite: "oui",
  consentement: true,
};

test("formulaire complet : aucune erreur", () => {
  expect(validerDemande(VALIDE, CONFIG)).toEqual({});
});

test("champs obligatoires et consentement signalés", () => {
  const erreurs = validerDemande(VALEURS_INITIALES, CONFIG);
  expect(Object.keys(erreurs).sort()).toEqual(
    ["consentement", "description", "domaine", "electricite", "entreprise", "nom_prenoms", "telephone"].sort()
  );
});

test.each([
  [{ domaine: "Autre" }, "domaine_precision"],
  [{ telephone: "123" }, "telephone"],
  [{ email: "pas-un-email" }, "email"],
  [{ nb_stands: "6" }, "nb_stands"],
  [{ nb_accompagnants: "11" }, "nb_accompagnants"],
  [{ description: "court" }, "description"],
  [{ description: "=HYPERLINK(1) produits" }, "description"],
  [{ nom_prenoms: "1234" }, "nom_prenoms"],
])("valeur refusée %p", (surcharge, champ) => {
  expect(validerDemande({ ...VALIDE, ...surcharge }, CONFIG)).toHaveProperty(champ);
});

test("corps envoyé à l'API : téléphone normalisé, nombres, électricité, sans précision hors « Autre »", () => {
  expect(construireCorps({ ...VALIDE, domaine_precision: "ignorée" }, CONFIG)).toEqual({
    nom_prenoms: "Kone Awa Fictive",
    entreprise: "Délices Fictifs",
    domaine: "Alimentation et boissons",
    domaine_precision: null,
    telephone: "0701020304",
    email: "awa@exemple.ci",
    nb_stands: 2,
    nb_accompagnants: 3,
    description: "Jus naturels et pâtisseries fictives",
    electricite: true,
    consentement: true,
    consentement_version: "v-test",
    jeton_formulaire: "jeton",
    site_web: null,
  });
  expect(construireCorps({ ...VALIDE, email: " ", electricite: "non" }, CONFIG)).toMatchObject({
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
