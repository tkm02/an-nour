// Reçu de paiement d'une demande de stand (2026-12-17) : règles pures, testées par src/utils/recuStand.test.js.
// Le reçu est produit dans le navigateur, depuis le formulaire (après le paiement) ou depuis la page de retour Wave
// (données de GET /stands/paiement : référence, entreprise, offre, prix, stands, statuts ; aucune coordonnée).

/** Statut imprimé : le paiement est toujours confirmé par l'API avant que le reçu soit proposé. */
export const statutRecuStand = (statut) => {
  if (statut === "validee") return { libelle: "Paiement reçu · demande validée", ton: "ok" };
  if (statut === "refusee") {
    return { libelle: "Paiement reçu · demande non retenue, remboursement prévu", ton: "attente" };
  }
  return { libelle: "Paiement reçu · demande en cours d'étude", ton: "ok" };
};

export const TEXTE_SUITE_STAND = {
  en_attente: "L'organisation étudie votre demande et vous communique sa décision. Si elle n'est pas retenue, ce "
    + "paiement vous est remboursé.",
  validee: "Votre demande est validée. Présentez ce reçu ou sa référence à l'organisation à votre arrivée.",
  refusee: "Votre demande n'a pas été retenue : ce paiement vous sera remboursé par l'organisation.",
};

export const texteSuiteStand = (statut) => TEXTE_SUITE_STAND[statut] || TEXTE_SUITE_STAND.en_attente;

/**
 * Champs « Réservation » du reçu ; valeurs vides omises.
 * @param recu { offre, montant, exposants: [noms], stands: [numéros] }
 */
export const champsRecuStand = (recu = {}, formaterMontant = String) =>
  [
    { libelle: "Offre", valeur: (recu.offre || "").trim() },
    { libelle: "Montant payé", valeur: typeof recu.montant === "number" ? formaterMontant(recu.montant) : "" },
    { libelle: "Moyen de paiement", valeur: "Wave (paiement en ligne)" },
    { libelle: "Exposant(s)", valeur: (recu.exposants || []).map((n) => (n || "").trim()).filter(Boolean).join(", ") },
    { libelle: "Stand(s) attribué(s)", valeur: (recu.stands || []).filter(Boolean).join(", ") },
  ].filter((c) => c.valeur !== "");

/** Recu-Stand-AnNour-STD-0001.pdf (caractères sûrs seulement). */
export const nomFichierRecuStand = (reference) =>
  `Recu-Stand-AnNour-${String(reference || "demande").replace(/[^A-Za-z0-9-]/g, "") || "demande"}.pdf`;

/** Avertissement avant de quitter une page qui propose le reçu sans l'avoir téléchargé (2026-12-17). */
export const messageRecuStandManquant = (reference) =>
  "Vous n'avez pas encore téléchargé le reçu de paiement de votre demande de stand. Restez sur la page et cliquez "
  + "sur « Télécharger le reçu de paiement (PDF) »" + (reference ? `, ou notez au moins la référence : ${reference}.` : ".");
