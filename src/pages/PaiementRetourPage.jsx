// src/pages/PaiementRetourPage.jsx
// Page de retour après le paiement Wave (success_url / error_url des sessions, ?j=<jeton de paiement>[&echec=1]).
// Elle ne fait que LIRE le statut auprès de l'API (qui relit la session chez Wave) : elle ne déclare jamais un
// paiement réussi d'elle-même. Aucune donnée personnelle affichée (matricule ou référence du stand seulement).
// Contrat : dépôt Backend, docs/features/PAIEMENT_WAVE.md.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EDITION } from "../edition";
import {
  creerSessionWave,
  formaterMontant,
  INTERVALLE_STATUT_MS,
  lireStatutPaiementWave,
  messageErreurPaiement,
} from "../services/paiementWave";
import "./RecensementCoPage.css";

const LIEN_INVALIDE = "Ce lien de paiement est incomplet. Utilisez le lien reçu ou recommencez depuis le site.";

const PaiementRetourPage = ({
  intervalleMs = INTERVALLE_STATUT_MS,
  essaisMax = 30,
  naviguer = (url) => window.location.assign(url),
}) => {
  const [parametres] = useSearchParams();
  const jeton = parametres.get("j") || "";
  const retourEchec = parametres.get("echec") === "1";
  const [etat, setEtat] = useState({ chargement: true, donnees: null, erreur: jeton ? "" : LIEN_INVALIDE });
  const [attenteLongue, setAttenteLongue] = useState(false);
  const [relance, setRelance] = useState({ enCours: false, erreur: "" });
  const essais = useRef(0);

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
              {formaterMontant(donnees.montant)}) est bien reçu. Retournez sur l'onglet du formulaire pour envoyer
              votre demande ; si vous l'avez fermé, elle est déjà enregistrée et sera étudiée par l'organisation.
            </p>
          ) : (
            <>
              <p>
                Votre inscription (matricule <strong>{donnees.reference}</strong>) est payée ({formaterMontant(
                  donnees.montant)}).
              </p>
              {donnees.message && <p><strong>{donnees.message}</strong></p>}
              <p>
                Retournez sur l'onglet de votre inscription et cliquez sur « Terminer l'inscription » pour obtenir votre
                reçu (PDF). Si vous l'avez fermé, notez ce matricule et présentez-le à l'accueil du séminaire.
              </p>
            </>
          )}
          <div className="rco-actions">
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
      <header className="rco-entete">
        <div className="rco-conteneur">
          <p className="rco-surtitre">Séminaire {EDITION.nom}</p>
          <h1>Paiement Wave</h1>
        </div>
      </header>
      <main className="rco-conteneur rco-principal">
        <div className="rco-carte" aria-live="polite">{contenu()}</div>
      </main>
    </div>
  );
};

export default PaiementRetourPage;
