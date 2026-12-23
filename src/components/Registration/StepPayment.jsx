// src/components/Registration/StepPayment.jsx
// Paiement en ligne Wave (décisions du 2026-12-14) : plus d'envoi de capture de reçu. Le bouton « Payer avec Wave »
// enregistre l'inscription (en attente de paiement), ouvre la page Wave dans un nouvel onglet, puis l'étape attend
// la confirmation du SERVEUR (webhook Wave ou lecture de la session). Dès que l'API répond « paye », l'étape passe
// d'elle-même à l'écran « inscription validée » avec le reçu (2026-12-17, remplace le bouton « Terminer l'inscription »
// du 2026-12-14). Le montant est fixé par l'API (REGISTRATION_FEE). Contrat : dépôt Backend,
// docs/features/PAIEMENT_WAVE.md.
import React, { useEffect, useRef, useState } from "react";
import logoWave from "../../images/wave.png";
import Icone from "../Commun/Icone";
import "./StepPayment.css";
import { getApiErrorMessage } from "../../utils/apiErrors";
import { envoyerInscription as envoyerInscriptionApi } from "../../services/api";
import { formaterMontant, INTERVALLE_STATUT_MS } from "../../services/paiementWave";
import { DELAI_MINIMAL_MS, useJetonFormulaire } from "../../hooks/useJetonFormulaire";
import { usePaiementWave } from "../../hooks/usePaiementWave";
import { completerInscription, inscriptionComplete } from "../../utils/inscription/stockage";
import {
  construireInscription,
  formulaireExpire,
  MESSAGE_SESSION_REINSCRIPTION,
  typeErreurReinscription,
} from "../../utils/inscription/reinscription";
import { formaterLimite } from "../../utils/inscription/limitePaiement";
import { optionsReprisePhoto, PHOTO_VIDE, statutApresCreation } from "../../utils/inscription/photo";

