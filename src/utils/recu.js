// Lot 7 — reçu d'inscription v2 (maquette docs/taf/maquettes/07_recu_et_pwa.html du dossier parent) : règles pures,
// testées par src/utils/recu.test.js. Le reçu circule (imprimé, partagé) : aucune donnée de santé n'y figure. Le QR
// code contient seulement le matricule, comme avant (reçus et badges déjà imprimés restent lisibles).

/**
 * Statut de paiement imprimé. L'API ne renvoie pas le statut au site public (null) : avec une preuve de paiement
 * envoyée, le reçu l'indique sans prétendre que le paiement est vérifié.
 */
export const paiementRecu = (statut, preuveEnvoyee = false) => {
  if (statut === "verifie" || statut === "completed") return { libelle: "Paiement vérifié", ton: "ok" };
  if (statut === "rejete") return { libelle: "Paiement refusé : contactez l'organisation", ton: "refus" };
  if (preuveEnvoyee) return { libelle: "Preuve de paiement reçue, vérification en cours", ton: "info" };
  return { libelle: "Paiement en attente de vérification", ton: "attente" };
};

export const sexeRecu = (sexe) => (sexe === "M" ? "Masculin" : sexe === "F" ? "Féminin" : sexe || "—");

/** « 16 ans » ; « — » sans âge. */
export const ageRecu = (age) => (age !== null && age !== undefined && `${age}`.trim() !== "" ? `${age} ans` : "—");

/** « Émis le 14/12/2026 à 10 h 42 » (heure locale). */
export const emissionRecu = (maintenant = new Date()) => {
  const date = maintenant.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const h = String(maintenant.getHours()).padStart(2, "0");
  const m = String(maintenant.getMinutes()).padStart(2, "0");
  return `Émis le ${date} à ${h} h ${m}`;
};

/** Recu-AnNour-ANNOUR26-NASSR-001.pdf (caractères sûrs seulement). */
export const nomFichierRecu = (matricule) =>
  `Recu-AnNour-${String(matricule || "inscription").replace(/[^A-Za-z0-9-]/g, "") || "inscription"}.pdf`;

/** Champs « Participant » : jamais de donnée de santé ; valeurs vides omises (sauf sexe et âge). */
export const champsParticipant = (personnel = {}, dortoir = "") =>
  [
    { libelle: "Sexe", valeur: sexeRecu(personnel.sexe) },
    { libelle: "Âge", valeur: ageRecu(personnel.age) },
    { libelle: "Niveau scolaire", valeur: (personnel.niveauAcademique || "").trim() },
    { libelle: "Commune", valeur: (personnel.communeHabitation || "").trim() },
    { libelle: "Dortoir", valeur: (dortoir || "").trim() },
    { libelle: "Contact parent", valeur: (personnel.contactParent || "").trim() },
  ].filter((c) => c.valeur !== "");

export const ETAPES_RECU = [
  { titre: "À l'accueil", texte: "Présentez ce reçu, imprimé ou sur votre téléphone." },
  { titre: "Pendant le séminaire", texte: "Le QR code sert aux tests, aux présences et à l'infirmerie." },
  { titre: "Gardez-le", texte: "En cas de perte, le matricule suffit pour vous retrouver." },
];

export const A_APPORTER = "effets personnels, vêtements, nécessaire de toilette, Coran, cahier et stylo.";

/** Options du QR code (reçu et écran de confirmation) : correction M, marge réduite, bonne définition. */
export const OPTIONS_QR = { errorCorrectionLevel: "M", margin: 1, width: 600 };

/** Avertissement avant de quitter l'écran de confirmation sans avoir téléchargé le reçu (2026-12-17). */
export const messageRecuManquant = (matricule) =>
  "Vous n'avez pas encore téléchargé votre reçu d'inscription : il vous sera demandé à l'accueil du séminaire. "
  + "Restez sur la page et cliquez sur « Télécharger mon reçu (PDF) »"
  + (matricule ? `, ou notez au moins votre matricule : ${matricule}.` : ".");
