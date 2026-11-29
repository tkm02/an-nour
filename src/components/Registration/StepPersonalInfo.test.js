import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StepPersonalInfo from './StepPersonalInfo';

// Données fictives
const VALIDE = {
  nom: 'TESTNOM',
  prenom: 'Fictif',
  sexe: 'M',
  age: '16',
  contactParent: '0700000000',
  contactSeminariste: '',
  niveauAcademique: '2nde',
  communeHabitation: 'Cocody',
  communeAutre: '',
};

function rendre(donnees = {}) {
  const onNext = jest.fn();
  render(<StepPersonalInfo data={{ ...VALIDE, ...donnees }} onChange={jest.fn()} onNext={onNext} />);
  userEvent.click(screen.getByRole('button', { name: /continuer/i }));
  return onNext;
}

describe('StepPersonalInfo — téléphones (P-29, règle commune)', () => {
  test('caractérisation : un formulaire valide passe à l’étape suivante', () => {
    expect(rendre()).toHaveBeenCalledTimes(1);
  });

  test('contact parent absent : message existant conservé', () => {
    expect(rendre({ contactParent: '' })).not.toHaveBeenCalled();
    expect(screen.getByText('Le contact parent est requis')).toBeInTheDocument();
  });

  test('contact parent qui n’est pas un numéro à 10 chiffres : refusé avec le message commun', () => {
    expect(rendre({ contactParent: '07000' })).not.toHaveBeenCalled();
    expect(screen.getByText(/numéro invalide : 10 chiffres/i)).toBeInTheDocument();
  });

  test('contact séminariste facultatif : vide accepté', () => {
    expect(rendre({ contactSeminariste: '' })).toHaveBeenCalledTimes(1);
  });

  test('contact séminariste renseigné mais invalide : refusé', () => {
    expect(rendre({ contactSeminariste: 'abc' })).not.toHaveBeenCalled();
    expect(screen.getByText(/numéro invalide : 10 chiffres/i)).toBeInTheDocument();
  });
});

describe('StepPersonalInfo — socle d’accessibilité (P-28)', () => {
  test('champs en erreur : aria-invalid, message relié, résumé annoncé et focus sur le premier', () => {
    rendre({ nom: '', contactParent: '' });

    const nom = screen.getByLabelText(/^Nom/);
    expect(nom).toHaveAttribute('aria-invalid', 'true');
    expect(nom).toHaveAccessibleDescription('Le nom est requis');
    expect(nom).toHaveFocus();
    expect(screen.getByLabelText(/^Contact Parent/)).toHaveAccessibleDescription('Le contact parent est requis');
    expect(screen.getByLabelText(/^Prénom/)).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('2 champs sont à corriger.')).toBeInTheDocument();
  });

  test('sexe : groupe nommé, en erreur s’il n’est pas choisi', () => {
    rendre({ sexe: '' });
    const groupe = screen.getByRole('radiogroup', { name: /^Sexe/ });
    expect(groupe).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('radio', { name: /Masculin/ })).toHaveFocus();
  });

  test('niveau : cycles groupés et boutons à état, classe associée à son libellé', () => {
    render(<StepPersonalInfo data={VALIDE} onChange={jest.fn()} onNext={jest.fn()} />);
    expect(screen.getByRole('group', { name: /^Niveau académique/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Sélectionnez votre classe :')).toHaveValue('2nde');
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
  });
});
