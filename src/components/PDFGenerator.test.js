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
