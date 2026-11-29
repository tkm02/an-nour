import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StepIdentification from "./StepIdentification";
import StepFiche from "./StepFiche";

// P-33 : un groupe de boutons radio en erreur expose aria-invalid sur le groupe (rôle radiogroup : le rôle radio ne
// le prend pas en charge) ; chaque option reste décrite par le message d'erreur (aria-describedby)

const VIDE_IDENTIFICATION = { ancien_membre: "", nom: "", prenoms: "", telephone: "", commission_precedente: "" };
const VIDE_FICHE = {
  nom: "", prenoms: "", sexe: "", telephone: "", email: "", commission: "", qualite: "",
  allergies: "", antecedents_medicaux: "",
};

test("étape 1 : « ancien membre » non choisi → groupe aria-invalid, options décrites par l'erreur", () => {
  render(
    <StepIdentification
      valeurs={VIDE_IDENTIFICATION}
      onChange={jest.fn()}
      commissionsPrecedentes={[]}
      listeDisponible
      listeEnChargement={false}
      erreursServeur={{}}
      onValider={jest.fn()}
      enCours={false}
      champPiegeRef={{ current: null }}
    />
  );
  const groupe = screen.getByRole("radiogroup");
  expect(groupe).not.toHaveAttribute("aria-invalid");

  userEvent.click(screen.getByRole("button", { name: "Continuer" }));

  expect(groupe).toHaveAttribute("aria-invalid", "true");
  screen.getAllByRole("radio").forEach((option) => {
    expect(option).toHaveAttribute("aria-describedby", "ident-ancien_membre-erreur");
  });
});

test("étape 2 : sexe non choisi → groupe aria-invalid", () => {
  render(
    <StepFiche
      valeurs={VIDE_FICHE}
      onChange={jest.fn()}
      commissions={["Commission fictive"]}
      qualites={[]}
      trouvee={false}
      dejaSoumise={false}
      nonRetrouve={false}
      contact={null}
      photo={{ fichier: null, urlExistante: null, supprimerExistante: false }}
      onChoisirPhoto={jest.fn()}
      onRetirerPhoto={jest.fn()}
      photoEnPreparation={false}
      onPreparationPhoto={jest.fn()}
      erreursServeur={{}}
      onValider={jest.fn()}
      onRetour={jest.fn()}
    />
  );
  const groupe = screen.getByRole("radiogroup");
  expect(groupe).not.toHaveAttribute("aria-invalid");

  userEvent.click(screen.getByRole("button", { name: "Continuer" }));

  expect(groupe).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("radio", { name: "Féminin" })).toHaveAttribute("aria-describedby", "fiche-sexe-erreur");
});
