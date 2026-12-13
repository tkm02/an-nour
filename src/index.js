import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import App from './App';
import './index.css';
import FeedbackPage from './pages/FeedbackPage';
import LandingPage from './pages/LandingPage';
import RecensementCoPage from './pages/RecensementCoPage';
import RegistrationPage from './pages/RegistrationPage';
import StandsPage from './pages/StandsPage';
import VisitorRegistrationPage from './pages/VisitorRegistrationPage';
// Couche finale des boutons, après toutes les feuilles des pages (ordre de la cascade, P-27)
import './boutons.css';

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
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
        // Lien diffusé directement aux membres du CO (aucun lien depuis la page d'accueil)
        path: 'recensement-co',
        element: <RecensementCoPage />
      }
    ]
  }
]);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);