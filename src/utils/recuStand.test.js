import { champsRecuStand, nomFichierRecuStand, statutRecuStand, texteSuiteStand } from "./recuStand";

describe("reçu de stand : règles", () => {
  test("statut imprimé selon la décision de l'organisation", () => {
    expect(statutRecuStand("en_attente").libelle).toMatch(/en cours d'étude/);
    expect(statutRecuStand(undefined).libelle).toMatch(/en cours d'étude/);
    expect(statutRecuStand("validee").libelle).toMatch(/validée/);
    expect(statutRecuStand("refusee").libelle).toMatch(/remboursement/);
    expect(texteSuiteStand("inconnu")).toMatch(/remboursé/);
  });

  test("champs : valeurs vides omises, montant formaté", () => {
    const champs = champsRecuStand({ offre: " Stand simple ", montant: 25000, exposants: ["A", "", null], stands: [] },
      (m) => `${m} F`);
    expect(champs).toEqual([
      { libelle: "Offre", valeur: "Stand simple" },
      { libelle: "Montant payé", valeur: "25000 F" },
      { libelle: "Moyen de paiement", valeur: "Wave (paiement en ligne)" },
      { libelle: "Exposant(s)", valeur: "A" },
    ]);
  });

  test("nom du fichier sans caractère dangereux", () => {
    expect(nomFichierRecuStand("STD-01/../x")).toBe("Recu-Stand-AnNour-STD-01x.pdf");
    expect(nomFichierRecuStand("")).toBe("Recu-Stand-AnNour-demande.pdf");
  });
});
