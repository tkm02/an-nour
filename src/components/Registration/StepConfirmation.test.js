// Écran « Inscription confirmée » : le reçu n'est signalé téléchargé qu'une fois produit (2026-12-17). Données fictives.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StepConfirmation from "./StepConfirmation";
import PDFGenerator from "../PDFGenerator";

jest.mock("../PDFGenerator", () => ({ __esModule: true, default: { generateRegistrationPDF: jest.fn() } }));
jest.mock("qrcode", () => ({ __esModule: true, default: { toDataURL: () => Promise.resolve("data:image/png;base64,QR") } }));

const DONNEES = {
  matricule: "AN26-TEST-001",
  personalInfo: { nom: "Testnom", prenom: "Fictif", sexe: "M", age: "16", niveauAcademique: "Seconde" },
  dormitoryInfo: { dortoir: "Dortoir fictif" },
  healthInfo: {},
  paymentInfo: { amount: 7000 },
};

const afficher = () => {
  const onRecuTelecharge = jest.fn();
  render(<StepConfirmation data={DONNEES} onRecuTelecharge={onRecuTelecharge} />, { wrapper: MemoryRouter });
  return { onRecuTelecharge };
};

beforeEach(() => window.sessionStorage.clear());

test("reçu produit : onRecuTelecharge appelé", async () => {
  PDFGenerator.generateRegistrationPDF.mockResolvedValue(undefined);
  const { onRecuTelecharge } = afficher();
  fireEvent.click(screen.getByRole("button", { name: "Télécharger mon reçu (PDF)" }));
  await waitFor(() => expect(onRecuTelecharge).toHaveBeenCalledTimes(1));
});

test("reçu en échec : message, onRecuTelecharge non appelé", async () => {
  PDFGenerator.generateRegistrationPDF.mockRejectedValue(new Error("pdf"));
  const { onRecuTelecharge } = afficher();
  fireEvent.click(screen.getByRole("button", { name: "Télécharger mon reçu (PDF)" }));
  expect(await screen.findByText(/Le reçu n'a pas pu être généré/)).toBeInTheDocument();
  expect(onRecuTelecharge).not.toHaveBeenCalled();
});
