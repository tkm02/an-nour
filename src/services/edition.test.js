import { EDITION } from "../edition";
import { requete } from "./clientApi";
import { chargerEdition } from "./edition";

jest.mock("./clientApi", () => ({ requete: jest.fn() }));

beforeEach(() => localStorage.clear());

test("API injoignable : valeurs du code conservées, sans erreur", async () => {
  requete.mockRejectedValue(new Error("panne"));
  await chargerEdition();
  expect(EDITION.nomOfficiel).toBe("Séminaire Intercommunal de Formation Islamique et Managériale");
});

test("valeurs de l'API gardées, puis reprises quand l'API ne répond plus", async () => {
  requete.mockResolvedValue({ annee: EDITION.annee, lieu: "Ville Fictive" });
  await chargerEdition();
  expect(requete).toHaveBeenCalledWith("/editions/affichage");
  EDITION.lieu = "Autre";
  requete.mockRejectedValue(new Error("panne"));
  await chargerEdition();
  expect(EDITION.lieu).toBe("Ville Fictive");
});

test("valeur mémorisée illisible : ignorée", async () => {
  localStorage.setItem("an-nour-edition", "{");
  requete.mockRejectedValue(new Error("panne"));
  await expect(chargerEdition()).resolves.toBeUndefined();
});
