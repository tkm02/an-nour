// Contrôles statiques des feuilles de style (P-26) : toute variable CSS utilisée est définie, et les classes d'état
// posées par les composants ont un style.
const fs = require('fs');
const path = require('path');

const fichiers = (dossier, extension) =>
  fs.readdirSync(dossier, { withFileTypes: true }).flatMap((entree) => {
    const chemin = path.join(dossier, entree.name);
    if (entree.isDirectory()) return fichiers(chemin, extension);
    return entree.name.endsWith(extension) ? [chemin] : [];
  });

const lire = (chemin) => fs.readFileSync(chemin, 'utf8');
const toutLeCss = () => fichiers(__dirname, '.css').map(lire).join('\n');

describe('feuilles de style', () => {
  test('toute variable utilisée sans valeur de repli est définie (P-26)', () => {
    const css = toutLeCss();
    const sources = [css, ...fichiers(__dirname, '.jsx').map(lire)].join('\n');
    const definies = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
    const sansRepli = [...sources.matchAll(/var\((--[\w-]+)\s*\)/g)].map((m) => m[1]);
    const manquantes = [...new Set(sansRepli)].filter((nom) => !definies.has(nom));
    expect(manquantes).toEqual([]);
  });

  test('les classes d’état des alertes et des dortoirs ont un style (P-26)', () => {
    const css = toutLeCss();
    ['.alert-warning', '.availability-status.disponible', '.availability-status.indisponible'].forEach((selecteur) =>
      expect(css).toContain(`${selecteur} {`)
    );
  });

  test('aucune couleur hors charte (accueil actuel excepté) : variables de index.css, blanc, voiles bleu nuit, bleu ou blancs', () => {
    const voiles = ['255,255,255', '0,42,72', '0,69,118'];
    // Accueil actuel conservé jusqu'à sa refonte : seule partie du site hors charte, à retirer d'ici avec elle
    const accueil = /[\\/]Landing[\\/]|[\\/]LandingPage\.|[\\/]accueil-actuel\.css$/;
    const livres = [...fichiers(__dirname, '.css'), ...fichiers(__dirname, '.jsx')].filter((c) => !accueil.test(c));
    const ecarts = livres.flatMap((chemin) => {
      let texte = lire(chemin).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      if (path.basename(chemin) === 'index.css') texte = texte.replace(/:root\s*\{[^}]*\}/, '');
      const hexa = (texte.match(/:[^;{}\n]*#[0-9a-f]{3,8}\b/gi) ?? []).filter((c) => !/#fff(fff)?$/i.test(c));
      const rgb = (texte.match(/rgba?\([^)]*\)/gi) ?? []).filter(
        (c) => !voiles.includes(c.replace(/rgba?\(|\s/gi, '').split(',').slice(0, 3).join(','))
      );
      return [...hexa, ...rgb].map((c) => `${path.basename(chemin)} ${c}`);
    });
    expect(ecarts).toEqual([]);
  });
});
