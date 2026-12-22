// Dette B-52 : texte de consentement du recensement CO selon la version renvoyée par l'API
import React from "react";
import { render, screen } from "@testing-library/react";
import { InformationDonnees, VERSION_CONSENTEMENT_V1 } from "./StepRecapitulatif";

describe("InformationDonnees", () => {
  it("version 2026-11-co-v2 : accès Santé et administration, conservation jusqu'à l'édition suivante", () => {
    render(<InformationDonnees version="2026-11-co-v2" />);
    expect(screen.getByText(/commission Santé et à l'administration du séminaire/)).toBeInTheDocument();
    expect(screen.getByText(/jusqu'à la clôture de l'édition suivante/)).toBeInTheDocument();
    expect(screen.getByText("Version du texte : 2026-11-co-v2")).toBeInTheDocument();
  });

  it("version 2026-11-co-v1 (API non encore mise à jour) : texte d'origine inchangé", () => {
    render(<InformationDonnees version={VERSION_CONSENTEMENT_V1} />);
    expect(screen.getByText("L'accès aux données de santé est limité à la commission Santé.")).toBeInTheDocument();
    expect(screen.getByText(/précisée par l'administration du séminaire/)).toBeInTheDocument();
  });

  it("version inconnue ou absente : texte le plus récent", () => {
    render(<InformationDonnees version={undefined} />);
    expect(screen.getByText(/commission Santé et à l'administration du séminaire/)).toBeInTheDocument();
    expect(screen.queryByText(/Version du texte/)).toBeNull();
  });
});