const StepPayment = ({
  data,
  onNext,
  onPrevious,
  // Réinscription (TAF lot 2) : jeton en mémoire uniquement, renouvelé automatiquement s'il a expiré
  jetonReinscription = null,
  onRenouvelerReinscription,
  // Photo d'identité (en mémoire) : reprise de la photo de l'an dernier dans le corps, envoi après la création
  photo = PHOTO_VIDE,
  onPhotoApresCreation,
  // Tarif annoncé par l'API (GET /registrations/status) ; le montant facturé est toujours celui du serveur
  montant = null,
  onPaiementConfirme,
  intervalleMs = INTERVALLE_STATUT_MS,
  delaiMinimalMs = DELAI_MINIMAL_MS,
}) => {
  const obtenirJeton = useJetonFormulaire({ delaiMinimalMs });
  const champPiege = useRef(null);
  const paiement = usePaiementWave({ intervalleMs });
  const { etat: etape, session } = paiement;
  // Matricule de l'inscription créée (le jeton de paiement reste dans le hook, en mémoire uniquement)
  const [matricule, setMatricule] = useState(null);
  // Date après laquelle l'inscription impayée expire (null : l'API n'applique pas cette règle)
  const [limite, setLimite] = useState("");
  // Inscription en attente du même séminariste retrouvée et reprise par l'API (doublons, 2026-12-23)
  const [reprise, setReprise] = useState(false);
  const termine = useRef(false);

  const montantAffiche = paiement.montantPaye ?? session?.montant ?? montant;

  // ===== CRÉATION DE L'INSCRIPTION (une seule fois) =====

  const poster = (jeton, jetonFormulaire) =>
    envoyerInscriptionApi(
      construireInscription(inscriptionComplete(data), jeton, optionsReprisePhoto(photo), {
        jeton: jetonFormulaire,
        siteWeb: champPiege.current?.value || "",
      })
    );

  const envoyer = async (jeton) => {
    const jetonFormulaire = await obtenirJeton();
    try {
      return await poster(jeton, jetonFormulaire);
    } catch (error) {
      // Jeton du formulaire refusé (page ouverte longtemps, serveur redémarré) : un seul nouvel essai
      if (!formulaireExpire(error)) throw error;
      return poster(jeton, await obtenirJeton({ renouveler: true }));
    }
  };

  const creerInscription = async () => {
    let reponse;
    try {
      reponse = await envoyer(jetonReinscription);
    } catch (error) {
      // Jeton de réinscription expiré (30 min) : nouvelle recherche automatique, puis un seul nouvel essai
      if (jetonReinscription && onRenouvelerReinscription && typeErreurReinscription(error) === "session") {
        let nouveauJeton;
        try {
          nouveauJeton = await onRenouvelerReinscription();
        } catch (renouvellement) {
          if (renouvellement?.dejaInscrit) throw renouvellement;
          throw Object.assign(new Error(MESSAGE_SESSION_REINSCRIPTION), { sessionReinscription: true });
        }
        reponse = await envoyer(nouveauJeton);
      } else {
        throw error;
      }
    }
    const creee = reponse.data;
    completerInscription({ registrationId: creee.id, matricule: creee.matricule, paymentStatus: "en_attente" });
    // Photo : envoyée tout de suite (jeton de 30 min), sans bloquer le paiement ; un échec est signalé à la fin
    if (onPhotoApresCreation) {
      Promise.resolve()
        .then(() => onPhotoApresCreation(statutApresCreation(photo, creee), creee))
        .catch(() => {});
    }
    setMatricule(creee.matricule);
    setReprise(creee.reprise === true);
    setLimite(formaterLimite(creee.paiement_limite_at));
    return creee.jeton_paiement;
  };

  const messageCreation = (error) => {
    // Aucune journalisation : l'erreur axios contient la charge envoyée (identité, santé) et la réponse
    if (error?.sessionReinscription) return MESSAGE_SESSION_REINSCRIPTION;
    if (error?.dejaInscrit || typeErreurReinscription(error) === "deja_inscrit") {
      const detail = error?.response?.data?.detail || error?.message;
      return `${detail || "Vous êtes déjà inscrit(e) pour cette édition."} Pour toute question sur votre paiement, ` +
        "contactez l'administration.";
    }
    return getApiErrorMessage(error, "Erreur lors de l'enregistrement de l'inscription. Veuillez réessayer.");
  };

  // ===== FIN : possible seulement une fois le paiement confirmé par l'API =====

  const payer = () => paiement.payer(creerInscription, messageCreation);

  const terminer = () => {
    if (etape !== "paye" || termine.current) return;
    termine.current = true;
    const montantPaye = paiement.montantPaye;
    completerInscription({ paymentStatus: "verifie", paymentInfo: { amount: montantPaye, methode: "wave" } });
    onPaiementConfirme?.(montantPaye);
    onNext();
  };

  // Paiement confirmé par l'API : inscription validée et reçu affichés sans action du séminariste (2026-12-17)
  const terminerAJour = useRef(terminer);
  terminerAJour.current = terminer;
  useEffect(() => {
    if (etape === "paye") terminerAJour.current();
  }, [etape]);

  // ===== RENDU =====

  return (
    <div className="step-form">
      <div className="form-header">
        <h2>Paiement</h2>
        <p>Finalisez votre inscription en payant en ligne avec Wave</p>
      </div>

      <div className="form-content">
        <div className="payment-summary">
          <div className="summary-header">
            <h3>Récapitulatif</h3>
          </div>
          <div className="summary-body">
            <div className="summary-item">
              <span className="label">Participant</span>
              <span className="value">
                {data.personalInfo.prenom} {data.personalInfo.nom}
              </span>
            </div>
            <div className="summary-item">
              <span className="label">Dortoir</span>
              <span className="value">{data.dormitoryInfo.dortoir}</span>
            </div>
          </div>
          <div className="summary-total">
            <span className="label">Montant total</span>
            <span className="amount">{formaterMontant(montantAffiche)}</span>
          </div>
        </div>

        {/* Champ piège anti-robot (même logique que la recherche de réinscription), envoyé comme `site_web` */}
        <div className="rco-piege" aria-hidden="true">
          <label htmlFor="champ_controle_paiement">Laisser ce champ vide</label>
          <input ref={champPiege} id="champ_controle_paiement" name="champ_controle_paiement" type="text" tabIndex={-1}
            autoComplete="off" data-lpignore="true" data-1p-ignore="" data-bwignore="" defaultValue="" />
        </div>

        {(etape === "pret" || etape === "creation") && (
          <div className="payment-stage">
            <div className="payment-method-card">
              <img src={logoWave} alt="" width="48" height="48" />
              <div className="method-details">
                <h4>Paiement Wave</h4>
                <p>Paiement mobile money sécurisé, confirmé automatiquement</p>
              </div>
            </div>

            <div className="info-card">
              <div className="info-header">
                <strong>Comment procéder ?</strong>
              </div>
              <ol className="info-steps">
                <li>Cliquez sur « Payer avec Wave » : la page de paiement Wave s'ouvre dans un nouvel onglet.</li>
                <li>Validez le paiement dans Wave (application ou code QR).</li>
                <li>
                  Revenez sur cette page : dès que Wave a confirmé votre paiement, votre inscription est validée et votre
                  reçu s'affiche <strong>automatiquement</strong>.
                </li>
              </ol>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-payment"
              onClick={payer}
              disabled={etape === "creation"}
            >
              {etape === "creation" ? (
                <>
                  <span className="spinner" aria-hidden="true"></span>
                  Préparation du paiement…
                </>
              ) : (
                <>
                  Payer {montantAffiche ? formaterMontant(montantAffiche) : ""} avec Wave
                </>
              )}
            </button>
          </div>
        )}

        {etape === "attente" && (
          <div className="payment-stage wave-attente" aria-live="polite">
            <div className="wave-attente-entete">
              <span className="spinner spinner-sombre" aria-hidden="true"></span>
              <div>
                <h3>En attente de la confirmation de Wave</h3>
                <p>
                  Terminez le paiement dans l'onglet Wave. Dès que le paiement sera reçu, cette page affichera votre
                  inscription validée et votre reçu. Ne fermez pas cette page.
                </p>
              </div>
            </div>

            {matricule && (
              <p className="wave-matricule">
                {reprise ? (
                  <>
                    Nous avons retrouvé votre inscription en cours, enregistrée sous le matricule{" "}
                    <strong>{matricule}</strong> : elle a été mise à jour avec ces informations et sera confirmée à
                    réception du paiement.
                  </>
                ) : (
                  <>
                    Inscription enregistrée sous le matricule <strong>{matricule}</strong> : elle sera confirmée à
                    réception du paiement. Ne recommencez pas le formulaire.
                  </>
                )}
                {limite && (
                  <> Sans paiement avant le <strong>{limite}</strong>, elle expirera et votre place de dortoir sera
                  libérée.</>
                )}
              </p>
            )}

            {paiement.messageStatut && (
              <div className="alert alert-warning" role="status">
                <Icone nom="circle-alert" />
                <span>{paiement.messageStatut}</span>
              </div>
            )}

            {session?.wave_launch_url && (
              <a
                className={`btn ${paiement.ongletBloque ? "btn-primary" : "btn-secondary"} wave-lien`}
                href={session.wave_launch_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {paiement.ongletBloque
                  ? "Ouvrir la page de paiement Wave (ouverture automatique bloquée)"
                  : "Rouvrir la page de paiement Wave"}
              </a>
            )}

            <div className="wave-actions">
              <button type="button" className="btn btn-secondary" onClick={paiement.verifierMaintenant}
                disabled={paiement.verification}>
                {paiement.verification ? "Vérification…" : "J'ai payé : vérifier maintenant"}
              </button>
              <button type="button" className="btn-text" onClick={payer}>
                Relancer le paiement
              </button>
            </div>
          </div>
        )}

        {etape === "paye" && (
          <div className="payment-stage wave-attente" aria-live="polite">
            <div className="alert alert-success" role="status">
              <Icone nom="circle-check" />
              <span>
                Paiement confirmé par Wave ({formaterMontant(paiement.montantPaye)})
                {matricule ? ` — matricule ${matricule}` : ""}. Affichage de votre reçu…
              </span>
            </div>
          </div>
        )}

        {paiement.erreur && (
          <div className="alert alert-error" role="alert">
            <Icone nom="circle-alert" />
            <span>{paiement.erreur}</span>
          </div>
        )}
      </div>

      <div className="form-actions wave-form-actions">
        {etape === "pret" && !paiement.objetCree && (
          <button type="button" className="btn btn-secondary" onClick={onPrevious}>
            <Icone nom="arrow-left" />
            Précédent
          </button>
        )}
      </div>
    </div>
  );
};

export default StepPayment;
