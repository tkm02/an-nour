// Parcours de la fiche de réservation de stand — service simulé, données fictives uniquement
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import StandsPage from "./StandsPage";
import * as service from "../services/stands";
import { ErreurApi } from "../utils/recensementCo/erreurs";
import { ErreurPhoto } from "../utils/recensementCo/photo";
import { compresserLogo } from "../utils/stands/logo";

jest.mock("../services/stands", () => ({
  chargerConfigurationStands: jest.fn(),
  envoyerDemandeStand: jest.fn(),
  envoyerLogoStand: jest.fn(),
}));

// Compression simulée (pas de canvas dans jsdom) : le fichier « compressé » est distinct du fichier choisi
jest.mock("../utils/stands/logo", () => ({ compresserLogo: jest.fn() }));
const LOGO_CHOISI = new File(["logo-original"], "logo.png", { type: "image/png" });
const LOGO_COMPRESSE = new File(["logo-jpeg"], "logo.jpg", { type: "image/jpeg" });

const CONFIGURATION = {
  ouvert: true,
  edition: { code: "TEST26", libelle: "Édition de test" },
  domaines: ["Alimentation et boissons", "Services", "Autre"],
  nb_stands_max: 5,
  nb_accompagnants_max: 10,
  jeton_formulaire: "jeton-1",
  consentement_version: "test-v1",
};

const saisir = (libelle, valeur) => fireEvent.change(screen.getByLabelText(libelle, { exact: false }), { target: { value: valeur } });

