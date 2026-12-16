import {
  creerSessionWave,
  dirigerVersWave,
  fermerOnglet,
  formaterMontant,
  lireInformationsPaiementStand,
  lireStatutPaiementWave,
  messageErreurPaiement,
  ouvrirOngletPaiement,
} from "./paiementWave";

const reponse = (status, corps) => ({
  ok: status >= 200 && status < 300, status, json: async () => corps, headers: { get: () => null },
});

describe("services/paiementWave", () => {
  const fetchOriginal = global.fetch;
  const urlOriginale = process.env.REACT_APP_API_URL;
  beforeEach(() => {
    process.env.REACT_APP_API_URL = "http://api.test";
    global.fetch = jest.fn().mockResolvedValue(reponse(200, { statut: "ouvert" }));
  });
  afterEach(() => {
    global.fetch = fetchOriginal;
    process.env.REACT_APP_API_URL = urlOriginale;
  });

  it("creerSessionWave : POST JSON avec le jeton, préfixe /api/v1", async () => {
    await creerSessionWave("jeton-fictif");
    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toBe("http://api.test/api/v1/paiements/wave/sessions");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({ jeton_paiement: "jeton-fictif" });
  });

  it("lireStatutPaiementWave et lireInformationsPaiementStand : jeton encodé dans l'URL", async () => {
    await lireStatutPaiementWave("a+b/c");
    await lireInformationsPaiementStand("x y");
    expect(global.fetch.mock.calls[0][0]).toBe("http://api.test/api/v1/paiements/wave/statut?jeton=a%2Bb%2Fc");
    expect(global.fetch.mock.calls[1][0]).toBe("http://api.test/api/v1/stands/paiement?jeton=x%20y");
  });

  it("messageErreurPaiement : types d'erreur et detail de l'API", () => {
    expect(messageErreurPaiement({ type: "reseau" })).toMatch(/contacter le serveur/);
    expect(messageErreurPaiement({ type: "delai" })).toMatch(/trop de temps/);
    expect(messageErreurPaiement({ type: "http", status: 429, data: {} })).toMatch(/Trop de tentatives/);
    expect(messageErreurPaiement({ type: "http", status: 409, data: { detail: "Texte API" } })).toBe("Texte API");
    expect(messageErreurPaiement({ type: "http", status: 422, data: { detail: [{}] } }, "Défaut")).toBe("Défaut");
  });

  it("ouvrirOngletPaiement : onglet vide sans opener, null si bloqué", () => {
    const onglet = { opener: "x" };
    expect(ouvrirOngletPaiement({ open: () => onglet })).toBe(onglet);
    expect(onglet.opener).toBeNull();
    expect(ouvrirOngletPaiement({ open: () => null })).toBeNull();
    expect(ouvrirOngletPaiement({ open: () => { throw new Error("bloqué"); } })).toBeNull();
  });

  it("dirigerVersWave et fermerOnglet", () => {
    const onglet = { closed: false, location: { href: "" }, close: jest.fn() };
    expect(dirigerVersWave(onglet, "https://pay.wave.com/c/x")).toBe(true);
    expect(onglet.location.href).toBe("https://pay.wave.com/c/x");
    expect(dirigerVersWave(null, "https://pay.wave.com/c/x")).toBe(false);
    expect(dirigerVersWave({ closed: true }, "https://pay.wave.com/c/x")).toBe(false);
    fermerOnglet(onglet);
    expect(onglet.close).toHaveBeenCalled();
    expect(() => fermerOnglet(null)).not.toThrow();
  });

  it("formaterMontant", () => {
    expect(formaterMontant(6000)).toBe("6 000 FCFA");
    expect(formaterMontant(null)).toBe("—");
  });
});
