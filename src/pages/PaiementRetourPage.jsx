// src/pages/PaiementRetourPage.jsx
// Page de retour après le paiement Wave (success_url / error_url des sessions, ?j=<jeton de paiement>[&echec=1]).
// Elle ne fait que LIRE le statut auprès de l'API (qui relit la session chez Wave) : elle ne déclare jamais un
// paiement réussi d'elle-même. Aucune donnée personnelle affichée (matricule ou référence du stand seulement).
// Paiement confirmé (2026-12-17) : l'onglet du formulaire de la même référence est prévenu (canal entre onglets,
// src/services/paiementWave.js) ; s'il répond, cette page se ferme pour y ramener (inscription validée et reçu). Sinon
// elle reste ouverte avec ses consignes ; pour un stand, le reçu de paiement se télécharge aussi ici (GET
// /stands/paiement : référence, entreprise, offre, sans coordonnées).
// Contrat : dépôt Backend, docs/features/PAIEMENT_WAVE.md.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import EntetePublic from "../components/Commun/EntetePublic";
import ConfirmationSortie from "../components/Commun/ConfirmationSortie";
import { useAvertissementSortie } from "../hooks/useAvertissementSortie";
import { messageRecuStandManquant } from "../utils/recuStand";
import PDFGenerator from "../components/PDFGenerator";
import {
  creerSessionWave,
  formaterMontant,
  INTERVALLE_STATUT_MS,
  lireInformationsPaiementStand,
  lireStatutPaiementWave,
  messageErreurPaiement,
  signalerPaiementConfirme,
} from "../services/paiementWave";
import "./RecensementCoPage.css";

const LIEN_INVALIDE = "Ce lien de paiement est incomplet. Utilisez le lien reçu ou recommencez depuis le site.";

