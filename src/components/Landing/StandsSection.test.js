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

test('section : étapes, ce qui est prévu, aucun tarif affiché', () => {
  afficher(<StandsSection />);
  const section = screen.getByRole('region', { name: 'Exposez au séminaire' });
  expect(section).toHaveAttribute('id', 'stands');
  expect(within(section).getAllByRole('listitem').length).toBeGreaterThanOrEqual(3);
  expect(within(section).getByText(/Remplissez la fiche/)).toBeInTheDocument();
  expect(within(section).getByText(/tarifs vous seront confirmés/)).toBeInTheDocument();
  expect(section).not.toHaveTextContent(/FCFA/);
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
