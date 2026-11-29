// Caractérisation de l'upload des reçus (P-34, B-36, P-22) : aucun journal, même requête, même résultat
jest.mock('axios', () => ({ __esModule: true, default: { post: jest.fn() } }));

const charger = (env) => {
  let module;
  const avant = { ...process.env };
  Object.assign(process.env, env);
  jest.isolateModules(() => {
    module = require('./cloudinaryUpload');
  });
  process.env = avant;
  return module;
};

let journaux;
beforeEach(() => {
  journaux = ['log', 'info', 'warn', 'error', 'debug'].map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
});
afterEach(() => journaux.forEach((spy) => spy.mockRestore()));
const aucunJournal = () => journaux.forEach((spy) => expect(spy).not.toHaveBeenCalled());

const ENV = { REACT_APP_CLOUDINARY_CLOUD_NAME: 'nuage-fictif', REACT_APP_CLOUDINARY_UPLOAD_PRESET: 'preset-fictif' };

test('le chargement du module ne journalise pas la configuration', () => {
  charger(ENV);
  aucunJournal();
});

test('configuration absente : erreur explicite', async () => {
  const { uploadToCloudinary } = charger({ REACT_APP_CLOUDINARY_CLOUD_NAME: '', REACT_APP_CLOUDINARY_UPLOAD_PRESET: '' });
  await expect(uploadToCloudinary(new Blob(['x']))).rejects.toThrow('Configuration Cloudinary manquante');
});

test('succès : même requête et même résultat, sans journal', async () => {
  const axios = require('axios').default;
  axios.post.mockResolvedValue({
    data: { secure_url: 'https://res.cloudinary.com/nuage-fictif/recu.jpg', public_id: 'p', asset_id: 'a', format: 'jpg', bytes: 10 },
  });
  const { uploadToCloudinary } = charger(ENV);
  const resultat = await uploadToCloudinary(new Blob(['x']));

  const [url, formulaire, options] = axios.post.mock.calls[0];
  expect(url).toBe('https://api.cloudinary.com/v1_1/nuage-fictif/image/upload');
  expect(formulaire.get('upload_preset')).toBe('preset-fictif');
  expect(formulaire.get('folder')).toBe('an-nour');
  expect(formulaire.get('tags')).toBe('payment_receipt');
  expect(options).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } });
  expect(resultat).toEqual({
    success: true, url: 'https://res.cloudinary.com/nuage-fictif/recu.jpg', publicId: 'p', assetId: 'a', format: 'jpg', size: 10,
  });
  aucunJournal();
});

test('échec : message de l’API renvoyé, sans journal', async () => {
  const axios = require('axios').default;
  axios.post.mockRejectedValue({ response: { data: { error: { message: 'Preset refusé (fictif)' } } } });
  const { uploadToCloudinary } = charger(ENV);
  await expect(uploadToCloudinary(new Blob(['x']))).resolves.toEqual({ success: false, error: 'Preset refusé (fictif)' });
  aucunJournal();
});