const PaiementRetourPage = ({
  intervalleMs = INTERVALLE_STATUT_MS,
  essaisMax = 30,
  naviguer = (url) => window.location.assign(url),
  // Fermeture de l'onglet : refusée par le navigateur s'il n'a pas été ouvert par le site (la page reste alors affichée)
  fermerOnglet = () => window.close(),
  delaiFermetureMs = 1500,
}) => {
  const [parametres] = useSearchParams();
  const jeton = parametres.get("j") || "";
  const retourEchec = parametres.get("echec") === "1";
  const [etat, setEtat] = useState({ chargement: true, donnees: null, erreur: jeton ? "" : LIEN_INVALIDE });
  const [attenteLongue, setAttenteLongue] = useState(false);
  const [relance, setRelance] = useState({ enCours: false, erreur: "" });
  const essais = useRef(0);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [recu, setRecu] = useState({ enCours: false, erreur: "", telecharge: false });

  const lire = useCallback(async () => {
    try {
      const donnees = await lireStatutPaiementWave(jeton);
      setEtat({ chargement: false, donnees, erreur: "" });
      return donnees;
    } catch (erreur) {
      setEtat({ chargement: false, donnees: null,
        erreur: messageErreurPaiement(erreur, "Lien de paiement expiré ou invalide.") });
      return null;
    }
  }, [jeton]);

  useEffect(() => {
    if (!jeton) return undefined;
    let actif = true;
    let minuterie = null;
    essais.current = 0;
    const tour = async () => {
      const donnees = await lire();
      if (!actif || !donnees || donnees.statut === "paye") return;
      essais.current += 1;
      // Retour d'échec de Wave : une seule lecture (le paiement a peut-être réussi entre-temps)
      if (retourEchec || ["echec", "expire"].includes(donnees.statut)) return;
      if (essais.current >= essaisMax) {
        setAttenteLongue(true);
        return;
      }
      minuterie = setTimeout(tour, intervalleMs);
    };
    tour();
    return () => {
      actif = false;
      clearTimeout(minuterie);
    };
  }, [jeton, lire, retourEchec, intervalleMs, essaisMax]);

  // Paiement confirmé : prévenir l'onglet du formulaire ; s'il répond, fermer cet onglet pour y revenir
  const referencePayee = etat.donnees?.statut === "paye" ? etat.donnees.reference : null;
  const fermeture = useRef({ fermerOnglet, delaiFermetureMs });
  fermeture.current = { fermerOnglet, delaiFermetureMs };
  useEffect(() => {
    if (!referencePayee) return undefined;
    let minuterie = null;
    const fermerCanal = signalerPaiementConfirme(referencePayee, () => {
      if (minuterie) return;
      setFormulaireOuvert(true);
      minuterie = setTimeout(() => fermeture.current.fermerOnglet(), fermeture.current.delaiFermetureMs);
    });
    return () => {
      fermerCanal();
      clearTimeout(minuterie);
    };
  }, [referencePayee]);

  // Reçu de paiement d'un stand, depuis cette page (onglet du formulaire fermé ou paiement par le lien personnel)
  const telechargerRecuStand = async () => {
    setRecu((r) => ({ ...r, enCours: true, erreur: "" }));
    try {
      const stand = await lireInformationsPaiementStand(jeton);
      await PDFGenerator.generateStandReceiptPDF({
        reference: stand.reference, entreprise: stand.entreprise, offre: stand.offre,
        montant: etat.donnees?.montant ?? stand.prix, statut: stand.statut, stands: stand.stands,
      });
      setRecu({ enCours: false, erreur: "", telecharge: true });
    } catch (erreur) {
      setRecu({ enCours: false, telecharge: false,
        erreur: messageErreurPaiement(erreur, "Le reçu n'a pas pu être généré. Notez votre référence et réessayez.") });
    }
  };

  const relancer = async () => {
    setRelance({ enCours: true, erreur: "" });
    try {
      const session = await creerSessionWave(jeton);
      if (session.statut === "paye") {
        await lire();
        setRelance({ enCours: false, erreur: "" });
        return;
      }
      naviguer(session.wave_launch_url);
    } catch (erreur) {
      setRelance({ enCours: false, erreur: messageErreurPaiement(erreur) });
    }
  };

  const actualiser = () => {
    setAttenteLongue(false);
    essais.current = 0;
    lire();
  };

  const { donnees } = etat;
  const estStand = donnees?.objet === "stand";
  // Stand payé, reçu proposé ici (onglet du formulaire absent) et pas encore téléchargé : avertir avant de quitter
  const recuEnAttente = estStand && donnees?.statut === "paye" && !formulaireOuvert && !recu.telecharge;
  const { sortie } = useAvertissementSortie(recuEnAttente);
  const echoue = donnees && donnees.statut !== "paye" && (retourEchec || ["echec", "expire"].includes(donnees.statut));

  const contenu = () => {
    if (etat.erreur) {
      return (
        <div className="rco-alerte rco-alerte-erreur" role="alert">
          <p className="rco-alerte-titre">{etat.erreur}</p>
          <div className="rco-actions">
            <Link className="rco-bouton rco-bouton-secondaire" to="/">Retour à l'accueil</Link>
          </div>
        </div>
      );
    }
    if (etat.chargement || !donnees) {
      return <p role="status">Vérification de votre paiement…</p>;
    }
    if (donnees.statut === "paye") {
      return (
        <div className="rco-alerte rco-alerte-succes" role="status">
          <p className="rco-alerte-titre">Paiement confirmé ✓</p>
          {estStand ? (
            <p>
              Le paiement de votre demande de stand (référence <strong>{donnees.reference}</strong>,{" "}
              {formaterMontant(donnees.montant)}) est bien reçu. Votre demande est enregistrée et sera étudiée par
              l'organisation ; si elle n'est pas retenue, ce paiement vous sera remboursé.
            </p>
          ) : (
            <>
              <p>
                {/* Message de l'API (ex. paiement tardif, dortoir complet) : l'inscription n'est pas dite validée */}
                Votre inscription (matricule <strong>{donnees.reference}</strong>) est payée
                {donnees.message ? "" : " et validée"} ({formaterMontant(donnees.montant)}).
              </p>
              {donnees.message && <p><strong>{donnees.message}</strong></p>}
            </>
          )}
          {formulaireOuvert ? (
            <p>Retour à l'onglet de votre {estStand ? "demande" : "inscription"}…</p>
          ) : estStand ? (
            <p>Téléchargez votre reçu de paiement ci-dessous. Vous pouvez ensuite fermer cet onglet.</p>
          ) : (
            <p>
              Votre reçu (PDF) s'affiche dans l'onglet de votre inscription : revenez-y pour le télécharger, puis fermez
              cet onglet. Si vous l'avez fermé, notez ce matricule et présentez-le à l'accueil du séminaire.
            </p>
          )}
          {recu.erreur && <p role="alert">{recu.erreur}</p>}
          <div className="rco-actions">
            {estStand && (
              <button type="button" className="rco-bouton rco-bouton-principal" onClick={telechargerRecuStand}
                disabled={recu.enCours}>
                {recu.enCours ? "Préparation du reçu…" : "Télécharger le reçu de paiement (PDF)"}
              </button>
            )}
            <Link className="rco-bouton rco-bouton-secondaire" to="/">Retour à l'accueil</Link>
          </div>
        </div>
      );
    }
    if (echoue) {
      return (
        <div className="rco-alerte rco-alerte-erreur" role="alert">
          <p className="rco-alerte-titre">Le paiement n'a pas abouti</p>
          <p>{donnees.message || "Le paiement a été annulé ou refusé par Wave. Aucun montant n'a été débité."}</p>
          {relance.erreur && <p>{relance.erreur}</p>}
          <div className="rco-actions">
            <button type="button" className="rco-bouton rco-bouton-principal" onClick={relancer}
              disabled={relance.enCours}>
              {relance.enCours ? "Préparation…" : `Relancer le paiement (${formaterMontant(donnees.montant)})`}
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="rco-alerte rco-alerte-info" role="status">
        <p className="rco-alerte-titre">Confirmation du paiement en cours…</p>
        <p>
          Wave confirme votre paiement : cette page se met à jour automatiquement. Ne payez pas une seconde fois.
        </p>
        {attenteLongue && (
          <>
            <p>
              La confirmation prend plus de temps que prévu. Si votre compte Wave a été débité, le paiement sera pris en
              compte automatiquement ; sinon, contactez l'organisation en indiquant la référence {donnees.reference}.
            </p>
            <div className="rco-actions">
              <button type="button" className="rco-bouton rco-bouton-secondaire" onClick={actualiser}>
                Actualiser
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="rco-page" lang="fr">
      <EntetePublic titre="Paiement Wave" />
      <main className="rco-conteneur rco-principal">
        <div className="rco-carte" aria-live="polite">{contenu()}</div>
      </main>
      {recuEnAttente && sortie.state === "blocked" && (
        <ConfirmationSortie
          titre="Quitter sans votre reçu ?"
          message={messageRecuStandManquant(donnees.reference)}
          onRester={() => sortie.reset()}
          onQuitter={() => sortie.proceed()}
        />
      )}
    </div>
  );
};

export default PaiementRetourPage;
