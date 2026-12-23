import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import StepPayment from "./StepPayment";
import { CLE_INSCRIPTION } from "../../utils/inscription/stockage";
import { chargerConfigurationReinscription } from "../../services/inscription";
import {
  creerSessionWave, lireStatutPaiementWave, signalerPaiementConfirme,
} from "../../services/paiementWave";
import { installerCanalFactice } from "../../testUtils/canalFactice";

// axios (création de l'inscription) et les appels Wave de l'API sont simulés : aucun appel réseau
jest.mock("axios", () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock("../../services/inscription", () => ({ chargerConfigurationReinscription: jest.fn() }));
jest.mock("../../services/paiementWave", () => ({
  ...jest.requireActual("../../services/paiementWave"),
  creerSessionWave: jest.fn(),
  lireStatutPaiementWave: jest.fn(),
}));

// Données fictives uniquement
const DONNEES = {
  personalInfo: {
    nom: "TESTNOM", prenom: "Fictif", sexe: "M", age: "17", communeHabitation: "Commune-Test",
    niveauAcademique: "Terminale", contactParent: "0100000000", contactSeminariste: "0700000000",
  },
  dormitoryInfo: { dortoir: "Dortoir Test", dortoirCode: "DT-TEST" },
  healthInfo: { allergie: "Arachide (fictif)", antecedentMedical: "Néant", consentementSante: true },
};
const JETON_PAIEMENT = "jeton-paiement-fictif-a-ne-pas-stocker";
const INSCRIPTION = { id: "id-fictif", matricule: "AN26-TEST-001", jeton_paiement: JETON_PAIEMENT,
  jeton_photo: "jeton-photo-fictif", photo_url: null };
const SESSION = { statut: "ouvert", objet: "inscription", reference: "AN26-TEST-001", montant: 6000,
  wave_launch_url: "https://pay.wave.com/c/cos-fictif", expire_at: null };
const EN_ATTENTE = { objet: "inscription", reference: "AN26-TEST-001", montant: 6000, statut: "en_attente",
  message: null };
const PAYE = { ...EN_ATTENTE, statut: "paye" };

const erreurAxios = (status, detail) => Object.assign(new Error(`HTTP ${status}`), {
  response: { status, data: { detail } },
});
const envoisInscription = () => axios.post.mock.calls.filter(([url]) => url.endsWith("/api/v1/registrations"));

let onglet;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  onglet = { location: { href: "" }, closed: false, close: jest.fn(), opener: "x" };
  window.open = jest.fn(() => onglet);
  axios.post.mockReset();
  axios.post.mockImplementation((url) =>
    url.endsWith("/api/v1/registrations") ? Promise.resolve({ data: INSCRIPTION })
      : Promise.reject(new Error(`URL inattendue : ${url}`)));
  chargerConfigurationReinscription.mockReset();
  chargerConfigurationReinscription.mockResolvedValue({ ouvert: true, jeton_formulaire: "jeton-formulaire-fictif" });
  creerSessionWave.mockReset();
  creerSessionWave.mockResolvedValue(SESSION);
  lireStatutPaiementWave.mockReset();
  lireStatutPaiementWave.mockResolvedValue(EN_ATTENTE);
  jest.spyOn(console, "error");
  jest.spyOn(console, "log");
});

afterEach(() => {
  // Aucune journalisation console de données d'inscription (P-16)
  expect(console.log).not.toHaveBeenCalled();
  expect(console.error).not.toHaveBeenCalled();
  console.error.mockRestore();
  console.log.mockRestore();
});

const afficher = (props = {}) => {
  const onNext = jest.fn();
  const onPaiementConfirme = jest.fn();
  render(<StepPayment data={DONNEES} onNext={onNext} onPrevious={jest.fn()} montant={6000}
    onPaiementConfirme={onPaiementConfirme} intervalleMs={20} delaiMinimalMs={0} {...props} />);
  return { onNext, onPaiementConfirme };
};

