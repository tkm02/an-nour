// Section « Exposez au séminaire » de l'accueil et bouton du menu
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import LandingPage from '../../pages/LandingPage';
import StandsSection from './StandsSection';

const afficher = (element) => {
  const router = createMemoryRouter(
    [
      { path: '/', element },
      { path: '/stands', element: <h1>Fiche de réservation de stand</h1> },
    ],
    { initialEntries: ['/'] }
  );
  render(<RouterProvider router={router} />);
  return router;
};

test('section : deux offres avec prix et contenu, étapes, paiement Wave à l\'envoi', () => {
  afficher(<StandsSection />);
  const section = screen.getByRole('region', { name: 'Exposez au séminaire' });
  expect(section).toHaveAttribute('id', 'stands');
  const petit = within(section).getByRole('article', { name: 'Petit stand' });
  const grand = within(section).getByRole('article', { name: 'Grand stand' });
  expect(petit).toHaveTextContent(/15\s000\s*FCFA/);
  expect(petit).toHaveTextContent("Le logement de l'exposant");
  expect(petit).toHaveTextContent("Jusqu'à 2 gérants sur le stand");
  expect(grand).toHaveTextContent(/25\s000\s*FCFA/);
  expect(grand).toHaveTextContent('2 diplômes de participation');
  expect(grand).toHaveTextContent("Jusqu'à 3 gérants sur le stand");
  expect(within(section).getByText(/Acceptez le règlement/)).toBeInTheDocument();
  expect(within(section).getByText(/Paiement en ligne avec Wave à l'envoi/)).toBeInTheDocument();
});

test('section : le bouton ouvre la fiche de réservation', async () => {
  const router = afficher(<StandsSection />);
  fireEvent.click(screen.getByRole('button', { name: 'Réserver un stand' }));
  expect(await screen.findByRole('heading', { name: 'Fiche de réservation de stand' })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/stands');
});

test("menu de l'accueil : « Réserver un stand » ouvre directement la fiche", async () => {
  const router = afficher(<LandingPage />);
  const menu = screen.getByRole('navigation');
  fireEvent.click(within(menu).getByRole('button', { name: 'Réserver un stand' }));
  expect(await screen.findByRole('heading', { name: 'Fiche de réservation de stand' })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/stands');
});

test("accueil : la section des stands est entre Tarif et FAQ", () => {
  afficher(<LandingPage />);
  const tarif = screen.getByRole('heading', { name: 'Inscription au séminaire' });
  const stands = screen.getByRole('heading', { name: 'Exposez au séminaire' });
  const faq = screen.getByRole('heading', { name: /questions fréquentes/i });
  const SUIT = Node.DOCUMENT_POSITION_FOLLOWING;
  expect(tarif.compareDocumentPosition(stands) & SUIT).toBeTruthy();
  expect(stands.compareDocumentPosition(faq) & SUIT).toBeTruthy();
});
