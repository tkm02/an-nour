import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import VisitorRegistrationPage from './VisitorRegistrationPage';
import { createVisitor } from '../services/api';

jest.mock('../services/api', () => ({ createVisitor: jest.fn() }));

// Données fictives uniquement
const remplir = (contact = '+225 07 00 00 00 00') => {
  userEvent.type(screen.getByLabelText(/^Nom/), 'Test');
  userEvent.type(screen.getByLabelText(/^Prénom/), 'Awa');
  userEvent.type(screen.getByLabelText(/^Téléphone/), contact);
};
const envoyer = () => userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

beforeEach(() => {
  jest.clearAllMocks();
  render(<VisitorRegistrationPage />, { wrapper: MemoryRouter });
});

test('champs vides : message sous chaque champ, focus sur le premier, aucun envoi', () => {
  envoyer();
  expect(screen.getByLabelText(/^Nom/)).toHaveFocus();
  expect(screen.getByLabelText(/^Nom/)).toHaveAccessibleDescription(/nom est obligatoire/i);
  expect(screen.getByLabelText(/^Téléphone/)).toHaveAttribute('aria-invalid', 'true');
  expect(createVisitor).not.toHaveBeenCalled();
});

test('numéro collé avec indicatif : envoyé sur 10 chiffres, confirmation annoncée, formulaire vidé', async () => {
  createVisitor.mockResolvedValue({ id: 'visiteur-fictif' });
  remplir();
  envoyer();
  expect(await screen.findByRole('status')).toHaveTextContent(/inscription visiteur est enregistrée/i);
  expect(createVisitor).toHaveBeenCalledWith({ nom: 'Test', prenom: 'Awa', contact: '0700000000' });
  expect(screen.getByLabelText(/^Nom/)).toHaveValue('');
});

test('refus de validation de l’API : message en français, saisie conservée', async () => {
  createVisitor.mockResolvedValue({ detail: [{ msg: 'String should have at most 80 characters' }] });
  remplir('0700000000');
  envoyer();
  const alerte = await screen.findByRole('alert');
  expect(alerte).toHaveTextContent("n'a pas pu être enregistrée");
  expect(alerte).not.toHaveTextContent(/String should/);
  await waitFor(() => expect(screen.getByLabelText(/^Nom/)).toHaveValue('Test'));
});
