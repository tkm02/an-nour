import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import FeedbackPage from './FeedbackPage';
import { createFeedback } from '../services/api';

jest.mock('../services/api', () => ({ createFeedback: jest.fn() }));

const rendre = () =>
  render(
    <MemoryRouter>
      <FeedbackPage />
    </MemoryRouter>
  );

describe('FeedbackPage — notes accessibles au clavier (P-25)', () => {
  test.each([
    'Note globale du séminaire',
    'Qualité de la nourriture',
    'Confort des dortoirs',
    'Qualité des formations',
    'Qualité du contenu',
  ])('« %s » est un groupe de 5 radios nommés', (libelle) => {
    rendre();
    const groupe = screen.getByRole('radiogroup', { name: libelle });
    const radios = within(groupe).getAllByRole('radio');

    expect(radios).toHaveLength(5);
    expect(within(groupe).getByRole('radio', { name: '1 sur 5' })).toBeInTheDocument();
    expect(within(groupe).getByRole('radio', { name: '5 sur 5' })).toBeInTheDocument();
  });

  test('note globale choisie au clavier (focus puis Espace)', () => {
    rendre();
    const groupe = screen.getByRole('radiogroup', { name: 'Note globale du séminaire' });
    const quatre = within(groupe).getByRole('radio', { name: '4 sur 5' });

    quatre.focus();
    userEvent.keyboard(' ');

    expect(quatre).toBeChecked();
    expect(within(groupe).getAllByRole('radio').filter((r) => r.checked)).toEqual([quatre]);
  });

  test('le clic souris sur l’étoile reste fonctionnel', () => {
    rendre();
    const groupe = screen.getByRole('radiogroup', { name: 'Qualité de la nourriture' });
    // Clic sur le glyphe ★ (masqué aux lecteurs d'écran) : l'événement remonte au gestionnaire de l'étoile
    userEvent.click(within(groupe).getAllByText('★')[2]);

    expect(within(groupe).getByRole('radio', { name: '3 sur 5' })).toBeChecked();
  });

  test('échelle « Qualité du contenu » au clavier', () => {
    rendre();
    const groupe = screen.getByRole('radiogroup', { name: 'Qualité du contenu' });
    const deux = within(groupe).getByRole('radio', { name: '2 sur 5' });

    deux.focus();
    userEvent.keyboard(' ');

    expect(deux).toBeChecked();
    expect(within(groupe).getAllByRole('radio').filter((r) => r.checked)).toEqual([deux]);
  });
});

describe('FeedbackPage — libellés associés (P-28)', () => {
  test('chaque champ et chaque groupe de choix a un nom accessible', () => {
    rendre();
    expect(screen.getByRole('radiogroup', { name: 'Sexe' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'La durée du séminaire était-elle appropriée ?' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Recommanderiez-vous ce séminaire ?' })).toBeInTheDocument();
    expect(screen.getByLabelText("Comment jugez-vous l'organisation ? (0-10)")).toHaveAttribute('type', 'range');
    expect(screen.getByLabelText("Qu'avez-vous le plus apprécié ?").tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText('Que pouvons-nous améliorer ?').tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText('Votre nom (facultatif)')).toHaveAttribute('type', 'text');
  });
});

describe('FeedbackPage — contrôle avant envoi (2026-12-15)', () => {
  beforeEach(() => jest.clearAllMocks());
  const choisir = (groupe, option) =>
    userEvent.click(within(screen.getByRole('radiogroup', { name: groupe })).getByRole('radio', { name: option }));
  const envoyer = () => userEvent.click(screen.getByRole('button', { name: 'Envoyer mon avis' }));

  test('réponses manquantes : message par question, focus sur la première, aucun envoi', () => {
    rendre();
    choisir('Sexe', 'Femme');
    envoyer();
    expect(createFeedback).not.toHaveBeenCalled();
    const note = screen.getByRole('radiogroup', { name: 'Note globale du séminaire' });
    expect(note).toHaveAttribute('aria-describedby', 'avis-globalRating-erreur');
    expect(within(note).getByRole('radio', { name: '1 sur 5' })).toHaveFocus();
    expect(screen.getAllByText('Choisissez une note de 1 à 5.')).toHaveLength(5);
    expect(screen.queryByText('Choisissez une réponse.', { selector: '#avis-gender-erreur' })).not.toBeInTheDocument();
  });

  const remplir = () => {
    choisir('Sexe', 'Homme');
    ['Note globale du séminaire', 'Qualité de la nourriture', 'Confort des dortoirs', 'Qualité des formations',
      'Qualité du contenu'].forEach((groupe) => choisir(groupe, '4 sur 5'));
    choisir('La durée du séminaire était-elle appropriée ?', 'Oui');
    choisir('Recommanderiez-vous ce séminaire ?', 'Non');
    userEvent.type(screen.getByLabelText("Qu'avez-vous le plus apprécié ?"), 'Les cours');
    userEvent.type(screen.getByLabelText('Que pouvons-nous améliorer ?'), 'Les horaires');
  };

  test('avis complet : envoyé avec les notes choisies, remerciement dans la page', async () => {
    createFeedback.mockResolvedValue({ id: 'avis-fictif' });
    rendre();
    remplir();
    envoyer();
    expect(await screen.findByText('Merci pour votre avis !')).toBeInTheDocument();
    expect(createFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ note_globale: 4, qualite_contenu: 4, note_organisation: 5, duree_appropriee: true, recommande: false })
    );
  });

  test('échec de l’envoi : alerte dans la page, réponses conservées', async () => {
    createFeedback.mockRejectedValue(new Error('réseau'));
    rendre();
    remplir();
    envoyer();
    expect(await screen.findByRole('alert')).toHaveTextContent('vos réponses sont conservées');
    expect(screen.getByLabelText('Que pouvons-nous améliorer ?')).toHaveValue('Les horaires');
  });
});
