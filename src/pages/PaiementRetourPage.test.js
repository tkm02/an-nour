import { fireEvent, screen, waitFor } from "@testing-library/react";
import PaiementRetourPage from "./PaiementRetourPage";
import PDFGenerator from "../components/PDFGenerator";
import {
  CANAL_PAIEMENT, creerSessionWave, lireInformationsPaiementStand, lireStatutPaiementWave,
} from "../services/paiementWave";
import { installerCanalFactice } from "../testUtils/canalFactice";
import { rendreAvecRouteur } from "../testUtils/routeur";

jest.mock("../services/paiementWave", () => ({
  ...jest.requireActual("../services/paiementWave"),
  creerSessionWave: jest.fn(),
  lireStatutPaiementWave: jest.fn(),
  lireInformationsPaiementStand: jest.fn(),
}));
jest.mock("../components/PDFGenerator", () => ({ __esModule: true, default: { generateStandReceiptPDF: jest.fn() } }));

// Données fictives uniquement
const STATUT = { objet: "inscription", reference: "AN26-TEST-001", montant: 6000, statut: "en_attente", message: null };

const afficher = (url = "/paiement/retour?j=jeton-fictif", props = {}) => {
  const naviguer = jest.fn();
  const fermerOnglet = jest.fn();
  const { routeur } = rendreAvecRouteur(
    <PaiementRetourPage intervalleMs={10} essaisMax={3} naviguer={naviguer} fermerOnglet={fermerOnglet}
      delaiFermetureMs={0} {...props} />,
    url
  );
  return { naviguer, fermerOnglet, routeur };
};

/** Onglet du formulaire simulé : répond « present » pour sa référence seulement. */
const ongletFormulaire = (reference) => {
  const canal = new BroadcastChannel(CANAL_PAIEMENT);
  canal.onmessage = ({ data }) => {
    if (data?.type === "verifier" && data.reference === reference) canal.postMessage({ type: "present", reference });
  };
  return canal;
};

