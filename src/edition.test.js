import { act, render, screen } from '@testing-library/react';
import { appliquerParametres, dureeSejour, EDITION, periodeCourte, sansAccents, useEdition } from './edition';

describe('edition — source unique de l’édition (P-29)', () => {
  test('les textes dérivés restent ceux affichés jusqu’ici', () => {
    expect(EDITION.nom).toBe(`An-Nour ${EDITION.numero}`);
    expect(periodeCourte()).toBe('23 au 29 décembre 2026');
    expect(EDITION.periodeLongue).toContain(String(EDITION.annee));
  });

  test('la date d’ouverture est une date valide de l’année de l’édition', () => {
    const ouverture = new Date(EDITION.ouverture);
    expect(Number.isNaN(ouverture.getTime())).toBe(false);
    expect(ouverture.getUTCFullYear()).toBe(EDITION.annee);
  });

  test('sansAccents reproduit les textes du PDF', () => {
    expect(sansAccents(EDITION.periodeLongue)).toBe('Du mercredi 23 au mardi 29 decembre 2026');
    expect(sansAccents(EDITION.arrivee)).toBe('Mercredi 23 decembre a partir de 14h00');
  });
});

describe('paramètres de l’édition reçus de l’API', () => {
  const PARAMETRES = {
    annee: EDITION.annee, numero: '8.0', libelle_affiche: '8ème édition', nom_officiel: 'Séminaire Fictif',
    theme: 'Thème fictif', sous_theme: null, date_debut: '2026-12-20', heure_arrivee: '15:30', lieu: null,
    organisation: ' ', telephones: ['0700000001'], site: 'exemple.test', dates: '20 au 22 décembre 2026',
    periode_longue: 'Du dimanche 20 au mardi 22 décembre 2026', arrivee: 'Dimanche 20 décembre à partir de 15h30',
    nombre_jours: 3,
  };

  test('une autre année ou une réponse vide est ignorée', () => {
    const avant = { ...EDITION };
    expect(appliquerParametres({ ...PARAMETRES, annee: 2027 })).toBe(false);
    expect(appliquerParametres(null)).toBe(false);
    expect(EDITION).toEqual(avant);
  });

  test('valeurs appliquées et composants redessinés ; une valeur absente garde la précédente', () => {
    const Page = () => {
      useEdition();
      return <p>{EDITION.nomOfficiel} — {dureeSejour()} — {EDITION.telephones.join(', ')}</p>;
    };
    render(<Page />);
    act(() => { appliquerParametres(PARAMETRES); });
    expect(screen.getByText('Séminaire Fictif — 3 jours / 2 nuits — 07 00 00 00 01')).toBeInTheDocument();
    expect(EDITION.ouverture).toBe('2026-12-20T15:30:00Z');
    expect(EDITION.lieu).toBe('Bingerville');
    expect(EDITION.organisation).toMatch(/AEEMCI/);
    expect(EDITION.sousTheme).toBe('');
  });
});
