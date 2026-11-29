import axios from 'axios';
import * as api from './api';
import { API_URL } from '../config';

jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

// Caractérisation des appels publics de services/api.js (P-07) : routes et charges inchangées
const reponse = (corps, ok = true) => ({ ok, json: jest.fn().mockResolvedValue(corps) });

beforeEach(() => {
  global.fetch = jest.fn();
});
afterEach(() => {
  delete global.fetch;
});

test('seules les fonctions utilisées sont exportées (code mort retiré)', () => {
  ['createRegistration', 'getRegistrations', 'getRegistration', 'updateRegistration', 'deleteRegistration'].forEach(
    (nom) => expect(api[nom]).toBeUndefined()
  );
});

test('createVisitor : POST /api/v1/visiteurs avec la charge JSON', async () => {
  global.fetch.mockResolvedValue(reponse({ id: 'v-fictif' }));
  await expect(api.createVisitor({ nom: 'Test' })).resolves.toEqual({ id: 'v-fictif' });
  expect(global.fetch).toHaveBeenCalledWith(`${API_URL}/api/v1/visiteurs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nom: 'Test' }),
  });
});

test('createFeedback : POST /api/v1/feedback, erreur si la réponse n’est pas OK', async () => {
  global.fetch.mockResolvedValue(reponse({ ok: true }));
  await api.createFeedback({ note_globale: 5 });
  expect(global.fetch).toHaveBeenCalledWith(`${API_URL}/api/v1/feedback`, expect.objectContaining({ method: 'POST' }));

  global.fetch.mockResolvedValue(reponse({}, false));
  await expect(api.createFeedback({})).rejects.toThrow();
});

describe('parcours d’inscription (axios) centralisé (P-09) : mêmes appels qu’auparavant dans les étapes', () => {
  test('chargerDortoirs : GET /api/v1/registrations/dortoirs?sexe=…', async () => {
    axios.get.mockResolvedValue({ data: [] });
    await api.chargerDortoirs('F');
    expect(axios.get).toHaveBeenCalledWith(`${API_URL}/api/v1/registrations/dortoirs`, { params: { sexe: 'F' } });
  });

  test('verifierRecu : POST multipart avec expected_amount en paramètre et suivi de progression', async () => {
    axios.post.mockResolvedValue({ data: { isValid: true } });
    const formulaire = new FormData();
    const progression = jest.fn();
    await api.verifierRecu(formulaire, 7000, progression);
    expect(axios.post).toHaveBeenCalledWith(`${API_URL}/api/v1/registrations/verify-receipt`, formulaire, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: { expected_amount: 7000 },
      onUploadProgress: progression,
    });
  });

  test('envoyerInscription : POST /api/v1/registrations en JSON, charge transmise telle quelle', async () => {
    axios.post.mockResolvedValue({ data: { matricule: 'TEST-0001' } });
    const charge = { personalInfo: { nom: 'TESTNOM' } };
    await expect(api.envoyerInscription(charge)).resolves.toEqual({ data: { matricule: 'TEST-0001' } });
    expect(axios.post).toHaveBeenCalledWith(`${API_URL}/api/v1/registrations`, charge, {
      headers: { 'Content-Type': 'application/json' },
    });
  });
});
