import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import App from './App';
import './index.css';
import FeedbackPage from './pages/FeedbackPage';
import InscriptionPaiementPage from './pages/InscriptionPaiementPage';
import LandingPage from './pages/LandingPage';
import { PageErreur, PageIntrouvable } from './pages/PageIntrouvable';
import PaiementRetourPage from './pages/PaiementRetourPage';
import RecensementCoPage from './pages/RecensementCoPage';
import RegistrationPage from './pages/RegistrationPage';
import StandPaiementPage from './pages/StandPaiementPage';
import StandsPage from './pages/StandsPage';
import VisitorRegistrationPage from './pages/VisitorRegistrationPage';
import { chargerEdition } from './services/edition';
// Couche finale des boutons et des champs, après toutes les feuilles des pages (ordre de la cascade, P-27)
import './boutons.css';
// Accueil actuel conservé (refonte non livrée) : son style d'origine, limité à .landing-page
import './pages/accueil-actuel.css';

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <PageErreur />,
    children: [
      {
        index: true,
        element: <LandingPage />
      },
      {
        path: 'inscription',
        element: <RegistrationPage />
      },
      {
        // Reprise du paiement d'une inscription (lien personnel renvoyé par l'administration)
        path: 'inscription/paiement',
        element: <InscriptionPaiementPage />
      },
      {
        path: 'visiteurs',
        element: <VisitorRegistrationPage />
      },
      {
        path: 'avis',
        element: <FeedbackPage />
      },
      {
        // Réservation de stand des exposants (lot 6) : fermée tant que l'API n'est pas ouverte (STANDS_OPEN)
        path: 'stands',
        element: <StandsPage />
      },
      {
        // Paiement Wave d'un stand validé (lien personnel envoyé par email ou WhatsApp)
        path: 'stands/paiement',
        element: <StandPaiementPage />
      },
      {
        // Retour de Wave après un paiement (inscription ou stand) : lecture du statut auprès de l'API
        path: 'paiement/retour',
        element: <PaiementRetourPage />
      },
      {
        // Lien diffusé directement aux membres du CO (aucun lien depuis la page d'accueil)
        path: 'recensement-co',
        element: <RecensementCoPage />
      },
      {
        path: '*',
        element: <PageIntrouvable />
      }
    ]
  }
]);

chargerEdition();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);