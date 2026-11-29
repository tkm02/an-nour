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
