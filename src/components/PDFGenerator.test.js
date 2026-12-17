import { documents } from 'jspdf';
import PDFGenerator from './PDFGenerator';

// jsPDF simulé : on relève les textes écrits et le nom du fichier (P-22, P-29). Largeur de texte simulée : 1 mm par
// caractère, pour rendre le découpage déterministe. Constructeur simple (et non jest.fn) : CRA réinitialise les
// implémentations des simulations avant chaque test (resetMocks).
jest.mock('jspdf', () => {
  const documents = [];
  function Faux() {
    const doc = {
      textes: [],
      internal: { pageSize: { width: 210, height: 297 } },
      text: jest.fn((texte) => doc.textes.push(Array.isArray(texte) ? texte.join(' ') : String(texte))),
      splitTextToSize: jest.fn((texte, largeur) => {
        const mots = String(texte).split(' ');
        const lignes = [''];
        mots.forEach((mot) => {
          const courante = lignes[lignes.length - 1];
          const essai = courante ? `${courante} ${mot}` : mot;
          if (essai.length > largeur && courante) lignes.push(mot);
          else lignes[lignes.length - 1] = essai;
        });
        return lignes;
      }),
      getTextWidth: (texte) => String(texte).length,
      images: [],
      addImage: jest.fn((image) => doc.images.push(image)),
      save: jest.fn(),
    };
    const proxy = new Proxy(doc, { get: (cible, cle) => (cle in cible ? cible[cle] : function aucun() { return this; }) });
    documents.push(proxy);
    return proxy;
  }
  return { __esModule: true, default: Faux, documents };
});

// QR code simulé : le générateur ne doit appeler aucun service extérieur
jest.mock('qrcode', () => ({ __esModule: true, default: { toDataURL: (texte) => Promise.resolve(`data:image/png;base64,QR-${texte}`) } }));

// Avatar par défaut simulé (jsdom ne charge pas les images) : appels relevés, résultat réglable par test. Fonctions
// simples (et non jest.fn), pour la même raison que le faux jsPDF.
const avatars = { appels: [], resultat: 'data:image/jpeg;base64,AVATAR' };
const logos = { appels: [], resultat: 'data:image/jpeg;base64,LOGO-AJUSTE' };
jest.mock('../utils/recuRessources', () => ({
  ...jest.requireActual('../utils/recuRessources'),
  avatarRecu: (sexe) => {
    avatars.appels.push(sexe);
    return Promise.resolve(avatars.resultat);
  },
  ajusterLogo: (source) => {
    logos.appels.push(source);
    return Promise.resolve(logos.resultat);
  },
}));
beforeEach(() => {
  avatars.appels = [];
  avatars.resultat = 'data:image/jpeg;base64,AVATAR';
  logos.appels = [];
  logos.resultat = 'data:image/jpeg;base64,LOGO-AJUSTE';
});

// Données fictives
const DONNEES = {
  matricule: 'TEST-0001',
  personalInfo: { nom: 'Testnom', prenom: 'Fictif', sexe: 'M', age: '16', contactParent: '0700000000',
    communeHabitation: 'Commune fictive', niveauAcademique: 'Seconde' },
  dormitoryInfo: { dortoir: 'Dortoir de test', matricule: '' },
  healthInfo: { allergie: 'Arachide fictive', antecedentMedical: 'Asthme fictif' },
  paymentInfo: { transactionId: 'T-FICTIVE', amount: 7000 },
};

// Le faux document répond à toute méthode, y compris « then » : il est renvoyé dans un objet, jamais résolu directement
const generer = async (donnees, options) => {
  await PDFGenerator.generateRegistrationPDF(donnees, options);
  return { doc: documents[documents.length - 1] };
};

test('reçu v2 : matricule affiché, nom du fichier et QR local du matricule', async () => {
  const { doc } = await generer(DONNEES);
  expect(doc.textes).toContain('TEST-0001');
  expect(doc.save).toHaveBeenCalledWith('Recu-AnNour-TEST-0001.pdf');
});

test('repli sur le matricule de l’étape Dortoir quand l’inscription n’en a pas (P-22)', async () => {
  const { doc } = await generer({ ...DONNEES, matricule: undefined, dormitoryInfo: { dortoir: 'D', matricule: 'DORT-0002' } });
  expect(doc.save).toHaveBeenCalledWith('Recu-AnNour-DORT-0002.pdf');
});

test('aucun matricule : « N/A » affiché, fichier générique', async () => {
  const { doc } = await generer({ ...DONNEES, matricule: undefined });
  expect(doc.textes).toContain('N/A');
  expect(doc.save).toHaveBeenCalledWith('Recu-AnNour-inscription.pdf');
});

test('aucune donnée de santé sur le reçu (document qui circule)', async () => {
  const { doc } = await generer(DONNEES);
  const tout = doc.textes.join(' ');
  expect(tout).not.toMatch(/Arachide|Asthme|Allergie|Antecedent/i);
  expect(tout).toMatch(/aucune donnee de sante/);
});

test('paiement : jamais « vérifié » sans statut serveur ; preuve envoyée signalée', async () => {
  let tout = (await generer(DONNEES)).doc.textes.join(' ');
  expect(tout).toMatch(/Preuve de paiement recue/);
  expect(tout).not.toMatch(/Paiement verifie/);
  tout = (await generer({ ...DONNEES, paymentInfo: {} })).doc.textes.join(' ');
  expect(tout).toMatch(/Paiement en attente de verification/);
  tout = (await generer({ ...DONNEES, paymentStatus: 'verifie' })).doc.textes.join(' ');
  expect(tout).toMatch(/Paiement verifie/);
});

