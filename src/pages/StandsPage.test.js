// Parcours de la fiche de réservation de stand (fiche, puis règlement et envoi) — service simulé, données fictives
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import StandsPage from "./StandsPage";
import * as service from "../services/stands";
import { creerSessionWave, lireStatutPaiementWave } from "../services/paiementWave";
import { ErreurApi } from "../utils/recensementCo/erreurs";
import { ErreurPhoto } from "../utils/recensementCo/photo";
import { compresserLogo } from "../utils/stands/logo";
import { VERSION_CONSENTEMENT, VERSION_REGLEMENT } from "../utils/stands/textes";
import PDFGenerator from "../components/PDFGenerator";
import { rendreAvecRouteur } from "../testUtils/routeur";

jest.mock("../services/stands", () => ({
  chargerConfigurationStands: jest.fn(),
  envoyerDemandeStand: jest.fn(),
  envoyerLogoStand: jest.fn(),
}));

// Paiement Wave simulé (décision du 2026-12-14 : paiement à l'envoi, avant la validation)
jest.mock("../services/paiementWave", () => ({
  ...jest.requireActual("../services/paiementWave"),
  creerSessionWave: jest.fn(),
  lireStatutPaiementWave: jest.fn(),
}));

// Reçu de paiement simulé (jsPDF non exécuté ici ; contenu testé dans PDFGenerator.test.js)
jest.mock("../components/PDFGenerator", () => ({ __esModule: true, default: { generateStandReceiptPDF: jest.fn() } }));

// Compression simulée (pas de canvas dans jsdom) : le fichier « compressé » est distinct du fichier choisi
jest.mock("../utils/stands/logo", () => ({ compresserLogo: jest.fn() }));
const LOGO_CHOISI = new File(["logo-original"], "logo.png", { type: "image/png" });
const LOGO_COMPRESSE = new File(["logo-jpeg"], "logo.jpg", { type: "image/jpeg" });

const CONFIGURATION = {
  ouvert: true,
  edition: { code: "TEST26", libelle: "Édition de test" },
  domaines: ["Alimentation et boissons", "Services", "Autre"],
  offres: [
    { code: "petit", libelle: "Petit stand", prix: 15000, nb_exposants: 1, gerants_max: 2,
      inclus: ["1 petit stand d'exposition", "1 diplôme de participation"] },
    { code: "grand", libelle: "Grand stand", prix: 25000, nb_exposants: 2, gerants_max: 3,
      inclus: ["1 stand d'exposition", "2 diplômes de participation"] },
  ],
  jeton_formulaire: "jeton-1",
  consentement_version: VERSION_CONSENTEMENT,
  reglement_version: VERSION_REGLEMENT,
};

const REPONSE = { reference: "STAND-TEST26-ABC234", statut: "en_attente", jeton_logo: "jeton-logo", email_envoye: true,
  jeton_paiement: "jeton-paiement-fictif", prix: 25000 };
const SESSION = { statut: "ouvert", objet: "stand", reference: REPONSE.reference, montant: 25000,
  wave_launch_url: "https://pay.wave.com/c/cos-fictif", expire_at: null };
const PAYE = { objet: "stand", reference: REPONSE.reference, montant: 25000, statut: "paye", message: null };

// Titulaire : libellé exact (« Nom et prénoms du second exposant » commence de la même façon)
const NOM_TITULAIRE = /^Nom et prénoms\s*\*?$/;
const saisir = (libelle, valeur) => fireEvent.change(screen.getByLabelText(libelle, { exact: false }), { target: { value: valeur } });
const cocher = (groupe, option) => fireEvent.click(within(screen.getByRole("group", { name: groupe })).getByLabelText(option));
const cliquer = (nom) => fireEvent.click(screen.getByRole("button", { name: nom }));
const choisirLogo = () => fireEvent.change(screen.getByLabelText("Fichier du logo"), { target: { files: [LOGO_CHOISI] } });

const afficher = async () => {
  rendreAvecRouteur(<StandsPage intervalleMs={20} />, "/stands");
  await screen.findByRole("button", { name: "Continuer" });
};

