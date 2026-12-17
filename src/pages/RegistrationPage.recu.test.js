// Avertissement avant de quitter l'écran « Inscription confirmée » sans avoir téléchargé le reçu (2026-12-17).
// Étapes simulées (boutons « Suivant ») : seule la logique de RegistrationPage est testée ici. Données fictives.
import { fireEvent, render, screen } from "@testing-library/react";
import RegistrationPage from "./RegistrationPage";
import * as service from "../services/inscription";
import { CLE_INSCRIPTION } from "../utils/inscription/stockage";

const mockBloqueur = { state: "unblocked", reset: jest.fn(), proceed: jest.fn() };
let mockCondition = null;
jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  useBlocker: (condition) => {
    mockCondition = condition;
    return mockBloqueur;
  },
  Link: ({ to, children, ...props }) => <a href={to} {...props}>{children}</a>,
}));
jest.mock("../services/inscription", () => ({
  chargerStatutInscriptions: jest.fn(),
  chargerConfigurationReinscription: jest.fn(),
  rechercherInscription: jest.fn(),
}));
jest.mock("../components/Registration/StepPersonalInfo", () => ({ onNext }) => <button onClick={onNext}>Suivant</button>);
jest.mock("../components/Registration/StepDormitory", () => ({ onNext }) => <button onClick={onNext}>Suivant</button>);
jest.mock("../components/Registration/StepHealthInfo", () => ({ onNext }) => <button onClick={onNext}>Suivant</button>);
jest.mock("../components/Registration/StepPayment", () => ({ onNext }) => <button onClick={onNext}>Suivant</button>);
jest.mock("../components/Registration/StepConfirmation", () => ({ onRecuTelecharge, onNouvelleInscription }) => (
  <>
    <p>Inscription confirmée</p>
    <button onClick={onRecuTelecharge}>Télécharger mon reçu (PDF)</button>
    <button onClick={onNouvelleInscription}>Inscrire une autre personne</button>
  </>
));

const versAccueil = { currentLocation: { pathname: "/inscription" }, nextLocation: { pathname: "/" } };
const quitterOnglet = () => {
  const evenement = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(evenement);
  return evenement.defaultPrevented;
};
const bouton = (name) => screen.getByRole("button", { name, hidden: true }); // <dialog> non géré par jsdom

const allerALaConfirmation = async () => {
  render(<RegistrationPage delaiMinimalMs={0} />);
  await screen.findByText(/Inscriptions ouvertes jusqu'au/);
  fireEvent.click(screen.getByRole("button", { name: "Non, c'est ma première inscription" }));
  for (let i = 0; i < 4; i += 1) fireEvent.click(screen.getByRole("button", { name: "Suivant" }));
  await screen.findByText("Inscription confirmée");
};

beforeEach(() => {
  jest.clearAllMocks();
  mockBloqueur.state = "unblocked";
  window.sessionStorage.clear();
  // Matricule enregistré par l'étape Paiement (stockage de l'onglet)
  window.sessionStorage.setItem(CLE_INSCRIPTION, JSON.stringify({ matricule: "AN26-TEST-001" }));
  service.chargerStatutInscriptions.mockResolvedValue({ open: true, fee: 6000, close_at: "2026-12-02T23:59:59+00:00" });
});

describe("RegistrationPage — reçu pas encore téléchargé", () => {
  it("navigation et fermeture de l'onglet averties, puis plus d'avertissement après le téléchargement", async () => {
    await allerALaConfirmation();
    expect(mockCondition(versAccueil)).toBe(true);
    expect(quitterOnglet()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Télécharger mon reçu (PDF)" }));
    expect(mockCondition(versAccueil)).toBe(false);
    expect(quitterOnglet()).toBe(false);
  });

  it("fenêtre dédiée avec le matricule ; « Rester » et « Quitter » renvoyés au bloqueur", async () => {
    mockBloqueur.state = "blocked";
    await allerALaConfirmation();
    expect(screen.getByText("Quitter sans votre reçu ?")).toBeInTheDocument();
    expect(screen.getByText(/notez au moins votre matricule : AN26-TEST-001/)).toBeInTheDocument();
    fireEvent.click(bouton("Rester sur la page"));
    expect(mockBloqueur.reset).toHaveBeenCalledTimes(1);
    fireEvent.click(bouton("Quitter"));
    expect(mockBloqueur.proceed).toHaveBeenCalledTimes(1);
  });

  it("« Inscrire une autre personne » sans reçu : confirmation, « Rester » garde l'écran", async () => {
    await allerALaConfirmation();
    fireEvent.click(screen.getByRole("button", { name: "Inscrire une autre personne" }));
    expect(screen.getByText("Quitter sans votre reçu ?")).toBeInTheDocument();
    fireEvent.click(bouton("Rester sur la page"));
    expect(screen.queryByText("Quitter sans votre reçu ?")).not.toBeInTheDocument();
    expect(screen.getByText("Inscription confirmée")).toBeInTheDocument();
    expect(quitterOnglet()).toBe(true);
  });
});
