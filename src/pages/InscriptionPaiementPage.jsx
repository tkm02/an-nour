// src/pages/InscriptionPaiementPage.jsx
// Reprise du paiement d'une inscription (lien personnel renvoyé par l'administration : /inscription/paiement?j=<jeton>)
// quand la personne a fermé le formulaire avant de payer. Aucune donnée personnelle affichée : matricule et montant
// fixés par l'API. La confirmation est affichée par /paiement/retour après le passage sur Wave.
// Contrat : dépôt Backend, docs/features/PAIEMENT_WAVE.md.
import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EDITION } from "../edition";
import {
  creerSessionWave,
  formaterMontant,
  lireStatutPaiementWave,
  messageErreurPaiement,
} from "../services/paiementWave";
import "./RecensementCoPage.css";
import "./StandsPage.css";

const LIEN_INCOMPLET = "Ce lien de paiement est incomplet. Utilisez le lien reçu de l'administration.";
const LIEN_INVALIDE = "Lien de paiement expiré ou invalide. Contactez l'administration du séminaire.";

const InscriptionPaiementPage = ({ naviguer = (url) => window.location.assign(url) }) => {
  const [parametres] = useSearchParams();
  const jeton = parametres.get("j") || "";
  const [etat, setEtat] = useState({ inscription: null, erreur: jeton ? "" : LIEN_INCOMPLET });
  const [paiement, setPaiement] = useState({ enCours: false, erreur: "" });

  const charger = useCallback(async () => {
    try {
      const reponse = await lireStatutPaiementWave(jeton);
      setEtat(reponse.objet === "inscription" ? { inscription: reponse, erreur: "" }
        : { inscription: null, erreur: LIEN_INVALIDE });
    } catch (erreur) {
      setEtat({ inscription: null, erreur: messageErreurPaiement(erreur, LIEN_INVALIDE) });
    }
  }, [jeton]);

  useEffect(() => {
    if (jeton) charger();
  }, [jeton, charger]);

  const payer = async () => {
    setPaiement({ enCours: true, erreur: "" });
    try {
      const session = await creerSessionWave(jeton);
      if (session.statut === "paye") {
        await charger();
        setPaiement({ enCours: false, erreur: "" });
        return;
      }
      naviguer(session.wave_launch_url);
    } catch (erreur) {
      setPaiement({ enCours: false, erreur: messageErreurPaiement(erreur) });
    }
  };

  const { inscription } = etat;

  const contenu = () => {
    if (etat.erreur) {
      return (
        <div className="rco-alerte rco-alerte-erreur" role="alert">
          <p className="rco-alerte-titre">{etat.erreur}</p>
        </div>
      );
    }
    if (!inscription) return <p role="status">Chargement de votre inscription…</p>;
    const details = (
      <ul className="stand-paiement-details">
        <li>Matricule : <strong className="stand-reference">{inscription.reference}</strong></li>
        <li>Montant : <strong>{formaterMontant(inscription.montant)}</strong></li>
      </ul>
    );
    if (inscription.statut === "paye") {
      return (
        <div className="rco-alerte rco-alerte-succes" role="status">
          <p className="rco-alerte-titre">Votre inscription est payée ✓</p>
          {details}
          {/* Payée après expiration, dortoir complet : le message de l'API prévient la personne */}
          {inscription.message && <p><strong>{inscription.message}</strong></p>}
          <p>Notez votre matricule et présentez-le à l'accueil du séminaire.</p>
        </div>
      );
    }
    return (
      <>
        <p>Réglez votre inscription en ligne avec Wave pour la confirmer.</p>
        {details}
        {inscription.message && (
          <div className="rco-alerte rco-alerte-info" role="status"><p>{inscription.message}</p></div>
        )}
        {paiement.erreur && (
          <div className="rco-alerte rco-alerte-erreur" role="alert">
            <p className="rco-alerte-titre">{paiement.erreur}</p>
          </div>
        )}
        <div className="rco-actions">
          <button type="button" className="rco-bouton rco-bouton-principal" onClick={payer} disabled={paiement.enCours}>
            {paiement.enCours ? "Préparation du paiement…" : `Payer ${formaterMontant(inscription.montant)} avec Wave`}
          </button>
        </div>
        <p className="stand-rappel">
          Vous serez redirigé vers Wave, puis ramené sur ce site pour la confirmation. Ne payez qu'une seule fois.
        </p>
      </>
    );
  };

  return (
    <div className="rco-page" lang="fr">
      <header className="rco-entete">
        <div className="rco-conteneur">
          <p className="rco-surtitre">Séminaire {EDITION.nom}</p>
          <h1>Paiement de votre inscription</h1>
        </div>
      </header>
      <main className="rco-conteneur rco-principal">
        <div className="rco-carte" aria-live="polite">{contenu()}</div>
        <p><Link to="/">Retour à l'accueil</Link></p>
      </main>
    </div>
  );
};

export default InscriptionPaiementPage;