const remplirFiche = (offre = "grand") => {
  fireEvent.click(screen.getByRole("radio", { name: new RegExp(offre === "grand" ? "Grand stand" : "Petit stand") }));
  fireEvent.change(screen.getByLabelText(NOM_TITULAIRE), { target: { value: "Kone Awa Fictive" } });
  cocher("Sexe", "Femme");
  if (offre === "grand") {
    saisir("Nom et prénoms du second exposant", "Kone Mariam Fictive");
    cocher("Sexe du second exposant", "Femme");
  }
  saisir("Nom de l'entreprise", "Délices Fictifs");
  saisir("Domaine d'activité", "Services");
  saisir("Numéro de téléphone", "07 01 02 03 04");
  saisir("Adresse e-mail", "awa@exemple.ci");
  saisir("Description des produits", "Services fictifs de démonstration");
  cocher("Besoin en électricité", "Oui");
};

const allerAuReglement = async (offre = "grand") => {
  remplirFiche(offre);
  cliquer("Continuer");
  await screen.findByRole("heading", { name: "Règlement et envoi" });
};

const accepter = () => {
  fireEvent.click(screen.getByLabelText(/J'ai lu le règlement/));
  fireEvent.click(screen.getByLabelText(/J'accepte que les informations/));
};

const accepterEtPayer = () => {
  accepter();
  cliquer(/^Payer .* avec Wave$/);
};

// Paiement confirmé par l'API : la demande s'affiche d'elle-même comme envoyée, avec son reçu (2026-12-17)
const accepterPayerEtEnvoyer = async () => {
  accepterEtPayer();
  await screen.findByText(/enregistrée et payée/);
};

let onglet;

beforeEach(() => {
  jest.clearAllMocks();
  onglet = { location: { href: "" }, closed: false, close: jest.fn(), opener: "x" };
  window.open = jest.fn(() => onglet);
  creerSessionWave.mockResolvedValue(SESSION);
  lireStatutPaiementWave.mockResolvedValue(PAYE);
  service.chargerConfigurationStands.mockResolvedValue(CONFIGURATION);
  compresserLogo.mockResolvedValue(LOGO_COMPRESSE);
});

test("formulaire fermé : message d'information, aucun champ", async () => {
  service.chargerConfigurationStands.mockResolvedValue({ ...CONFIGURATION, ouvert: false });
  rendreAvecRouteur(<StandsPage />, "/stands");
  expect(await screen.findByText(/ne sont pas ouvertes/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Continuer" })).not.toBeInTheDocument();
});

test("offres de l'API affichées avec leur prix et leur contenu", async () => {
  await afficher();
  const grand = screen.getByRole("radio", { name: /Grand stand/ });
  expect(grand).toBeInTheDocument();
  expect(screen.getByText(/25\s000 FCFA/)).toBeInTheDocument();
  expect(screen.getByText(/15\s000 FCFA/)).toBeInTheDocument();
  expect(screen.getByText("2 diplômes de participation")).toBeInTheDocument();
  expect(screen.getByText("Jusqu'à 3 gérants sur le stand")).toBeInTheDocument();
});

test("étape 1 incomplète : erreurs signalées, on reste sur la fiche", async () => {
  await afficher();
  cliquer("Continuer");
  expect(await screen.findByText(/sont à corriger/)).toBeInTheDocument();
  expect(screen.getByText("Choisissez une offre.")).toBeInTheDocument();
  expect(screen.getByText("Indiquez votre sexe.")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Règlement et envoi" })).not.toBeInTheDocument();
});

test("second exposant demandé pour le grand stand seulement", async () => {
  await afficher();
  expect(screen.queryByLabelText(/second exposant/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: /Grand stand/ }));
  expect(screen.getByLabelText(/Nom et prénoms du second exposant/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: /Petit stand/ }));
  expect(screen.queryByLabelText(/Nom et prénoms du second exposant/)).not.toBeInTheDocument();
});

test("étape 2 : règlement affiché en entier, acceptation obligatoire avant l'envoi", async () => {
  await afficher();
  await allerAuReglement();
  expect(screen.getByRole("heading", { name: /Règlement intérieur et conditions de participation/ })).toBeInTheDocument();
  expect(screen.getAllByRole("heading", { level: 4 })).toHaveLength(6);
  expect(screen.getByText(/limité à 2 pour le petit stand et à 3 pour le grand stand/)).toBeInTheDocument();
  expect(screen.getByText(/Aucun remboursement/)).toBeInTheDocument();
  expect(screen.getByText(/Grand stand — 25\s000 FCFA/)).toBeInTheDocument();

  expect(screen.queryByRole("button", { name: "Envoyer ma demande" })).not.toBeInTheDocument();
  cliquer(/^Payer .* avec Wave$/);
  expect(await screen.findByText(/Vous devez accepter le règlement/)).toBeInTheDocument();
  expect(screen.getByText(/Votre accord est nécessaire/)).toBeInTheDocument();
  expect(service.envoyerDemandeStand).not.toHaveBeenCalled();
});

test("grand stand envoyé : offre, exposants, versions, logo compressé ; prix non envoyé", async () => {
  service.envoyerDemandeStand.mockResolvedValue(REPONSE);
  service.envoyerLogoStand.mockResolvedValue({ reference: REPONSE.reference });
  await afficher();
  remplirFiche();
  choisirLogo();
  await screen.findByText(/Logo prêt/);
  cliquer("Continuer");
  await screen.findByRole("heading", { name: "Règlement et envoi" });
  await accepterPayerEtEnvoyer();

  expect(await screen.findByText(/enregistrée et payée/)).toBeInTheDocument();
  expect(screen.getByText("STAND-TEST26-ABC234")).toBeInTheDocument();
  const corps = service.envoyerDemandeStand.mock.calls[0][0];
  expect(corps).toEqual(expect.objectContaining({
    offre: "grand", nom_prenoms: "Kone Awa Fictive", sexe: "F", exposant2_nom_prenoms: "Kone Mariam Fictive",
    exposant2_sexe: "F", telephone: "0701020304", domaine: "Services", electricite: true, consentement: true,
    consentement_version: VERSION_CONSENTEMENT, reglement_accepte: true, reglement_version: VERSION_REGLEMENT,
    jeton_formulaire: "jeton-1", site_web: null,
  }));
  expect(corps).not.toHaveProperty("prix");
  expect(compresserLogo).toHaveBeenCalledWith(LOGO_CHOISI);
  expect(service.envoyerLogoStand).toHaveBeenCalledWith("jeton-logo", LOGO_COMPRESSE);
  expect(screen.getByText(/Grand stand \(25\s000 FCFA\)/)).toBeInTheDocument();
  expect(screen.getByText(/Paiement Wave reçu/)).toBeInTheDocument();
  expect(screen.getByText(/paiement vous sera remboursé/)).toBeInTheDocument();
  expect(creerSessionWave).toHaveBeenCalledWith("jeton-paiement-fictif");
  expect(onglet.location.href).toBe(SESSION.wave_launch_url);
  expect(screen.getByText(/logo a bien été reçu/)).toBeInTheDocument();
});

test("petit stand : aucun second exposant envoyé, même saisi puis abandonné", async () => {
  service.envoyerDemandeStand.mockResolvedValue({ ...REPONSE, email_envoye: false });
  await afficher();
  fireEvent.click(screen.getByRole("radio", { name: /Grand stand/ }));
  saisir("Nom et prénoms du second exposant", "Kone Mariam Fictive");
  await allerAuReglement("petit");
  await accepterPayerEtEnvoyer();
  await screen.findByText(/enregistrée et payée/);
  expect(service.envoyerDemandeStand.mock.calls[0][0]).toEqual(expect.objectContaining({
    offre: "petit", exposant2_nom_prenoms: null, exposant2_sexe: null,
  }));
  expect(service.envoyerLogoStand).not.toHaveBeenCalled();
});

test("« Modifier la fiche » revient à l'étape 1 en conservant les réponses", async () => {
  await afficher();
  await allerAuReglement();
  cliquer("Modifier la fiche");
  expect(await screen.findByRole("heading", { name: "Fiche de réservation" })).toBeInTheDocument();
  expect(screen.getByLabelText(NOM_TITULAIRE)).toHaveValue("Kone Awa Fictive");
  expect(screen.getByRole("radio", { name: /Grand stand/ })).toBeChecked();
});

test("demande déjà existante pour ce numéro : message de l'API", async () => {
  service.envoyerDemandeStand.mockRejectedValue(new ErreurApi("http", {
    status: 409, data: { detail: "Une demande de stand existe déjà pour ce numéro de téléphone" },
  }));
  await afficher();
  await allerAuReglement();
  accepterEtPayer();
  expect(await screen.findByText(/existe déjà pour ce numéro/)).toBeInTheDocument();
  expect(creerSessionWave).not.toHaveBeenCalled();
  expect(onglet.close).toHaveBeenCalled();
});

test("champ refusé par l'API : retour à la fiche avec l'erreur", async () => {
  service.envoyerDemandeStand.mockRejectedValue(new ErreurApi("http", {
    status: 422, data: { detail: [{ loc: ["body", "telephone"], msg: "Numéro de téléphone invalide", type: "value_error" }] },
  }));
  await afficher();
  await allerAuReglement();
  accepterEtPayer();
  expect(await screen.findByRole("heading", { name: "Fiche de réservation" })).toBeInTheDocument();
  expect(screen.getByLabelText("Numéro de téléphone", { exact: false })).toHaveAttribute("aria-invalid", "true");
});

test("formulaire expiré : configuration rechargée, réponses conservées", async () => {
  service.envoyerDemandeStand.mockRejectedValue(new ErreurApi("http", { status: 400, data: { detail: "Formulaire expiré" } }));
  await afficher();
  await allerAuReglement();
  accepterEtPayer();
  expect(await screen.findByText(/vos réponses sont conservées/)).toBeInTheDocument();
  await waitFor(() => expect(service.chargerConfigurationStands).toHaveBeenCalledTimes(2));
  cliquer("Retour à la fiche");
  expect(screen.getByLabelText(NOM_TITULAIRE)).toHaveValue("Kone Awa Fictive");
});

describe("paiement Wave à l'envoi (2026-12-14)", () => {
  test("demande affichée comme envoyée dès que l'API confirme le paiement, jamais avant (2026-12-17)", async () => {
    service.envoyerDemandeStand.mockResolvedValue(REPONSE);
    lireStatutPaiementWave.mockResolvedValue({ ...PAYE, statut: "en_attente" });
    await afficher();
    await allerAuReglement();
    accepterEtPayer();
    expect(await screen.findByText(/En attente de la confirmation de Wave/)).toBeInTheDocument();
    expect(screen.getByText("STAND-TEST26-ABC234")).toBeInTheDocument();
    // Demande enregistrée : la fiche et les engagements ne sont plus modifiables
    expect(screen.queryByRole("button", { name: "Modifier la fiche" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retour à la fiche" })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/J'ai lu le règlement/)).toBeDisabled();
    await waitFor(() => expect(lireStatutPaiementWave.mock.calls.length).toBeGreaterThanOrEqual(2));
    expect(screen.queryByText(/enregistrée et payée/)).not.toBeInTheDocument();
    lireStatutPaiementWave.mockResolvedValue(PAYE);
    expect(await screen.findByText(/enregistrée et payée/)).toBeInTheDocument();
  });

  test("reçu de paiement téléchargeable : référence, entreprise, offre, montant et exposants", async () => {
    service.envoyerDemandeStand.mockResolvedValue(REPONSE);
    await afficher();
    await allerAuReglement();
    await accepterPayerEtEnvoyer();
    cliquer("Télécharger le reçu de paiement (PDF)");
    await waitFor(() => expect(PDFGenerator.generateStandReceiptPDF).toHaveBeenCalledWith({
      reference: "STAND-TEST26-ABC234", entreprise: "Délices Fictifs", offre: "Grand stand", montant: 25000,
      statut: "en_attente", exposants: ["Kone Awa Fictive", "Kone Mariam Fictive"],
    }, { logo: null }));
  });

  // Logo choisi puis passage au règlement et paiement (2026-12-17 : logo imprimé sur le reçu s'il a été transmis)
  const payerAvecLogo = async () => {
    await afficher();
    remplirFiche();
    choisirLogo();
    await screen.findByText(/Logo prêt/);
    cliquer("Continuer");
    await screen.findByRole("heading", { name: "Règlement et envoi" });
    await accepterPayerEtEnvoyer();
    cliquer("Télécharger le reçu de paiement (PDF)");
  };

  test("logo transmis : imprimé sur le reçu (fichier compressé lu localement)", async () => {
    service.envoyerDemandeStand.mockResolvedValue(REPONSE);
    service.envoyerLogoStand.mockResolvedValue({ reference: REPONSE.reference });
    await payerAvecLogo();
    await waitFor(() => expect(PDFGenerator.generateStandReceiptPDF).toHaveBeenCalled());
    const [, options] = PDFGenerator.generateStandReceiptPDF.mock.calls[0];
    expect(options.logo).toMatch(/^data:image\/jpeg;base64,/);
    expect(service.envoyerLogoStand).toHaveBeenCalledTimes(1); // aucun nouvel envoi pour le reçu
  });

  test("logo non transmis (envoi refusé) : reçu sans logo", async () => {
    service.envoyerDemandeStand.mockResolvedValue(REPONSE);
    service.envoyerLogoStand.mockRejectedValue(new ErreurApi(400, { detail: "Délai dépassé (fictif)" }));
    await payerAvecLogo();
    await waitFor(() => expect(PDFGenerator.generateStandReceiptPDF).toHaveBeenCalledWith(
      expect.objectContaining({ reference: "STAND-TEST26-ABC234" }), { logo: null }));
  });

  test("reçu impossible à produire : message, la demande reste affichée", async () => {
    service.envoyerDemandeStand.mockResolvedValue(REPONSE);
    PDFGenerator.generateStandReceiptPDF.mockRejectedValue(new Error("pdf"));
    await afficher();
    await allerAuReglement();
    await accepterPayerEtEnvoyer();
    cliquer("Télécharger le reçu de paiement (PDF)");
    expect(await screen.findByText(/Le reçu n'a pas pu être généré/)).toBeInTheDocument();
    expect(screen.getByText(/enregistrée et payée/)).toBeInTheDocument();
  });

  test("échec Wave : message, relance sans nouvelle demande", async () => {
    service.envoyerDemandeStand.mockResolvedValue(REPONSE);
    lireStatutPaiementWave.mockResolvedValue({ ...PAYE, statut: "echec", message: "Solde Wave insuffisant" });
    await afficher();
    await allerAuReglement();
    accepterEtPayer();
    expect(await screen.findByText("Solde Wave insuffisant")).toBeInTheDocument();
    cliquer("Relancer le paiement");
    await waitFor(() => expect(creerSessionWave).toHaveBeenCalledTimes(2));
    expect(service.envoyerDemandeStand).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/enregistrée et payée/)).not.toBeInTheDocument();
  });

  test("« Faire une autre demande » repart d'un formulaire vierge", async () => {
    service.envoyerDemandeStand.mockResolvedValue(REPONSE);
    await afficher();
    await allerAuReglement();
    await accepterPayerEtEnvoyer();
    cliquer("Faire une autre demande");
    // Reçu pas encore téléchargé : confirmation d'abord (<dialog> non géré par jsdom : hidden)
    expect(screen.getByText("Quitter sans votre reçu ?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Quitter", hidden: true }));
    expect(await screen.findByRole("button", { name: "Continuer" })).toBeInTheDocument();
    await allerAuReglement();
    expect(screen.getByRole("button", { name: /^Payer .* avec Wave$/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Modifier la fiche" })).toBeInTheDocument();
  });
});

describe("logo : même champ que la photo du recensement CO", () => {
  const original = URL.createObjectURL;
  const revoquer = URL.revokeObjectURL;
  // recréées avant chaque test (resetMocks de CRA), rétablies après le bloc : le démontage révoque encore l'URL
  beforeEach(() => {
    URL.createObjectURL = jest.fn(() => "blob:apercu-logo");
    URL.revokeObjectURL = jest.fn();
  });
  afterAll(() => {
    URL.createObjectURL = original;
    URL.revokeObjectURL = revoquer;
  });

  test("cadre vide, puis aperçu du logo entier, changement et retrait", async () => {
    await afficher();
    expect(screen.getByRole("img", { name: "Aucun logo choisi" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retirer le logo" })).not.toBeInTheDocument();
    choisirLogo();
    const apercu = await screen.findByRole("img", { name: "Aperçu du logo choisi" });
    expect(apercu).toHaveAttribute("src", "blob:apercu-logo");
    expect(screen.getByRole("button", { name: "Changer de logo" })).toBeInTheDocument();
    cliquer("Retirer le logo");
    expect(screen.getByRole("img", { name: "Aucun logo choisi" })).toBeInTheDocument();
    expect(screen.queryByText(/Logo prêt/)).not.toBeInTheDocument();
  });

  test("logo refusé : message affiché, aucun aperçu", async () => {
    compresserLogo.mockRejectedValue(new ErreurPhoto("Format non accepté : JPEG, PNG ou WEBP."));
    await afficher();
    choisirLogo();
    expect(await screen.findByText(/Format non accepté/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Aucun logo choisi" })).toBeInTheDocument();
  });

  test("pendant la préparation du logo, « Continuer » est bloqué", async () => {
    let terminer;
    compresserLogo.mockReturnValue(new Promise((resolve) => (terminer = resolve)));
    await afficher();
    remplirFiche();
    choisirLogo();
    // deux boutons portent alors ce libellé : celui du champ logo et celui de la fiche (désactivé)
    const occupes = await screen.findAllByRole("button", { name: "Préparation du logo…" });
    expect(occupes).toHaveLength(2);
    const soumettre = occupes.find((bouton) => bouton.type === "submit");
    expect(soumettre).toBeDisabled();
    fireEvent.click(soumettre);
    expect(screen.queryByRole("heading", { name: "Règlement et envoi" })).not.toBeInTheDocument();
    await act(async () => terminer(LOGO_COMPRESSE));
    expect(screen.getByRole("button", { name: "Continuer" })).toBeEnabled();
  });
});

describe("avertissement avant de quitter sans le reçu (2026-12-17)", () => {
  const quitterOnglet = () => {
    const evenement = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(evenement);
    return evenement.defaultPrevented;
  };
  const bouton = (name) => screen.getByRole("button", { name, hidden: true }); // <dialog> non géré par jsdom

  test("fermeture de l'onglet et navigation avertis tant que le reçu n'est pas téléchargé", async () => {
    service.envoyerDemandeStand.mockResolvedValue(REPONSE);
    await afficher();
    await allerAuReglement();
    await accepterPayerEtEnvoyer();
    expect(quitterOnglet()).toBe(true);
    // Lien de l'en-tête : fenêtre de confirmation avec la référence
    fireEvent.click(screen.getByRole("link", { name: "Accueil" }));
    expect(await screen.findByText("Quitter sans votre reçu ?")).toBeInTheDocument();
    expect(screen.getByText(/notez au moins la référence : STAND-TEST26-ABC234/)).toBeInTheDocument();
    fireEvent.click(bouton("Rester sur la page"));
    await waitFor(() => expect(screen.queryByText("Quitter sans votre reçu ?")).not.toBeInTheDocument());
    expect(screen.getByText(/enregistrée et payée/)).toBeInTheDocument();
    // Reçu téléchargé : plus d'avertissement
    cliquer("Télécharger le reçu de paiement (PDF)");
    await waitFor(() => expect(quitterOnglet()).toBe(false));
    fireEvent.click(screen.getByRole("link", { name: "Accueil" }));
    expect(await screen.findByText("Autre page")).toBeInTheDocument();
  });

  test("« Faire une autre demande » : « Rester sur la page » garde la demande affichée", async () => {
    service.envoyerDemandeStand.mockResolvedValue(REPONSE);
    await afficher();
    await allerAuReglement();
    await accepterPayerEtEnvoyer();
    cliquer("Faire une autre demande");
    fireEvent.click(bouton("Rester sur la page"));
    expect(screen.queryByText("Quitter sans votre reçu ?")).not.toBeInTheDocument();
    expect(screen.getByText(/enregistrée et payée/)).toBeInTheDocument();
  });

  test("reçu en échec : l'avertissement reste actif", async () => {
    service.envoyerDemandeStand.mockResolvedValue(REPONSE);
    PDFGenerator.generateStandReceiptPDF.mockRejectedValue(new Error("pdf"));
    await afficher();
    await allerAuReglement();
    await accepterPayerEtEnvoyer();
    cliquer("Télécharger le reçu de paiement (PDF)");
    await screen.findByText(/Le reçu n'a pas pu être généré/);
    expect(quitterOnglet()).toBe(true);
  });
});
