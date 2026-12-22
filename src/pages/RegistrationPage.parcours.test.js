import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import RegistrationPage from "./RegistrationPage";
import * as service from "../services/inscription";

// Caractérisation de l'enchaînement des étapes (dette P-05, lot 5 du 2026-12-22) : chaque étape a ses propres
// tests ; ici, seules les règles de la page sont vérifiées (Pépinière, dortoir, données transmises au paiement,
// confirmation). Les étapes Dortoir, Paiement et Confirmation sont simulées pour isoler ces règles.
const mockNaviguer = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNaviguer,
  useBlocker: () => ({ state: "unblocked", reset: jest.fn(), proceed: jest.fn() }),
  Link: ({ to, children, ...props }) => <a href={to} {...props}>{children}</a>,
}));
jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock("../components/PDFGenerator", () => ({ generateRegistrationPDF: jest.fn() }));
jest.mock("../services/inscription", () => ({
  chargerStatutInscriptions: jest.fn(),
  chargerConfigurationReinscription: jest.fn(),
  rechercherInscription: jest.fn(),
}));

const mockDortoir = jest.fn();
jest.mock("../components/Registration/StepDormitory", () => (props) => {
  mockDortoir(props);
  return (
    <div>
      <h2>Dortoir (simulé)</h2>
      <button type="button" onClick={() => { props.onChange({ dortoir: "D-TEST", dortoirId: "id-d-test" }); props.onNext(); }}>
        Choisir D-TEST
      </button>
      <button type="button" onClick={props.onPrevious}>Retour dortoir</button>
    </div>
  );
});
const mockPaiement = jest.fn();
jest.mock("../components/Registration/StepPayment", () => (props) => {
  mockPaiement(props);
  return (
    <div>
      <h2>Paiement (simulé)</h2>
      <button type="button" onClick={() => { props.onPaiementConfirme(6000); props.onNext(); }}>Paiement confirmé</button>
      <button type="button" onClick={props.onPrevious}>Retour paiement</button>
    </div>
  );
});
const mockConfirmation = jest.fn();
jest.mock("../components/Registration/StepConfirmation", () => (props) => {
  mockConfirmation(props);
  return <h2>Confirmation (simulée)</h2>;
});

// Données fictives uniquement
const FICHE = {
  nom: "TEST",
  prenom: "Ali",
  sexe: "M",
  date_naissance: null,
  age_precedent: 7, // → 8 ans : Pépinière
  niveau_academique: "CE1",
  commune_habitation: "Cocody",
  contact_parent: "0700000000",
  contact_seminariste: null,
  allergie: "Arachide (fictif)",
  antecedent_medical: null,
  matricule_precedent: "AN25-TEST-001",
};
const retrouve = (fiche = {}) => ({
  resultat: "trouve",
  jeton_reinscription: "jeton-reinscription-fictif",
  fiche: { ...FICHE, ...fiche },
  deja_inscrit: false,
  matricule_actuel: null,
});

