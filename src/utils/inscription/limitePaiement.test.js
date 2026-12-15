import { formaterLimite } from "./limitePaiement";

test("date limite : format court, vide si absente ou invalide", () => {
  expect(formaterLimite("2026-12-20T09:05:00")).toBe("20/12/2026 à 9 h 05");
  for (const v of [null, undefined, "", "invalide"]) expect(formaterLimite(v)).toBe("");
});