const payer = () => fireEvent.click(screen.getByRole("button", { name: /payer 6 000 fcfa avec wave/i }));

describe("StepPayment — paiement Wave uniquement (2026-12-14)", () => {
  it("n'affiche plus aucun envoi de reçu (capture) et annonce le montant de l'API", () => {
    afficher();
    expect(screen.queryByText(/capture/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/image/i)).not.toBeInTheDocument();
    expect(screen.getByText("6 000 FCFA")).toBeInTheDocument();
  });

  it("crée l'inscription, ouvre Wave dans l'onglet ouvert au clic et attend la confirmation", async () => {
    const { onNext } = afficher();
    payer();
    expect(window.open).toHaveBeenCalledWith("", "_blank");
    expect(await screen.findByText(/En attente de la confirmation de Wave/)).toBeInTheDocument();
    expect(onglet.location.href).toBe(SESSION.wave_launch_url);
    expect(onglet.opener).toBeNull();
    expect(creerSessionWave).toHaveBeenCalledWith(JETON_PAIEMENT);
    expect(screen.getByText("AN26-TEST-001")).toBeInTheDocument();
    // Statut « en_attente » : on reste sur l'étape
    await waitFor(() => expect(lireStatutPaiementWave.mock.calls.length).toBeGreaterThanOrEqual(2));
    expect(onNext).not.toHaveBeenCalled();
  });

  it("annonce la date limite de paiement seulement si l'API en donne une", async () => {
    afficher();
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    expect(screen.queryByText(/expirera/)).not.toBeInTheDocument();
  });

  it("inscription retrouvée et reprise par l'API : message dédié, même matricule (doublons, 2026-12-23)", async () => {
    axios.post.mockResolvedValue({ data: { ...INSCRIPTION, reprise: true } });
    afficher();
    payer();
    expect(await screen.findByText(/Nous avons retrouvé votre inscription en cours/)).toBeInTheDocument();
    expect(screen.getByText("AN26-TEST-001")).toBeInTheDocument();
    expect(screen.queryByText(/Ne recommencez pas le formulaire/)).not.toBeInTheDocument();
    expect(creerSessionWave).toHaveBeenCalledWith(JETON_PAIEMENT);
  });

  it("nouvelle inscription : pas de message de reprise", async () => {
    afficher();
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    expect(screen.queryByText(/Nous avons retrouvé/)).not.toBeInTheDocument();
    expect(screen.getByText(/Ne recommencez pas le formulaire/)).toBeInTheDocument();
  });

  it("date limite : l'inscription expirera et la place sera libérée", async () => {
    axios.post.mockResolvedValue({ data: { ...INSCRIPTION, paiement_limite_at: "2026-12-20T14:05:00" } });
    afficher();
    payer();
    expect(await screen.findByText("20/12/2026 à 14 h 05")).toBeInTheDocument();
    expect(screen.getByText(/votre place de dortoir sera libérée/)).toBeInTheDocument();
  });

  it("passe seul à la confirmation (reçu) dès que l'API répond « paye », jamais avant (2026-12-17)", async () => {
    const { onNext, onPaiementConfirme } = afficher();
    // Plus de bouton « Terminer l'inscription » : le passage est automatique
    expect(screen.queryByRole("button", { name: /terminer l'inscription/i })).not.toBeInTheDocument();
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    expect(screen.getByText(/cette page affichera votre\s+inscription validée et votre reçu/)).toBeInTheDocument();
    await waitFor(() => expect(lireStatutPaiementWave).toHaveBeenCalled());
    expect(onNext).not.toHaveBeenCalled();
    lireStatutPaiementWave.mockResolvedValue(PAYE);
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
    expect(onPaiementConfirme).toHaveBeenCalledWith(6000);
    const stocke = JSON.parse(window.sessionStorage.getItem(CLE_INSCRIPTION));
    expect(stocke).toMatchObject({ matricule: "AN26-TEST-001", paymentStatus: "verifie",
      paymentInfo: { amount: 6000, methode: "wave" } });
  });

  it("« J'ai payé : vérifier maintenant » interroge l'API", async () => {
    const { onNext } = afficher({ intervalleMs: 60000 });
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    lireStatutPaiementWave.mockResolvedValue(PAYE);
    fireEvent.click(screen.getByRole("button", { name: /vérifier maintenant/i }));
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
  });

  it("signal de la page de retour Wave (autre onglet) : statut relu aussitôt, réponse « present »", async () => {
    const canal = installerCanalFactice();
    try {
      const { onNext } = afficher({ intervalleMs: 60000 });
      payer();
      await screen.findByText(/En attente de la confirmation de Wave/);
      const appels = lireStatutPaiementWave.mock.calls.length;
      lireStatutPaiementWave.mockResolvedValue(PAYE);
      const present = jest.fn();
      signalerPaiementConfirme("AN26-TEST-001", present);
      await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
      expect(lireStatutPaiementWave.mock.calls.length).toBeGreaterThan(appels);
      expect(present).toHaveBeenCalled();
    } finally {
      canal.restaurer();
    }
  });

  it("échec chez Wave : message et relance possible, sans nouvelle inscription", async () => {
    const { onNext } = afficher();
    lireStatutPaiementWave.mockResolvedValue({ ...EN_ATTENTE, message: "Solde Wave insuffisant" });
    payer();
    expect(await screen.findByText("Solde Wave insuffisant")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /relancer le paiement/i }));
    await waitFor(() => expect(creerSessionWave).toHaveBeenCalledTimes(2));
    expect(envoisInscription()).toHaveLength(1);
    expect(onNext).not.toHaveBeenCalled();
  });

  it("session expirée : message dédié", async () => {
    afficher();
    lireStatutPaiementWave.mockResolvedValue({ ...EN_ATTENTE, statut: "expire" });
    payer();
    expect(await screen.findByText(/La session de paiement a expiré/)).toBeInTheDocument();
  });

  it("onglet bloqué par le navigateur : lien d'ouverture affiché", async () => {
    window.open = jest.fn(() => null);
    afficher();
    payer();
    const lien = await screen.findByRole("link", { name: /ouverture automatique bloquée/i });
    expect(lien).toHaveAttribute("href", SESSION.wave_launch_url);
    expect(lien).toHaveAttribute("target", "_blank");
    expect(lien).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("déjà payé (session) : onglet refermé et confirmation affichée aussitôt", async () => {
    creerSessionWave.mockResolvedValue({ ...SESSION, statut: "paye", wave_launch_url: null });
    const { onNext } = afficher();
    payer();
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
    expect(onglet.close).toHaveBeenCalled();
  });

  it("Wave indisponible : message, inscription conservée et relance sans nouvel envoi", async () => {
    creerSessionWave.mockRejectedValueOnce({ type: "http", status: 502,
      data: { detail: "Le paiement en ligne est momentanément indisponible, veuillez réessayer plus tard" } });
    afficher();
    payer();
    expect(await screen.findByRole("alert")).toHaveTextContent(/momentanément indisponible/);
    expect(onglet.close).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /relancer le paiement/i }));
    expect(await screen.findByText(/Rouvrir la page de paiement Wave/)).toBeInTheDocument();
    expect(envoisInscription()).toHaveLength(1);
  });

  it("double clic : une seule inscription et une seule session", async () => {
    let terminer;
    axios.post.mockImplementationOnce(() => new Promise((resolve) => (terminer = resolve)));
    afficher();
    payer();
    fireEvent.click(screen.getByRole("button", { name: /préparation du paiement/i }));
    // L'envoi attend d'abord le jeton du formulaire
    await waitFor(() => expect(terminer).toBeDefined());
    terminer({ data: INSCRIPTION });
    await screen.findByText(/En attente de la confirmation de Wave/);
    expect(envoisInscription()).toHaveLength(1);
    expect(creerSessionWave).toHaveBeenCalledTimes(1);
  });

  it("ni le jeton de paiement ni la santé ne sont écrits dans le navigateur ; pas de paymentInfo envoyé", async () => {
    afficher();
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    const stocke = window.sessionStorage.getItem(CLE_INSCRIPTION);
    expect(stocke).not.toMatch(/jeton|Arachide|healthInfo/);
    expect(window.localStorage.getItem(CLE_INSCRIPTION)).toBeNull();
    const corps = envoisInscription()[0][1];
    expect(corps).not.toHaveProperty("paymentInfo");
    expect(corps.healthInfo).toEqual({ allergie: "Arachide (fictif)", antecedentMedical: "Néant",
      consentementSante: true });
  });

  it("« Précédent » disparaît une fois l'inscription créée", async () => {
    afficher();
    expect(screen.getByRole("button", { name: /précédent/i })).toBeInTheDocument();
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    expect(screen.queryByRole("button", { name: /précédent/i })).not.toBeInTheDocument();
  });
});