let canaux;
beforeEach(() => {
  canaux = installerCanalFactice();
  creerSessionWave.mockReset();
  lireStatutPaiementWave.mockReset();
  lireInformationsPaiementStand.mockReset();
  PDFGenerator.generateStandReceiptPDF.mockReset();
});
afterEach(() => canaux.restaurer());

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
    expect(screen.getByText(/est payée\s+et validée/)).toBeInTheDocument();
    expect(lireStatutPaiementWave).toHaveBeenCalledWith("jeton-fictif");
  });

  it("inscription payée en retard, dortoir complet : message de l'API affiché", async () => {
    lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "paye", message: "Le dortoir choisi est complet" });
    afficher();
    expect(await screen.findByText("Paiement confirmé ✓")).toBeInTheDocument();
    expect(screen.getByText("Le dortoir choisi est complet")).toBeInTheDocument();
    expect(screen.queryByText(/et validée/)).not.toBeInTheDocument();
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

  describe("retour à l'onglet du formulaire (2026-12-17)", () => {
    it("onglet de l'inscription ouvert : prévenu, puis cette page se ferme pour y ramener", async () => {
      ongletFormulaire("AN26-TEST-001");
      lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "paye" });
      const { fermerOnglet } = afficher();
      expect(await screen.findByText(/Retour à l'onglet de votre inscription/)).toBeInTheDocument();
      await waitFor(() => expect(fermerOnglet).toHaveBeenCalledTimes(1));
    });

    it("onglet du formulaire fermé (ou autre paiement) : la page reste ouverte avec ses consignes", async () => {
      ongletFormulaire("AN26-TEST-999");
      lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "paye" });
      const { fermerOnglet } = afficher();
      expect(await screen.findByText(/revenez-y pour le télécharger/)).toBeInTheDocument();
      await new Promise((r) => setTimeout(r, 30));
      expect(fermerOnglet).not.toHaveBeenCalled();
    });

    it("paiement non confirmé : aucun signal, aucune fermeture", async () => {
      const recu = jest.fn();
      const ecoute = new BroadcastChannel(CANAL_PAIEMENT);
      ecoute.onmessage = recu;
      lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "echec" });
      const { fermerOnglet } = afficher("/paiement/retour?j=jeton-fictif&echec=1");
      expect(await screen.findByText(/Le paiement n'a pas abouti/)).toBeInTheDocument();
      await new Promise((r) => setTimeout(r, 30));
      expect(recu).not.toHaveBeenCalled();
      expect(fermerOnglet).not.toHaveBeenCalled();
    });
  });

  describe("reçu de paiement d'un stand depuis cette page", () => {
    const STAND_PAYE = { ...STATUT, objet: "stand", reference: "STD-TEST", montant: 25000, statut: "paye" };
    const INFOS = { reference: "STD-TEST", entreprise: "Entreprise fictive", offre: "Grand stand", prix: 25000,
      stands: [], statut: "en_attente", statut_paiement: "paye", paiement_en_ligne: true };

    it("téléchargeable avec la référence, l'entreprise, l'offre et le montant payé", async () => {
      lireStatutPaiementWave.mockResolvedValue(STAND_PAYE);
      lireInformationsPaiementStand.mockResolvedValue(INFOS);
      afficher();
      fireEvent.click(await screen.findByRole("button", { name: "Télécharger le reçu de paiement (PDF)" }));
      await waitFor(() => expect(PDFGenerator.generateStandReceiptPDF).toHaveBeenCalledWith({
        reference: "STD-TEST", entreprise: "Entreprise fictive", offre: "Grand stand", montant: 25000,
        statut: "en_attente", stands: [],
      }));
      expect(lireInformationsPaiementStand).toHaveBeenCalledWith("jeton-fictif");
    });

    it("informations indisponibles : message lisible", async () => {
      lireStatutPaiementWave.mockResolvedValue(STAND_PAYE);
      lireInformationsPaiementStand.mockRejectedValue({ type: "reseau" });
      afficher();
      fireEvent.click(await screen.findByRole("button", { name: "Télécharger le reçu de paiement (PDF)" }));
      expect(await screen.findByText(/Impossible de contacter le serveur/)).toBeInTheDocument();
      expect(PDFGenerator.generateStandReceiptPDF).not.toHaveBeenCalled();
    });

    it("inscription : pas de reçu sur cette page (données personnelles absentes)", async () => {
      lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "paye" });
      afficher();
      await screen.findByText("Paiement confirmé ✓");
      expect(screen.queryByRole("button", { name: /Télécharger le reçu/ })).not.toBeInTheDocument();
    });
  });

  describe("avertissement avant de quitter sans le reçu d'un stand (2026-12-17)", () => {
    const STAND_PAYE = { ...STATUT, objet: "stand", reference: "STD-TEST", montant: 25000, statut: "paye" };
    const quitterOnglet = () => {
      const evenement = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(evenement);
      return evenement.defaultPrevented;
    };

    it("stand payé, onglet du formulaire absent : averti jusqu'au téléchargement du reçu", async () => {
      lireStatutPaiementWave.mockResolvedValue(STAND_PAYE);
      lireInformationsPaiementStand.mockResolvedValue({ reference: "STD-TEST", entreprise: "E", offre: "O", prix: 1,
        stands: [], statut: "en_attente" });
      afficher();
      await screen.findByRole("button", { name: "Télécharger le reçu de paiement (PDF)" });
      expect(quitterOnglet()).toBe(true);
      fireEvent.click(screen.getByRole("link", { name: "Retour à l'accueil" }));
      expect(await screen.findByText("Quitter sans votre reçu ?")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Rester sur la page", hidden: true }));
      fireEvent.click(screen.getByRole("button", { name: "Télécharger le reçu de paiement (PDF)" }));
      await waitFor(() => expect(quitterOnglet()).toBe(false));
    });

    it("onglet du formulaire ouvert (il propose le reçu) : aucun avertissement ici", async () => {
      ongletFormulaire("STD-TEST");
      lireStatutPaiementWave.mockResolvedValue(STAND_PAYE);
      afficher();
      expect(await screen.findByText(/Retour à l'onglet de votre demande/)).toBeInTheDocument();
      expect(quitterOnglet()).toBe(false);
    });

    it("inscription : pas de reçu ici, aucun avertissement", async () => {
      lireStatutPaiementWave.mockResolvedValue({ ...STATUT, statut: "paye" });
      afficher();
      await screen.findByText("Paiement confirmé ✓");
      expect(quitterOnglet()).toBe(false);
    });
  });
});
