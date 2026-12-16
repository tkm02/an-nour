import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import StepHealthInfo from "./StepHealthInfo";
import { CONSENTEMENT_SANTE_REQUIS, DESCRIPTION_SANTE_REQUISE } from "../../utils/inscription/sante";

// Étape santé avec un état réel (comme RegistrationPage : fusion des champs modifiés)
const Etape = ({ initial, onNext }) => {
  const [sante, setSante] = useState(initial);
  return (
    <StepHealthInfo
      data={sante}
      onChange={(champs) => setSante((v) => ({ ...v, ...champs }))}
      onNext={() => onNext(sante)}
      onPrevious={() => {}}
    />
  );
};

const RAS = { allergie: "RAS", antecedentMedical: "Néant" };

describe("StepHealthInfo — consentement santé (TAF lot 4)", () => {
  it("sans donnée de santé : pas de case de consentement, passage direct", () => {
    const onNext = jest.fn();
    render(<Etape initial={RAS} onNext={onNext} />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));
    expect(onNext).toHaveBeenCalled();
  });

  it("allergie déclarée : consentement obligatoire avant de continuer", () => {
    const onNext = jest.fn();
    render(<Etape initial={RAS} onNext={onNext} />);
    fireEvent.click(screen.getByLabelText(/J'ai des allergies/));
    fireEvent.change(screen.getByLabelText("Décrivez vos allergies"), { target: { value: "Arachide (fictif)" } });

    const caseConsentement = screen.getByRole("checkbox", { name: /J'accepte que ces informations de santé/ });
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));
    expect(onNext).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(CONSENTEMENT_SANTE_REQUIS);
    expect(caseConsentement).toHaveAttribute("aria-invalid", "true");
    expect(caseConsentement).toHaveFocus();

    fireEvent.click(caseConsentement);
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));
    expect(onNext).toHaveBeenCalledWith(expect.objectContaining({ allergie: "Arachide (fictif)", consentementSante: true }));
  });

  it("réinscription : données de l'an dernier pré-remplies, consentement redemandé", () => {
    const onNext = jest.fn();
    render(<Etape initial={{ allergie: "RAS", antecedentMedical: "Asthme (fictif)" }} onNext={onNext} />);
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));
    expect(onNext).not.toHaveBeenCalled();
  });

  it("revenir à RAS / Néant retire l'obligation", () => {
    const onNext = jest.fn();
    render(<Etape initial={{ allergie: "Arachide (fictif)", antecedentMedical: "Néant" }} onNext={onNext} />);
    fireEvent.click(screen.getByLabelText(/RAS \(Rien à signaler\)/));
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));
    expect(onNext).toHaveBeenCalled();
  });

  it("revue des lots 3-4 : un retour à RAS décoche le consentement, redemandé pour une autre allergie", () => {
    const onNext = jest.fn();
    render(<Etape initial={{ allergie: "Arachide (fictif)", antecedentMedical: "Néant" }} onNext={onNext} />);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("checkbox")).toBeChecked();

    fireEvent.click(screen.getByLabelText(/RAS \(Rien à signaler\)/));
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));
    expect(onNext).toHaveBeenLastCalledWith(expect.objectContaining({ allergie: "RAS", consentementSante: false }));

    fireEvent.click(screen.getByLabelText(/J'ai des allergies/));
    fireEvent.change(screen.getByLabelText("Décrivez vos allergies"), { target: { value: "Pollen (fictif)" } });
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });
});

describe("StepHealthInfo — description obligatoire", () => {
  it("allergie ou antécédent coché sans description : étape bloquée, message et focus", () => {
    const onNext = jest.fn();
    render(<Etape initial={RAS} onNext={onNext} />);
    fireEvent.click(screen.getByLabelText(/J'ai des allergies/));
    fireEvent.click(screen.getByLabelText(/J'ai des antécédents médicaux/));
    fireEvent.change(screen.getByRole("textbox", { name: "Décrivez vos allergies" }), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));
    expect(onNext).not.toHaveBeenCalled();
    expect(screen.getByText(DESCRIPTION_SANTE_REQUISE.allergie)).toBeInTheDocument();
    expect(screen.getByText(DESCRIPTION_SANTE_REQUISE.antecedentMedical)).toBeInTheDocument();
    const zone = screen.getByRole("textbox", { name: "Décrivez vos allergies" });
    expect(zone).toHaveFocus();
    expect(zone).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(zone, { target: { value: "Arachide (fictif)" } });
    expect(screen.queryByText(DESCRIPTION_SANTE_REQUISE.allergie)).toBeNull();
    fireEvent.click(screen.getByLabelText(/Néant/));
    expect(screen.queryByText(DESCRIPTION_SANTE_REQUISE.antecedentMedical)).toBeNull();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));
    expect(onNext).toHaveBeenCalledWith(expect.objectContaining({ allergie: "Arachide (fictif)", antecedentMedical: "Néant" }));
  });

  it("le texte d'information correspond à l'usage consenti (prise en charge, pas seulement urgence)", () => {
    render(<Etape initial={RAS} onNext={jest.fn()} />);
    expect(screen.queryByText(/uniquement en cas d'urgence/)).toBeNull();
    expect(screen.getByText(/prise en charge du séminariste pendant le séminaire/)).toBeInTheDocument();
  });
});

describe("StepHealthInfo — libellés associés (P-28)", () => {
  it("les choix sont des groupes nommés et les zones de texte ont un nom et une aide reliée", () => {
    render(<Etape initial={{ allergie: "Arachide (fictif)", antecedentMedical: "Asthme (fictif)" }} onNext={jest.fn()} />);
    expect(screen.getByRole("radiogroup", { name: /^Allergies/ })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: /^Antécédents médicaux/ })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Décrivez vos allergies" })).toHaveAccessibleDescription(/Arachides, pénicilline/);
    expect(screen.getByRole("textbox", { name: "Décrivez vos antécédents médicaux" })).toHaveAccessibleDescription(/Asthme, diabète/);
  });
});

describe("StepHealthInfo — longueur des textes (P-22)", () => {
  it("les zones de texte sont limitées à la longueur acceptée par l'API (2000)", () => {
    render(<Etape initial={{ allergie: "Arachide (fictif)", antecedentMedical: "Asthme (fictif)" }} onNext={jest.fn()} />);
    screen.getAllByRole("textbox").forEach((zone) => expect(zone).toHaveAttribute("maxLength", "2000"));
  });
});