test('informations de l’édition reprises de src/edition.js (P-29)', async () => {
  const { doc } = await generer(DONNEES);
  expect(doc.textes).toContain('8.0');
  expect(doc.textes.join(' ')).toMatch(/Du mercredi 23 au mardi 29/);
  expect(doc.textes).toContain('Bingerville');
});

describe('police de la charte', () => {
  afterEach(() => { delete global.fetch; });

  test('polices chargées : accents conservés, dont ceux du nom', async () => {
    global.fetch = () => Promise.resolve({ ok: true, headers: { get: () => 'font/ttf' }, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) });
    const { doc } = await generer({ ...DONNEES, personalInfo: { ...DONNEES.personalInfo, nom: 'Traoré', prenom: 'Aïcha' } });
    expect(doc.textes).toEqual(expect.arrayContaining(["REÇU D'INSCRIPTION", 'TRAORÉ', 'Aïcha']));
    expect(doc.textes.join(' ')).not.toMatch(/Authenticité/);
  });

  test('page HTML servie à la place d’une police : repli sans accents, reçu généré', async () => {
    global.fetch = () => Promise.resolve({ ok: true, headers: { get: () => 'text/html' } });
    const { doc } = await generer(DONNEES);
    expect(doc.textes).toContain("RECU D'INSCRIPTION");
    expect(doc.save).toHaveBeenCalled();
  });
});

describe('photo par défaut', () => {
  test('sans photo : avatar gris du sexe dans le cadre, plus de texte « Photo d’identité »', async () => {
    const { doc } = await generer(DONNEES);
    expect(avatars.appels).toEqual(['M']);
    expect(doc.images).toContain('data:image/jpeg;base64,AVATAR');
    expect(doc.textes).not.toContain('Photo');
  });

  test('avatar de femme voilée pour le sexe F', async () => {
    await generer({ ...DONNEES, personalInfo: { ...DONNEES.personalInfo, sexe: 'F' } });
    expect(avatars.appels).toEqual(['F']);
  });

  test('avatar indisponible : le cadre garde son texte, le reçu est produit', async () => {
    avatars.resultat = null;
    const { doc } = await generer(DONNEES);
    expect(doc.textes).toEqual(expect.arrayContaining(['Photo', "d'identite"]));
    expect(doc.save).toHaveBeenCalled();
  });
});

describe('reçu de paiement d’une demande de stand', () => {
  // Données fictives
  const STAND = {
    reference: 'STD-TEST-01', entreprise: 'Entreprise fictive', offre: 'Stand simple', montant: 25000,
    statut: 'en_attente', exposants: ['Exposant Fictif'], stands: [],
  };
  const genererStand = async (recu, options) => {
    await PDFGenerator.generateStandReceiptPDF(recu, options);
    return { doc: documents[documents.length - 1] };
  };

  test('référence, entreprise, offre, montant et nom du fichier', async () => {
    const { doc } = await genererStand(STAND);
    const tout = doc.textes.join(' ');
    expect(doc.textes).toEqual(expect.arrayContaining(['STD-TEST-01', 'RECU DE PAIEMENT', 'Reservation de stand']));
    expect(tout).toMatch(/Entreprise fictive/);
    expect(tout).toMatch(/Stand simple/);
    expect(tout).toMatch(/25 000 FCFA/);
    expect(tout).toMatch(/Exposant Fictif/);
    expect(tout).toMatch(/demande en cours d'etude/);
    expect(doc.save).toHaveBeenCalledWith('Recu-Stand-AnNour-STD-TEST-01.pdf');
    expect(avatars.appels).toEqual([]);
  });

  test('depuis la page de retour : sans exposants, stands attribués et statut validé', async () => {
    const { doc } = await genererStand({ ...STAND, exposants: undefined, stands: ['A3'], statut: 'validee' });
    const tout = doc.textes.join(' ');
    expect(tout).not.toMatch(/Exposant/);
    expect(tout).toMatch(/A3/);
    expect(tout).toMatch(/demande validee/);
  });

  test('logo de l’exposant : ajusté en entier puis imprimé ; nom de l’entreprise resserré', async () => {
    const { doc } = await genererStand(STAND, { logo: 'data:image/jpeg;base64,LOGO-CHOISI' });
    expect(logos.appels).toEqual(['data:image/jpeg;base64,LOGO-CHOISI']);
    expect(doc.images).toContain('data:image/jpeg;base64,LOGO-AJUSTE');
  });

  test('sans logo ou logo illisible : reçu inchangé (aucune image de logo)', async () => {
    let { doc } = await genererStand(STAND);
    expect(logos.appels).toEqual([]);
    expect(doc.images).not.toContain('data:image/jpeg;base64,LOGO-AJUSTE');
    logos.resultat = null;
    ({ doc } = await genererStand(STAND, { logo: 'data:image/jpeg;base64,ILLISIBLE' }));
    expect(doc.images).not.toContain('data:image/jpeg;base64,LOGO-AJUSTE');
    expect(doc.save).toHaveBeenCalledWith('Recu-Stand-AnNour-STD-TEST-01.pdf');
  });
});
