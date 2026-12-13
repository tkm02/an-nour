// Textes affichés avant l'envoi d'une demande de stand
import { REGLEMENT, TEXTE_CONSENTEMENT, VERSION_CONSENTEMENT, VERSION_REGLEMENT } from "./textes";

test("versions attendues par l'API (Backend, app/routes/stands.py)", () => {
  expect(VERSION_REGLEMENT).toBe("2026-12-reglement-v1");
  expect(VERSION_CONSENTEMENT).toBe("2026-12-stands-v2");
});

test("règlement : 6 articles, limite des gérants en tête de l'article 5", () => {
  expect(REGLEMENT.articles).toHaveLength(6);
  const article5 = REGLEMENT.articles[4];
  expect(article5.titre).toMatch(/^Article 5/);
  expect(article5.points[0]).toMatch(/limité à 2 pour le petit stand et à 3 pour le grand stand/);
  expect(REGLEMENT.articles[5].conclusion).toMatch(/Aucun remboursement/);
});

test("consentement : logement, diplômes et second exposant mentionnés", () => {
  expect(TEXTE_CONSENTEMENT).toMatch(/logement/);
  expect(TEXTE_CONSENTEMENT).toMatch(/diplômes/);
  expect(TEXTE_CONSENTEMENT).toMatch(/second exposant/);
});