describe("StepPayment — anti-robot de l'inscription", () => {
  const REFUS = "Formulaire expiré ou envoyé trop vite, veuillez réessayer";

  it("envoie le jeton du formulaire, sans le stocker ; champ piège absent s'il est vide", async () => {
    afficher();
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    const corps = envoisInscription()[0][1];
    expect(corps.jeton_formulaire).toBe("jeton-formulaire-fictif");
    expect(corps).not.toHaveProperty("site_web");
    expect(window.sessionStorage.getItem(CLE_INSCRIPTION)).not.toMatch(/jeton-formulaire/);
  });

  it("attend le délai minimal avant l'envoi", async () => {
    afficher({ delaiMinimalMs: 300 });
    payer();
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(envoisInscription()).toHaveLength(0);
    await waitFor(() => expect(envoisInscription()).toHaveLength(1));
    await screen.findByText(/En attente de la confirmation de Wave/);
  });

  it("jeton refusé : renouvelé, un seul nouvel essai", async () => {
    axios.post.mockRejectedValueOnce(erreurAxios(400, REFUS));
    chargerConfigurationReinscription.mockResolvedValueOnce({ ouvert: true, jeton_formulaire: "jeton-ancien" })
      .mockResolvedValue({ ouvert: true, jeton_formulaire: "jeton-neuf" });
    afficher();
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    expect(envoisInscription().map(([, corps]) => corps.jeton_formulaire)).toEqual(["jeton-ancien", "jeton-neuf"]);
  });

  it("jeton refusé deux fois : message, pas de boucle", async () => {
    axios.post.mockRejectedValue(erreurAxios(400, REFUS));
    afficher();
    payer();
    expect(await screen.findByRole("alert")).toHaveTextContent(REFUS);
    expect(envoisInscription()).toHaveLength(2);
  });

  it("jeton indisponible : l'inscription est envoyée sans jeton (l'API décide)", async () => {
    chargerConfigurationReinscription.mockRejectedValue(new Error("réseau"));
    afficher();
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    expect(envoisInscription()[0][1]).not.toHaveProperty("jeton_formulaire");
  });
});

