// src/pages/StandPaiementPage.jsx
// Reprise du paiement d'une demande de stand (lien personnel renvoyé par l'organisation, par WhatsApp ou SMS :
// /stands/paiement?j=<jeton>) quand le paiement n'a pas abouti à l'envoi du formulaire. Montant fixé par l'API (prix
// de l'offre) ; la confirmation est affichée par la page de retour (/paiement/retour) après le passage sur Wave.
// Contrat : dépôt Backend, docs/features/PAIEMENT_WAVE.md.
import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EDITION } from "../edition";
import {
  creerSessionWave,
  formaterMontant,
  lireInformationsPaiementStand,
  messageErreurPaiement,
} from "../services/paiementWave";
import "./RecensementCoPage.css";
import "./StandsPage.css";

const LIEN_INVALIDE = "Ce lien de paiement est incomplet. Utilisez le lien reçu de l'organisation.";

const StandPaiementPage = ({ naviguer = (url) => window.location.assign(url) }) => {
  const [parametres] = useSearchParams();
  const jeton = parametres.get("j") || "";
  const [etat, setEtat] = useState({ chargement: Boolean(jeton), stand: null, erreur: jeton ? "" : LIEN_INVALIDE });
  const [paiement, setPaiement] = useState({ enCours: false, erreur: "" });

  const charger = useCallback(async () => {
    setEtat((e) => ({ ...e, chargement: true, erreur: "" }));
    try {
      const stand = await lireInformationsPaiementStand(jeton);
      setEtat({ chargement: false, stand, erreur: "" });
    } catch (erreur) {
      setEtat({ chargement: false, stand: null,
        erreur: messageErreurPaiement(erreur, "Lien de paiement expiré ou invalide. Contactez l'organisation.") });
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

  const { stand } = etat;

  const contenu = () => {
    if (etat.erreur) {
      return (
        <div className="rco-alerte rco-alerte-erreur" role="alert">
          <p className="rco-alerte-titre">{etat.erreur}</p>
        </div>
      );
    }
    if (etat.chargement || !stand) return <p role="status">Chargement de votre réservation…</p>;
    const details = (
      <ul className="stand-paiement-details">
        <li>Référence : <strong className="stand-reference">{stand.reference}</strong></li>
        <li>Entreprise / activité : <strong>{stand.entreprise}</strong></li>
        <li>Offre : <strong>{stand.offre}</strong></li>
        {stand.stands?.length > 0 && <li>Stand attribué : <strong>{stand.stands.join(", ")}</strong></li>}
        <li>Montant : <strong>{formaterMontant(stand.prix)}</strong></li>
      </ul>
    );
    if (stand.statut === "refusee") {
      return (
        <div className="rco-alerte rco-alerte-info" role="status">
          <p className="rco-alerte-titre">Cette demande de stand n'a pas été retenue.</p>
          <p>
            {stand.statut_paiement === "a_rembourser"
              ? "Votre paiement vous sera remboursé par l'organisation."
              : "Aucun paiement n'est possible. Contactez l'organisation pour toute question."}
          </p>
        </div>
      );
    }
    if (stand.statut_paiement === "paye") {
      return (
        <div className="rco-alerte rco-alerte-succes" role="status">
          <p className="rco-alerte-titre">Votre demande de stand est payée ✓</p>
          {details}
          <p>
            {stand.statut === "validee"
              ? "Merci ! L'organisation vous recontactera pour l'installation."
              : "Merci ! Votre demande sera étudiée par l'organisation ; la décision vous sera communiquée."}
          </p>
        </div>
      );
    }
    if (!stand.paiement_en_ligne) {
      return (
        <div className="rco-alerte rco-alerte-info" role="status">
          <p className="rco-alerte-titre">Le paiement en ligne n'est pas disponible pour le moment.</p>
          {details}
          <p>Réessayez plus tard ou contactez l'organisation en rappelant votre référence.</p>
        </div>
      );
    }
    return (
      <>
        <p>
          Réglez votre demande de stand en ligne avec Wave : elle sera ensuite étudiée par l'organisation (paiement
          remboursé si elle n'est pas retenue).
        </p>
        {details}
        {paiement.erreur && (
          <div className="rco-alerte rco-alerte-erreur" role="alert">
            <p className="rco-alerte-titre">{paiement.erreur}</p>
          </div>
        )}
        <div className="rco-actions">
          <button type="button" className="rco-bouton rco-bouton-principal" onClick={payer} disabled={paiement.enCours}>
            {paiement.enCours ? "Préparation du paiement…" : `Payer ${formaterMontant(stand.prix)} avec Wave`}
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
          <h1>Paiement de votre stand</h1>
        </div>
      </header>
      <main className="rco-conteneur rco-principal">
        <div className="rco-carte" aria-live="polite">{contenu()}</div>
        <p><Link to="/">Retour à l'accueil</Link></p>
      </main>
    </div>
  );
};

export default StandPaiementPage;
