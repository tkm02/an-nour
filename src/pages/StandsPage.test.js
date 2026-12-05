// Parcours de la fiche de réservation de stand — service simulé, données fictives uniquement
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import StandsPage from "./StandsPage";
import * as service from "../services/stands";
import { ErreurApi } from "../utils/recensementCo/erreurs";

jest.mock("../services/stands", () => ({
  chargerConfigurationStands: jest.fn(),
  envoyerDemandeStand: jest.fn(),
  envoyerLogoStand: jest.fn(),
}));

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

beforeEach(() => {
  jest.clearAllMocks();
  service.chargerConfigurationStands.mockResolvedValue(CONFIGURATION);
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
  const logo = new File(["logo"], "logo.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText(/Logo de l'entreprise/), { target: { files: [logo] } });
  fireEvent.click(screen.getByRole("button", { name: /Envoyer ma demande/ }));

  expect(await screen.findByText("STAND-TEST26-ABC234")).toBeInTheDocument();
  expect(service.envoyerDemandeStand).toHaveBeenCalledWith(expect.objectContaining({
    telephone: "0701020304", domaine: "Services", electricite: true, nb_stands: 1, nb_accompagnants: 0,
    consentement: true, consentement_version: "test-v1", jeton_formulaire: "jeton-1", site_web: null,
  }));
  expect(service.envoyerLogoStand).toHaveBeenCalledWith("jeton-logo", logo);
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