describe("StepPayment — erreurs de création et réinscription (TAF lot 2)", () => {
  it("erreur de l'API : message lisible, onglet refermé, aucun paiement lancé", async () => {
    axios.post.mockRejectedValueOnce(erreurAxios(503, "Inscription momentanément impossible, veuillez réessayer"));
    const { onNext } = afficher();
    payer();
    expect(await screen.findByRole("alert")).toHaveTextContent("Inscription momentanément impossible");
    expect(onglet.close).toHaveBeenCalled();
    expect(creerSessionWave).not.toHaveBeenCalled();
    expect(onNext).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /payer 6 000 fcfa/i })).toBeEnabled();
  });

  it("une erreur 422 (detail tableau) est affichée en message lisible", async () => {
    axios.post.mockRejectedValueOnce(erreurAxios(422, [{ loc: ["body"], msg: "x" }]));
    afficher();
    payer();
    expect(await screen.findByRole("alert")).toHaveTextContent(/informations de l'inscription sont invalides/);
  });

  it("parcours « Oui » : envoie reinscription: {jeton} sans jamais le stocker", async () => {
    afficher({ jetonReinscription: "jeton-reinscription-fictif" });
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    expect(envoisInscription()[0][1].reinscription).toEqual({ jeton: "jeton-reinscription-fictif" });
    expect(window.sessionStorage.getItem(CLE_INSCRIPTION)).not.toMatch(/jeton/);
  });

  it("409 « déjà inscrit » : message affiché, pas de paiement", async () => {
    axios.post.mockRejectedValueOnce(erreurAxios(409, "Vous êtes déjà inscrit(e) pour cette édition"));
    afficher({ jetonReinscription: "jeton-reinscription-fictif" });
    payer();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Vous êtes déjà inscrit(e) pour cette édition Pour toute question sur votre paiement, contactez l'administration."
    );
    expect(creerSessionWave).not.toHaveBeenCalled();
  });

  it("400 session expirée : nouvelle recherche automatique puis un seul nouvel essai", async () => {
    const onRenouvelerReinscription = jest.fn().mockResolvedValue("jeton-renouvele-fictif");
    axios.post.mockRejectedValueOnce(erreurAxios(400, "Session expirée, veuillez recommencer la recherche"));
    afficher({ jetonReinscription: "jeton-expire-fictif", onRenouvelerReinscription });
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    const envois = envoisInscription();
    expect(envois).toHaveLength(2);
    expect(envois[1][1].reinscription).toEqual({ jeton: "jeton-renouvele-fictif" });
  });

  it("400 session expirée et renouvellement impossible : message, nouvel essai possible", async () => {
    const onRenouvelerReinscription = jest.fn().mockRejectedValue(new Error("réseau"));
    axios.post.mockRejectedValueOnce(erreurAxios(400, "Session expirée, veuillez recommencer la recherche"));
    afficher({ jetonReinscription: "jeton-expire-fictif", onRenouvelerReinscription });
    payer();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(creerSessionWave).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /payer 6 000 fcfa/i })).toBeEnabled();
  });
});

