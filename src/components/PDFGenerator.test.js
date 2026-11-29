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
      save: jest.fn(),
    };
    const proxy = new Proxy(doc, { get: (cible, cle) => (cle in cible ? cible[cle] : function aucun() { return this; }) });
    documents.push(proxy);
    return proxy;
  }
  return { __esModule: true, default: Faux, documents };
});

// Données fictives
const DONNEES = {
  matricule: 'TEST-0001',
  personalInfo: { nom: 'TESTNOM', prenom: 'Fictif', sexe: 'M', age: '16', contactParent: '0700000000' },
  dormitoryInfo: { dortoir: 'Dortoir de test', matricule: '' },
  healthInfo: { allergie: 'RAS', antecedentMedical: 'Néant' },
};

const generer = (donnees) => {
  PDFGenerator.generateRegistrationPDF(donnees, null);
  return documents[documents.length - 1];
};

test('matricule de l’inscription : affiché et utilisé pour le nom du fichier', () => {
  const doc = generer(DONNEES);
  expect(doc.textes).toContain('TEST-0001');
  expect(doc.save).toHaveBeenCalledWith('Fiche-Inscription-AnNour-TEST-0001.pdf');
});

test('repli sur le matricule de l’étape Dortoir quand l’inscription n’en a pas (P-22)', () => {
  const doc = generer({ ...DONNEES, matricule: undefined, dormitoryInfo: { dortoir: 'D', matricule: 'DORT-0002' } });
  expect(doc.save).toHaveBeenCalledWith('Fiche-Inscription-AnNour-DORT-0002.pdf');
});

test('aucun matricule : « N/A » comme auparavant', () => {
  const doc = generer({ ...DONNEES, matricule: undefined });
  expect(doc.save).toHaveBeenCalledWith('Fiche-Inscription-AnNour-N/A.pdf');
});

test('texte de santé long : une seule ligne terminée par « ... » (P-22)', () => {
  const long = 'arachide '.repeat(40).trim();
  const doc = generer({ ...DONNEES, healthInfo: { allergie: long, antecedentMedical: 'Néant' } });
  const ligne = doc.textes.find((t) => t.startsWith('arachide'));
  expect(ligne.endsWith('...')).toBe(true);
  expect(ligne.length).toBeLessThan(long.length);
  expect(doc.textes).toContain('Néant');
});

test('informations de l’édition reprises de src/edition.js (P-29)', () => {
  const doc = generer(DONNEES);
  expect(doc.textes).toContain('8.0');
  expect(doc.textes).toContain('Du mercredi 23 au mardi 29 Decembre 2026');
});
