import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StandPaiementPage from "./StandPaiementPage";
import { creerSessionWave, lireInformationsPaiementStand } from "../services/paiementWave";

jest.mock("../services/paiementWave", () => ({
  ...jest.requireActual("../services/paiementWave"),
  creerSessionWave: jest.fn(),
  lireInformationsPaiementStand: jest.fn(),
}));

// Données fictives uniquement
const STAND = { reference: "STD-TEST", entreprise: "Entreprise Fictive", offre: "Stand standard", prix: 25000,
  stands: [], statut: "en_attente", statut_paiement: "non_paye", paiement_en_ligne: true };

const afficher = (url = "/stands/paiement?j=jeton-stand-fictif") => {
  const naviguer = jest.fn();
  render(
    <MemoryRouter initialEntries={[url]}>
      <StandPaiementPage naviguer={naviguer} />
    </MemoryRouter>
  );
  return { naviguer };
};

beforeEach(() => {
  creerSessionWave.mockReset();
  lireInformationsPaiementStand.mockReset();
});

describe("StandPaiementPage", () => {
  it("sans jeton : lien invalide, aucun appel", () => {
    afficher("/stands/paiement");
    expect(screen.getByRole("alert")).toHaveTextContent(/lien de paiement est incomplet/);
    expect(lireInformationsPaiementStand).not.toHaveBeenCalled();
  });

  it("demande non payée (validée avant le paiement en ligne) : détails puis redirection vers Wave", async () => {
    lireInformationsPaiementStand.mockResolvedValue({ ...STAND, statut: "validee", stands: ["A1"] });
    creerSessionWave.mockResolvedValue({ statut: "ouvert", wave_launch_url: "https://pay.wave.com/c/cos-fictif" });
    const { naviguer } = afficher();
    expect(await screen.findByText("STD-TEST")).toBeInTheDocument();
    expect(screen.getByText("A1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /payer 25 000 FCFA avec wave/i }));
    await waitFor(() => expect(naviguer).toHaveBeenCalledWith("https://pay.wave.com/c/cos-fictif"));
    expect(creerSessionWave).toHaveBeenCalledWith("jeton-stand-fictif");
  });

  it("déjà payé côté serveur au clic : page rechargée, pas de redirection", async () => {
    lireInformationsPaiementStand.mockResolvedValueOnce(STAND)
      .mockResolvedValue({ ...STAND, statut_paiement: "paye" });
    creerSessionWave.mockResolvedValue({ statut: "paye", wave_launch_url: null });
    const { naviguer } = afficher();
    fireEvent.click(await screen.findByRole("button", { name: /payer/i }));
    expect(await screen.findByText("Votre demande de stand est payée ✓")).toBeInTheDocument();
    expect(naviguer).not.toHaveBeenCalled();
  });

  it("stand payé : pas de bouton de paiement", async () => {
    lireInformationsPaiementStand.mockResolvedValue({ ...STAND, statut_paiement: "paye" });
    afficher();
    expect(await screen.findByText("Votre demande de stand est payée ✓")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /payer/i })).not.toBeInTheDocument();
  });

  it("demande refusée : paiement impossible, remboursement annoncé si elle était payée", async () => {
    lireInformationsPaiementStand.mockResolvedValue({ ...STAND, statut: "refusee", statut_paiement: "a_rembourser" });
    afficher();
    expect(await screen.findByText(/n'a pas été retenue/)).toBeInTheDocument();
    expect(screen.getByText(/sera remboursé/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /payer/i })).not.toBeInTheDocument();
  });

  it("demande payée en attente d'étude : message adapté", async () => {
    lireInformationsPaiementStand.mockResolvedValue({ ...STAND, statut_paiement: "paye" });
    afficher();
    expect(await screen.findByText(/sera étudiée par l'organisation/)).toBeInTheDocument();
  });

  it("paiement en ligne désactivé : message, pas de bouton", async () => {
    lireInformationsPaiementStand.mockResolvedValue({ ...STAND, paiement_en_ligne: false });
    afficher();
    expect(await screen.findByText(/n'est pas disponible pour le moment/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /payer/i })).not.toBeInTheDocument();
  });

  it("erreur de création de session : message lisible et bouton réactivé", async () => {
    lireInformationsPaiementStand.mockResolvedValue(STAND);
    creerSessionWave.mockRejectedValue({ type: "http", status: 503, data: { detail: "Paiement indisponible (fictif)" } });
    const { naviguer } = afficher();
    fireEvent.click(await screen.findByRole("button", { name: /payer/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Paiement indisponible (fictif)");
    expect(screen.getByRole("button", { name: /payer/i })).toBeEnabled();
    expect(naviguer).not.toHaveBeenCalled();
  });

  it("lien expiré : message de l'API", async () => {
    lireInformationsPaiementStand.mockRejectedValue({ type: "http", status: 400, data: { detail: "Lien expiré (fictif)" } });
    afficher();
    expect(await screen.findByRole("alert")).toHaveTextContent("Lien expiré (fictif)");
  });
});
