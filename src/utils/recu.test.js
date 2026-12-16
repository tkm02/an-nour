// Tests de src/utils/recu.js (reçu d'inscription v2, lot 7) — données fictives
import { ageRecu, champsParticipant, emissionRecu, nomFichierRecu, paiementRecu, sexeRecu } from './recu';

test('paiement : statut réel ; sans statut, preuve reçue ou attente', () => {
  expect(paiementRecu('verifie').ton).toBe('ok');
  expect(paiementRecu('completed').ton).toBe('ok');
  expect(paiementRecu('rejete').ton).toBe('refus');
  expect(paiementRecu(null, true)).toEqual({ libelle: 'Preuve de paiement reçue, vérification en cours', ton: 'info' });
  expect(paiementRecu(undefined).ton).toBe('attente');
  expect(paiementRecu('erreur').ton).toBe('attente');
});

test('participant : sexe, âge, champs vides omis, aucune donnée de santé', () => {
  expect(sexeRecu('F')).toBe('Féminin');
  expect(ageRecu('')).toBe('—');
  const champs = champsParticipant({ sexe: 'M', age: 15, niveauAcademique: 'Seconde', communeHabitation: ' ',
    allergie: 'Arachide' }, 'Nassr');
  expect(champs.map((c) => c.libelle)).toEqual(['Sexe', 'Âge', 'Niveau scolaire', 'Dortoir']);
  expect(JSON.stringify(champs)).not.toMatch(/Arachide/);
});

test('émission et nom de fichier sûr', () => {
  expect(emissionRecu(new Date(2026, 11, 14, 9, 5))).toBe('Émis le 14/12/2026 à 09 h 05');
  expect(nomFichierRecu('ANNOUR26-NASSR-001')).toBe('Recu-AnNour-ANNOUR26-NASSR-001.pdf');
  expect(nomFichierRecu('../x y')).toBe('Recu-AnNour-xy.pdf');
  expect(nomFichierRecu('')).toBe('Recu-AnNour-inscription.pdf');
});