const saisir = (libelle, valeur) => fireEvent.change(screen.getByLabelText(libelle), { target: { value: valeur } });
const cliquer = (nom) => fireEvent.click(screen.getByRole("button", { name: nom }));
// Allergie renseignée (fiche fictive) : le consentement santé est exigé avant de continuer
const validerSante = async () => {
  await screen.findByRole("heading", { name: "Informations de santé" });
  fireEvent.click(screen.getByRole("checkbox", { name: /J'accepte que ces informations de santé/ }));
  cliquer("Continuer");
};
const dernierAppel = (simulation) => simulation.mock.calls[simulation.mock.calls.length - 1][0];

// Parcours « Oui, j'étais inscrit(e) » : l'étape 1 est pré-remplie par la fiche retrouvée (données fictives)
const etapeUnePreRemplie = async (fiche) => {
  service.rechercherInscription.mockResolvedValue(retrouve(fiche));
  render(<RegistrationPage delaiMinimalMs={0} />);
  cliquer("Oui, j'étais inscrit(e)");
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Rechercher" })).not.toHaveAttribute("aria-disabled")
  );
  saisir(/^Nom du séminariste/, "Test");
  saisir(/^Prénom\(s\) du séminariste/, "Ali");
  saisir(/^Téléphone/, "07 00 00 00 00");
  saisir(/^Matricule de l'an dernier/, "AN25-TEST-001");
  cliquer("Rechercher");
  await screen.findByText("Nous avons retrouvé votre inscription de l'an dernier");
};

beforeEach(() => {
  jest.clearAllMocks();
  window.sessionStorage.clear();
  window.localStorage.clear();
  service.chargerStatutInscriptions.mockResolvedValue({ open: true, fee: 6000, close_at: "2026-12-02T23:59:59+00:00" });
  service.chargerConfigurationReinscription.mockResolvedValue({ ouvert: true, jeton_formulaire: "jeton-formulaire-fictif" });
});

describe("RegistrationPage — enchaînement des étapes (P-05)", () => {
  it("Pépinière garçon (8 ans) : dortoir PEPINIERE-G attribué, étape Dortoir jamais affichée", async () => {
    await etapeUnePreRemplie();
    cliquer("Continuer");
    await screen.findByRole("heading", { name: "Informations de santé" });
    expect(screen.getByText("Étape 3 sur 5")).toBeInTheDocument();
    await validerSante();

    await screen.findByRole("heading", { name: "Paiement (simulé)" });
    expect(mockDortoir).not.toHaveBeenCalled();
    const props = dernierAppel(mockPaiement);
    expect(props.data.dormitoryInfo).toEqual({
      dortoir: "PEPINIERE-G", dortoirId: "PEPINIERE-G", dortoirCode: "PEPINIERE-G", matricule: "",
    });
    expect(props.data.personalInfo).toMatchObject({ nom: "TEST", prenom: "Ali", sexe: "M", age: "8" }); // âge transmis en texte (champ de formulaire)
    expect(props.data.healthInfo).toMatchObject({ allergie: "Arachide (fictif)", consentementSante: true });
    expect(props.montant).toBe(6000);
    expect(props.jetonReinscription).toBe("jeton-reinscription-fictif");
  });

  it("Pépinière fille (9 ans) : dortoir PEPINIERE-F", async () => {
    await etapeUnePreRemplie({ sexe: "F", age_precedent: 8 });
    cliquer("Continuer");
    await validerSante();

    await screen.findByRole("heading", { name: "Paiement (simulé)" });
    expect(dernierAppel(mockPaiement).data.dormitoryInfo.dortoir).toBe("PEPINIERE-F");
  });

  it("12 ans et plus : étape Dortoir avec le sexe saisi, choix transmis au paiement, retour possible", async () => {
    await etapeUnePreRemplie({ sexe: "F", age_precedent: 13 });
    cliquer("Continuer");

    await screen.findByRole("heading", { name: "Dortoir (simulé)" });
    expect(screen.getByText("Étape 2 sur 5")).toBeInTheDocument();
    expect(dernierAppel(mockDortoir).sexe).toBe("F");
    cliquer("Retour dortoir");
    expect(screen.getByLabelText(/^Nom/)).toHaveValue("TEST");

    cliquer("Continuer");
    await screen.findByRole("heading", { name: "Dortoir (simulé)" });
    cliquer("Choisir D-TEST");
    await screen.findByRole("heading", { name: "Informations de santé" });
    cliquer("Précédent"); // hors Pépinière : retour à l'étape Dortoir, pas à l'étape 1
    await screen.findByRole("heading", { name: "Dortoir (simulé)" });
    cliquer("Choisir D-TEST");
    await validerSante();

    await screen.findByRole("heading", { name: "Paiement (simulé)" });
    expect(dernierAppel(mockPaiement).data.dormitoryInfo).toMatchObject({ dortoir: "D-TEST", dortoirId: "id-d-test" });
  });

  it("paiement confirmé : étape Confirmation avec le montant payé, plus de retour au paiement", async () => {
    await etapeUnePreRemplie();
    cliquer("Continuer");
    await validerSante();
    await screen.findByRole("heading", { name: "Paiement (simulé)" });
    expect(dernierAppel(mockPaiement).data.paymentInfo).toEqual({ status: "pending", amount: null });

    cliquer("Paiement confirmé");

    await screen.findByRole("heading", { name: "Confirmation (simulée)" });
    expect(screen.getByText("Étape 5 sur 5")).toBeInTheDocument();
    expect(dernierAppel(mockConfirmation).data.paymentInfo).toEqual({ status: "paye", amount: 6000 });
    expect(screen.queryByRole("button", { name: "Retour paiement" })).not.toBeInTheDocument();
  });
});