const remplir = () => {
  saisir("Nom et prénoms", "Kone Awa Fictive");
  saisir("Nom de l'entreprise", "Délices Fictifs");
  saisir("Domaine d'activité", "Services");
  saisir("Numéro de téléphone", "07 01 02 03 04");
  saisir("Adresse e-mail", "awa@exemple.ci");
  saisir("Description des produits", "Services fictifs de démonstration");
  fireEvent.click(screen.getByLabelText("Oui"));
  fireEvent.click(screen.getByLabelText(/J'accepte/));
};

const choisirLogo = () => fireEvent.change(screen.getByLabelText("Fichier du logo"), { target: { files: [LOGO_CHOISI] } });

beforeEach(() => {
  jest.clearAllMocks();
  service.chargerConfigurationStands.mockResolvedValue(CONFIGURATION);
  compresserLogo.mockResolvedValue(LOGO_COMPRESSE);
});

test("formulaire fermé : message d'information, aucun champ", async () => {
  service.chargerConfigurationStands.mockResolvedValue({ ...CONFIGURATION, ouvert: false });
  render(<StandsPage />);
  expect(await screen.findByText(/ne sont pas ouvertes/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Envoyer/ })).not.toBeInTheDocument();
});

test("champs manquants signalés, aucune requête envoyée", async () => {
  render(<StandsPage />);
  fireEvent.click(await screen.findByRole("button", { name: /Envoyer ma demande/ }));
  expect(await screen.findByText(/sont à corriger/)).toBeInTheDocument();
  expect(screen.getByText(/Votre accord est nécessaire/)).toBeInTheDocument();
  expect(service.envoyerDemandeStand).not.toHaveBeenCalled();
});

test("demande envoyée : référence affichée, logo envoyé avec le jeton", async () => {
  service.envoyerDemandeStand.mockResolvedValue({
    reference: "STAND-TEST26-ABC234", statut: "en_attente", jeton_logo: "jeton-logo", email_envoye: true,
  });
  service.envoyerLogoStand.mockResolvedValue({ reference: "STAND-TEST26-ABC234" });
  render(<StandsPage />);
  await screen.findByRole("button", { name: /Envoyer ma demande/ });
  remplir();
  choisirLogo();
  await screen.findByText(/Logo prêt/);
  fireEvent.click(screen.getByRole("button", { name: /Envoyer ma demande/ }));

  expect(await screen.findByText("STAND-TEST26-ABC234")).toBeInTheDocument();
  expect(service.envoyerDemandeStand).toHaveBeenCalledWith(expect.objectContaining({
    telephone: "0701020304", domaine: "Services", electricite: true, nb_stands: 1, nb_accompagnants: 0,
    consentement: true, consentement_version: "test-v1", jeton_formulaire: "jeton-1", site_web: null,
  }));
  expect(compresserLogo).toHaveBeenCalledWith(LOGO_CHOISI);
  expect(service.envoyerLogoStand).toHaveBeenCalledWith("jeton-logo", LOGO_COMPRESSE);
  expect(screen.getByText(/logo a bien été reçu/)).toBeInTheDocument();
  expect(screen.getByText(/email de confirmation/)).toBeInTheDocument();
});

test("demande déjà existante pour ce numéro : message de l'API", async () => {
  service.envoyerDemandeStand.mockRejectedValue(new ErreurApi("http", {
    status: 409, data: { detail: "Une demande de stand existe déjà pour ce numéro de téléphone" },
  }));
  render(<StandsPage />);
  await screen.findByRole("button", { name: /Envoyer ma demande/ });
  remplir();
  fireEvent.click(screen.getByRole("button", { name: /Envoyer ma demande/ }));
  expect(await screen.findByText(/existe déjà pour ce numéro/)).toBeInTheDocument();
});

test("formulaire expiré : configuration rechargée, réponses conservées", async () => {
  service.envoyerDemandeStand.mockRejectedValue(new ErreurApi("http", { status: 400, data: { detail: "Formulaire expiré" } }));
  render(<StandsPage />);
  await screen.findByRole("button", { name: /Envoyer ma demande/ });
  remplir();
  fireEvent.click(screen.getByRole("button", { name: /Envoyer ma demande/ }));
  expect(await screen.findByText(/vos réponses sont conservées/)).toBeInTheDocument();
  await waitFor(() => expect(service.chargerConfigurationStands).toHaveBeenCalledTimes(2));
  expect(screen.getByLabelText("Nom et prénoms", { exact: false })).toHaveValue("Kone Awa Fictive");
});

describe("logo : même champ que la photo du recensement CO", () => {
  const original = URL.createObjectURL;
  const revoquer = URL.revokeObjectURL;
  // recréées avant chaque test (resetMocks de CRA), rétablies après le bloc : le démontage révoque encore l'URL
  beforeEach(() => {
    URL.createObjectURL = jest.fn(() => "blob:apercu-logo");
    URL.revokeObjectURL = jest.fn();
  });
  afterAll(() => {
    URL.createObjectURL = original;
    URL.revokeObjectURL = revoquer;
  });

  test("cadre vide, puis aperçu du logo entier, changement et retrait", async () => {
    render(<StandsPage />);
    await screen.findByRole("button", { name: /Envoyer ma demande/ });
    expect(screen.getByRole("img", { name: "Aucun logo choisi" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retirer le logo" })).not.toBeInTheDocument();

    choisirLogo();
    const apercu = await screen.findByRole("img", { name: "Aperçu du logo choisi" });
    expect(apercu).toHaveAttribute("src", "blob:apercu-logo");
    expect(screen.getByRole("button", { name: "Changer de logo" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retirer le logo" }));
    expect(screen.getByRole("img", { name: "Aucun logo choisi" })).toBeInTheDocument();
    expect(screen.queryByText(/Logo prêt/)).not.toBeInTheDocument();
  });

  test("logo retiré : demande envoyée sans logo", async () => {
    service.envoyerDemandeStand.mockResolvedValue({
      reference: "STAND-TEST26-SANS01", statut: "en_attente", jeton_logo: "jeton-logo", email_envoye: false,
    });
    render(<StandsPage />);
    await screen.findByRole("button", { name: /Envoyer ma demande/ });
    remplir();
    choisirLogo();
    await screen.findByText(/Logo prêt/);
    fireEvent.click(screen.getByRole("button", { name: "Retirer le logo" }));
    fireEvent.click(screen.getByRole("button", { name: /Envoyer ma demande/ }));
    expect(await screen.findByText("STAND-TEST26-SANS01")).toBeInTheDocument();
    expect(service.envoyerLogoStand).not.toHaveBeenCalled();
  });

  test("logo refusé : message affiché, aucun aperçu", async () => {
    compresserLogo.mockRejectedValue(new ErreurPhoto("Format non accepté : JPEG, PNG ou WEBP."));
    render(<StandsPage />);
    await screen.findByRole("button", { name: /Envoyer ma demande/ });
    choisirLogo();
    expect(await screen.findByText(/Format non accepté/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Aucun logo choisi" })).toBeInTheDocument();
  });

  test("pendant la préparation du logo, l'envoi est bloqué", async () => {
    let terminer;
    compresserLogo.mockReturnValue(new Promise((resolve) => (terminer = resolve)));
    render(<StandsPage />);
    await screen.findByRole("button", { name: /Envoyer ma demande/ });
    remplir();
    choisirLogo();
    // deux boutons portent alors ce libellé : celui du champ logo et celui de l'envoi (désactivé)
    const occupes = await screen.findAllByRole("button", { name: "Préparation du logo…" });
    expect(occupes).toHaveLength(2);
    const soumettre = occupes.find((bouton) => bouton.type === "submit");
    expect(soumettre).toBeDisabled();
    fireEvent.click(soumettre);
    expect(service.envoyerDemandeStand).not.toHaveBeenCalled();
    await act(async () => terminer(LOGO_COMPRESSE));
    expect(screen.getByRole("button", { name: "Envoyer ma demande" })).toBeEnabled();
  });
});
