import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import InscriptionPaiementPage from "./InscriptionPaiementPage";
import { creerSessionWave, lireStatutPaiementWave } from "../services/paiementWave";

jest.mock("../services/paiementWave", () => ({
  ...jest.requireActual("../services/paiementWave"),
  creerSessionWave: jest.fn(),
  lireStatutPaiementWave: jest.fn(),
}));

// Données fictives uniquement
const INSCRIPTION = { objet: "inscription", reference: "AN26-TEST-001", montant: 6000, statut: "aucun", message: null };

const afficher = (url = "/inscription/paiement?j=jeton-inscription-fictif") => {
  const naviguer = jest.fn();
  render(
    <MemoryRouter initialEntries={[url]}>
      <InscriptionPaiementPage naviguer={naviguer} />
    </MemoryRouter>
  );
  return { naviguer };
};

beforeEach(() => {
  creerSessionWave.mockReset();
  lireStatutPaiementWave.mockReset();
});

describe("InscriptionPaiementPage", () => {
  it("sans jeton : lien incomplet, aucun appel", () => {
    afficher("/inscription/paiement");
    expect(screen.getByRole("alert")).toHaveTextContent(/lien de paiement est incomplet/);
    expect(lireStatutPaiementWave).not.toHaveBeenCalled();
  });

  it("inscription non payée : matricule, montant, puis redirection vers Wave", async () => {
    lireStatutPaiementWave.mockResolvedValue(INSCRIPTION);
    creerSessionWave.mockResolvedValue({ statut: "ouvert", wave_launch_url: "https://pay.wave.com/c/cos-fictif" });
    const { naviguer } = afficher();
    expect(await screen.findByText("AN26-TEST-001")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /payer 6 000 FCFA avec wave/i }));
    await waitFor(() => expect(naviguer).toHaveBeenCalledWith("https://pay.wave.com/c/cos-fictif"));
    expect(creerSessionWave).toHaveBeenCalledWith("jeton-inscription-fictif");
  });

  it("déjà payée : aucun bouton de paiement", async () => {
    lireStatutPaiementWave.mockResolvedValue({ ...INSCRIPTION, statut: "paye" });
    afficher();
    expect(await screen.findByText("Votre inscription est payée ✓")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("payée en retard, dortoir complet : message de l'API affiché", async () => {
    lireStatutPaiementWave.mockResolvedValue({ ...INSCRIPTION, statut: "paye", message: "Le dortoir choisi est complet" });
    afficher();
    expect(await screen.findByText("Le dortoir choisi est complet")).toBeInTheDocument();
  });

  it("inscription expirée : message de l'API, aucun paiement possible", async () => {
    lireStatutPaiementWave.mockRejectedValue({ status: 409, data: { detail: "Cette inscription a expiré" } });
    afficher();
    expect(await screen.findByRole("alert")).toHaveTextContent("Cette inscription a expiré");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("payée entre-temps : page actualisée au clic, sans redirection", async () => {
    lireStatutPaiementWave.mockResolvedValueOnce(INSCRIPTION).mockResolvedValue({ ...INSCRIPTION, statut: "paye" });
    creerSessionWave.mockResolvedValue({ statut: "paye", wave_launch_url: null });
    const { naviguer } = afficher();
    fireEvent.click(await screen.findByRole("button", { name: /payer/i }));
    expect(await screen.findByText("Votre inscription est payée ✓")).toBeInTheDocument();
    expect(naviguer).not.toHaveBeenCalled();
  });

  it("lien expiré, ou lien d'un stand : message, aucun paiement", async () => {
    lireStatutPaiementWave.mockResolvedValue({ ...INSCRIPTION, objet: "stand" });
    afficher();
    expect(await screen.findByRole("alert")).toHaveTextContent(/expiré ou invalide/);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("Wave indisponible : message et nouvel essai possible", async () => {
    lireStatutPaiementWave.mockResolvedValue(INSCRIPTION);
    creerSessionWave.mockRejectedValue({ type: "http", status: 503, data: { detail: "Paiement en ligne indisponible" } });
    afficher();
    fireEvent.click(await screen.findByRole("button", { name: /payer/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Paiement en ligne indisponible");
    expect(screen.getByRole("button", { name: /payer/i })).toBeEnabled();
  });
});