describe("StepPayment — photo d'identité", () => {
  const PHOTO_PRECEDENTE = {
    fichier: null, urlPrecedente: "https://res.cloudinary.com/demo/ancienne.jpg", reprendre: true, consentement: true,
  };
  const PHOTO_NOUVELLE = {
    fichier: new File(["x"], "photo.jpg", { type: "image/jpeg" }), urlPrecedente: null, reprendre: false,
    consentement: true,
  };

  it("photo de l'an dernier retenue : reprendre_photo et consentement envoyés avec le jeton", async () => {
    afficher({ jetonReinscription: "jeton-reinscription-fictif", photo: PHOTO_PRECEDENTE });
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    expect(envoisInscription()[0][1].reinscription).toEqual({
      jeton: "jeton-reinscription-fictif", reprendre_photo: true, consentement_photo: true,
    });
  });

  it("nouvelle photo : envoyée dès la création (jeton photo), sans bloquer le paiement", async () => {
    const onPhotoApresCreation = jest.fn().mockResolvedValue(undefined);
    afficher({ photo: PHOTO_NOUVELLE, onPhotoApresCreation });
    payer();
    await screen.findByText(/En attente de la confirmation de Wave/);
    expect(onPhotoApresCreation).toHaveBeenCalledWith("a_envoyer",
      expect.objectContaining({ jeton_photo: "jeton-photo-fictif" }));
    expect(window.sessionStorage.getItem(CLE_INSCRIPTION)).not.toMatch(/jeton-photo|photo\.jpg/);
  });

  it("échec de la photo : le paiement continue normalement", async () => {
    const onPhotoApresCreation = jest.fn().mockRejectedValue(new Error("réseau"));
    afficher({ photo: PHOTO_NOUVELLE, onPhotoApresCreation });
    payer();
    expect(await screen.findByText(/En attente de la confirmation de Wave/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
