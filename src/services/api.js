// services/api.js
import axios from 'axios';
import { API_URL } from '../config';

// Appels publics du site (préfixe /api/v1). Les anciennes fonctions CRUD d'inscription, sans /api/v1 et jamais
// utilisées, ont été retirées (P-07).

// INSCRIPTION (parcours historique, axios) — appels déplacés tels quels depuis les étapes Dortoir et Paiement (P-09)

/** GET /registrations/dortoirs?sexe=… (réponse axios : tableau, ou objet {dormitories} / {data}) */
export const chargerDortoirs = (sexe) =>
  axios.get(`${API_URL}/api/v1/registrations/dortoirs`, { params: { sexe } });

/** POST /registrations/verify-receipt (multipart : file, expected_amount ; expected_amount aussi en paramètre) */
export const verifierRecu = (formData, montantAttendu, onUploadProgress) =>
  axios.post(`${API_URL}/api/v1/registrations/verify-receipt`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    params: { expected_amount: montantAttendu },
    onUploadProgress,
  });

/** POST /registrations (charge construite par utils/inscription/reinscription.js) */
export const envoyerInscription = (charge) =>
  axios.post(`${API_URL}/api/v1/registrations`, charge, {
    headers: { 'Content-Type': 'application/json' },
  });

// VISITORS
export const createVisitor = async (data) => {
  const response = await fetch(`${API_URL}/api/v1/visiteurs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return response.json();
};

// FEEDBACK
export const createFeedback = async (data) => {
  const response = await fetch(`${API_URL}/api/v1/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!response.ok) {
    throw new Error('Network response was not ok');
  }
  return response.json();
};
