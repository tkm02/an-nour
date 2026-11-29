import { EDITION, periodeCourte, sansAccents } from './edition';

describe('edition — source unique de l’édition (P-29)', () => {
  test('les textes dérivés restent ceux affichés jusqu’ici', () => {
    expect(EDITION.nom).toBe(`An-Nour ${EDITION.numero}`);
    expect(periodeCourte()).toBe('23-29 Décembre 2026');
    expect(EDITION.periodeLongue).toContain(String(EDITION.annee));
  });

  test('la date d’ouverture est une date valide de l’année de l’édition', () => {
    const ouverture = new Date(EDITION.ouverture);
    expect(Number.isNaN(ouverture.getTime())).toBe(false);
    expect(ouverture.getUTCFullYear()).toBe(EDITION.annee);
  });

  test('sansAccents reproduit les textes du PDF', () => {
    expect(sansAccents(EDITION.periodeLongue)).toBe('Du mercredi 23 au mardi 29 Decembre 2026');
    expect(sansAccents(EDITION.arrivee)).toBe('Mercredi 23 Decembre a partir de 14h00');
  });
});
