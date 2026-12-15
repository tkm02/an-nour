import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PaiementRetourPage from "./PaiementRetourPage";
import { creerSessionWave, lireStatutPaiementWave } from "../services/paiementWave";

jest.mock("../services/paiementWave", () => ({
  ...jest.requireActual("../services/paiementWave"),
  creerSessionWave: jest.fn(),
  lireStatutPaiementWave: jest.fn(),
}));

// Données fictives uniquement
const STATUT = { objet: "inscription", reference: "AN26-TEST-001", montant: 6000, statut: "en_attente", message: null };

const afficher = (url = "/paiement/retour?j=jeton-fictif", props = {}) => {
  const naviguer = jest.fn();
  render(
    <MemoryRouter initialEntries={[url]}>
      <PaiementRetourPage intervalleMs={10} essaisMax={3} naviguer={naviguer} {...props} />
    </MemoryRouter>
  );
  return { naviguer };
};

beforeEach(() => {
  creerSessionWave.mockReset();
  lireStatutPaiementWave.mockReset();
});

describe("PaiementRetourPage", () => {
  it("sans jeton : lien invalide, aucun appel", () => {
    afficher("/paiement/retour");
    expect(screen.getByRole("alert")).toHaveTextContent(/lien de paiement est incomplet/);
    expect(lireStatutPaiementWave).not.toHaveBeenCalled();
  });

  it("inscription payée : matricule et montant affichés (statut lu auprès de l'API)", async () => {
    lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "paye" });
    afficher();
    expect(await screen.findByText("Paiement confirmé ✓")).toBeInTheDocument();
    expect(screen.getByText("AN26-TEST-001")).toBeInTheDocument();
    expect(screen.getByText(/6 000 FCFA/)).toBeInTheDocument();
    expect(lireStatutPaiementWave).toHaveBeenCalledWith("jeton-fictif");
  });

  it("inscription payée en retard, dortoir complet : message de l'API affiché", async () => {
    lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "paye", message: "Le dortoir choisi est complet" });
    afficher();
    expect(await screen.findByText("Paiement confirmé ✓")).toBeInTheDocument();
    expect(screen.getByText("Le dortoir choisi est complet")).toBeInTheDocument();
  });

  it("stand payé : référence du stand", async () => {
    lireStatutPaiementWave.mockResolvedValue({ ...STATUT, objet: "stand", reference: "STD-TEST", statut: "paye" });
    afficher();
    expect(await screen.findByText(/paiement de votre demande de stand/)).toBeInTheDocument();
    expect(screen.getByText("STD-TEST")).toBeInTheDocument();
  });

  it("en attente : interroge l'API jusqu'à la confirmation", async () => {
    lireStatutPaiementWave.mockResolvedValueOnce(STATUT).mockResolvedValue({ ...STATUT, statut: "paye" });
    afficher();
    expect(await screen.findByText(/Confirmation du paiement en cours/)).toBeInTheDocument();
    expect(await screen.findByText("Paiement confirmé ✓")).toBeInTheDocument();
  });

  it("attente trop longue : message et bouton Actualiser", async () => {
    lireStatutPaiementWave.mockResolvedValue(STATUT);
    afficher();
    expect(await screen.findByText(/plus de temps que prévu/)).toBeInTheDocument();
    expect(lireStatutPaiementWave).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByRole("button", { name: "Actualiser" }));
    await waitFor(() => expect(lireStatutPaiementWave).toHaveBeenCalledTimes(4));
  });

  it("retour d'échec : une seule lecture puis relance vers une nouvelle session Wave", async () => {
    lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "echec", message: "Solde Wave insuffisant" });
    creerSessionWave.mockResolvedValue({ statut: "ouvert", wave_launch_url: "https://pay.wave.com/c/cos-fictif" });
    const { naviguer } = afficher("/paiement/retour?j=jeton-fictif&echec=1");
    expect(await screen.findByText("Solde Wave insuffisant")).toBeInTheDocument();
    expect(lireStatutPaiementWave).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /relancer le paiement \(6 000 FCFA\)/i }));
    await waitFor(() => expect(naviguer).toHaveBeenCalledWith("https://pay.wave.com/c/cos-fictif"));
    expect(creerSessionWave).toHaveBeenCalledWith("jeton-fictif");
  });

  it("retour d'échec alors que le paiement a réussi : affiché comme payé", async () => {
    lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "paye" });
    afficher("/paiement/retour?j=jeton-fictif&echec=1");
    expect(await screen.findByText("Paiement confirmé ✓")).toBeInTheDocument();
  });

  it("relance impossible : message lisible", async () => {
    lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "expire" });
    creerSessionWave.mockRejectedValue({ type: "http", status: 502, data: { detail: "Wave indisponible (fictif)" } });
    const { naviguer } = afficher();
    fireEvent.click(await screen.findByRole("button", { name: /relancer le paiement/i }));
    expect(await screen.findByText("Wave indisponible (fictif)")).toBeInTheDocument();
    expect(naviguer).not.toHaveBeenCalled();
  });

  it("jeton invalide : message de l'API", async () => {
    lireStatutPaiementWave.mockRejectedValue({ type: "http", status: 400, data: { detail: "Lien invalide (fictif)" } });
    afficher();
    expect(await screen.findByRole("alert")).toHaveTextContent("Lien invalide (fictif)");
  });
});
