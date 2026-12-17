import React, { useCallback, useEffect, useRef, useState } from "react";
import Champ from "../components/RecensementCo/Champ";
import CoStepper from "../components/RecensementCo/CoStepper";
import PhotoField from "../components/RecensementCo/PhotoField";
import { EDITION, useEdition } from "../edition";
import EntetePublic, { CONFIRMER_SORTIE } from "../components/Commun/EntetePublic";
import ConfirmationSortie from "../components/Commun/ConfirmationSortie";
import { useAvertissementSortie } from "../hooks/useAvertissementSortie";
import { messageRecuStandManquant } from "../utils/recuStand";
import { chargerConfigurationStands, envoyerDemandeStand, envoyerLogoStand } from "../services/stands";
import { formaterMontant, INTERVALLE_STATUT_MS } from "../services/paiementWave";
import { usePaiementWave } from "../hooks/usePaiementWave";
import PDFGenerator from "../components/PDFGenerator";
import { ErreurApi, interpreterErreur, interpreterErreurPhoto } from "../utils/recensementCo/erreurs";
import { compresserLogo } from "../utils/stands/logo";
import { fichierEnDataUrl } from "../utils/recuRessources";
import { formaterPrix } from "../utils/stands/offres";
import { REGLEMENT, TEXTE_ACCEPTATION_REGLEMENT, TEXTE_CONSENTEMENT } from "../utils/stands/textes";
import {
  avecSecondExposant, CHAMPS, CHAMPS_ENGAGEMENTS, CHAMPS_FICHE, construireCorps, offreChoisie, validerEngagements,
  validerFiche, VALEURS_INITIALES,
} from "../utils/stands/validation";
import "./RecensementCoPage.css";
import "./StandsPage.css";

// Fiche de réservation de stand (lot 6) en deux étapes : la fiche (offre, exposants, activité, logo), puis le
// règlement des exposants affiché en entier, à accepter avec le consentement avant l'envoi (décisions du 2026-12-07).
// Demande payée avec Wave à l'envoi (2026-12-14), enregistrée « en attente », puis validée ou refusée par
// l'organisation (refus : paiement remboursé). Dès que l'API confirme le paiement, la demande s'affiche comme envoyée
// avec son reçu de paiement téléchargeable (2026-12-17, remplace le bouton « Envoyer ma demande »).
// Contrat : dépôt Backend, docs/features/stands.md. Textes et versions : utils/stands/textes.js.

const ETAPES = ["Fiche de réservation", "Règlement et envoi"];
const CONFIG_INITIALE = { etat: "chargement", donnees: null, message: "" };
const SEXES = [{ valeur: "M", libelle: "Homme" }, { valeur: "F", libelle: "Femme" }];
const LIBELLES_SEXE = { M: "Homme", F: "Femme" };

// Champ du logo : celui de la photo du recensement CO, avec aperçu du logo entier tel qu'imprimé sur le badge
const TEXTES_LOGO = {
  aide: "JPEG, PNG ou WEBP. Il sera imprimé en entier sur fond blanc sur votre badge d'exposant, comme dans l'aperçu.",
  fichier: "Fichier du logo",
  choisir: "Choisir un logo",
  changer: "Changer de logo",
  retirer: "Retirer le logo",
  preparation: "Préparation du logo…",
  prete: (taille) => `Logo prêt (${taille}).`,
  erreur: "Impossible de préparer ce logo. Choisissez une autre image.",
  apercu: "Aperçu du logo choisi",
};

const LOGO_VIDE = (
  <div className="stand-logo-vide" role="img" aria-label="Aucun logo choisi">
    <span aria-hidden="true">Votre logo</span>
  </div>
);

const prixAffiche = (offre) => `${formaterPrix(offre.prix)} FCFA`;

/** Groupe de boutons radio : l'identifiant `id` est porté par la première option (cible du focus en cas d'erreur). */
const GroupeRadios = ({ id, legende, name, options, valeur, onChange, erreur, requis = true }) => (
  <div className={`rco-champ${erreur ? " rco-champ-erreur" : ""}`}>
    <fieldset className="stand-radios" aria-describedby={erreur ? `${id}-erreur` : undefined}>
      <legend className="rco-libelle">
        {legende} {requis && <span className="rco-requis" aria-hidden="true">*</span>}
      </legend>
      <div className="rco-options">
        {options.map((option, index) => (
          <label key={option.valeur} className="rco-option">
            <input type="radio" id={index === 0 ? id : undefined} name={name} value={option.valeur}
              checked={valeur === option.valeur} onChange={onChange} />
            {option.libelle}
          </label>
        ))}
      </div>
    </fieldset>
    {erreur && <p className="rco-message-erreur" id={`${id}-erreur`}>{erreur}</p>}
  </div>
);

const AIDE_PAIEMENT = "Le paiement se fait en ligne avec Wave à l'envoi de la demande, avant son étude par "
  + "l'organisation ; il vous est remboursé si votre demande n'est pas retenue.";

const StandsPage = ({ intervalleMs = INTERVALLE_STATUT_MS }) => {
  useEdition();
  const [config, setConfig] = useState(CONFIG_INITIALE);
  const [valeurs, setValeurs] = useState(VALEURS_INITIALES);
  const [erreurs, setErreurs] = useState({});
  const [etape, setEtape] = useState(1);
  const [logo, setLogo] = useState(null);
  const [preparationLogo, setPreparationLogo] = useState(false);
  const [envoi, setEnvoi] = useState({ enCours: false, message: "" });
  const [resultat, setResultat] = useState(null);
  // Paiement Wave à l'envoi (décision du 2026-12-14), confirmé par l'API seulement
  const paiement = usePaiementWave({ intervalleMs });
  const [demande, setDemande] = useState(null);
  const [erreurRecu, setErreurRecu] = useState("");
  const [recuTelecharge, setRecuTelecharge] = useState(false);
  const [demandeNouvelle, setDemandeNouvelle] = useState(false);
  // Demande payée mais reçu pas encore téléchargé : avertir avant de quitter la page ou de fermer l'onglet
  const recuEnAttente = Boolean(resultat) && !recuTelecharge;
  const { sortie } = useAvertissementSortie(recuEnAttente);
  const piege = useRef(null);
  const formulaire = useRef(null);
  const titre = useRef(null);
  const zoneResultat = useRef(null);
  const premierRendu = useRef(true);

  const charger = useCallback(async () => {
    setConfig((c) => ({ ...c, etat: "chargement", message: "" }));
    try {
      const donnees = await chargerConfigurationStands();
      setConfig({ etat: donnees.ouvert ? "pret" : "ferme", donnees, message: "" });
    } catch (erreur) {
      setConfig({ etat: "erreur", donnees: null, message: interpreterErreur(erreur).message });
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  useEffect(() => {
    if (resultat && zoneResultat.current) zoneResultat.current.focus();
  }, [resultat]);

  // Paiement confirmé par l'API : demande affichée comme envoyée, avec son reçu, sans autre action (2026-12-17)
  const { etat: etatPaiement, montantPaye } = paiement;
  useEffect(() => {
    if (etatPaiement === "paye" && demande && !resultat) setResultat({ ...demande, montantPaye });
  }, [etatPaiement, montantPaye, demande, resultat]);

  // Focus sur le titre à chaque changement d'étape (pas au premier affichage)
  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    if (titre.current) titre.current.focus();
  }, [etape]);

  const donnees = config.donnees || {};
  const offres = donnees.offres || [];
  const offre = offreChoisie(donnees, valeurs.offre);
  const secondExposant = avecSecondExposant(donnees, valeurs.offre);

  const modifier = (champ) => (evenement) => {
    const { type, checked, value } = evenement.target;
    setValeurs((v) => ({ ...v, [champ]: type === "checkbox" ? checked : value }));
    if (erreurs[champ]) setErreurs((e) => ({ ...e, [champ]: "" }));
  };

  const signaler = (trouvees, champs) => {
    setErreurs(trouvees);
    setEnvoi({ enCours: false, message: "Certaines informations sont à corriger." });
    const premier = champs.find((c) => trouvees[c]);
    formulaire.current?.querySelector(`#stand-${premier}`)?.focus();
  };

  const continuer = (evenement) => {
    evenement.preventDefault();
    if (preparationLogo) return;
    const trouvees = validerFiche(valeurs, donnees);
    if (Object.keys(trouvees).length) {
      signaler(trouvees, CHAMPS_FICHE);
      return;
    }
    setErreurs({});
    setEnvoi({ enCours: false, message: "" });
    setEtape(2);
  };

  const revenirALaFiche = () => {
    setEnvoi({ enCours: false, message: "" });
    setEtape(1);
  };

  // 1er clic sur « Payer » : enregistrement de la demande (une seule fois) et envoi du logo, puis paiement Wave
  const creerDemande = async () => {
    const corps = construireCorps(valeurs, donnees, piege.current?.value);
    const reponse = await envoyerDemandeStand(corps);
    let logoMessage = "";
    if (logo) {
      try {
        await envoyerLogoStand(reponse.jeton_logo, logo);
      } catch (erreur) {
        logoMessage = interpreterErreurPhoto(erreur).message.replace(/photo/g, "logo");
      }
    }
    const { jeton_paiement: jetonPaiement, jeton_logo: _jetonLogo, ...publique } = reponse;
    setDemande({
      ...publique, offre, logoEnvoye: Boolean(logo) && !logoMessage, logoMessage,
      // Repris sur le reçu de paiement (en mémoire seulement)
      entreprise: corps.entreprise, exposants: [corps.nom_prenoms, corps.exposant2_nom_prenoms].filter(Boolean),
    });
    return jetonPaiement;
  };

  const messageCreation = (erreur) => {
    const interpretation = interpreterErreur(erreur, { champsConnus: CHAMPS });
    if (interpretation.action === "ferme") setConfig((c) => ({ ...c, etat: "ferme" }));
    if (interpretation.action === "recommencer") {
      // Jeton du formulaire expiré : nouvelle configuration, les réponses sont conservées
      charger();
      return "Le formulaire a expiré : vos réponses sont conservées, relancez le paiement.";
    }
    setErreurs(interpretation.champs);
    // Erreur sur un champ de la fiche : retour à l'étape 1 pour la corriger
    if (CHAMPS_FICHE.some((c) => interpretation.champs[c])) setEtape(1);
    return erreur instanceof ErreurApi && erreur.status === 409 && erreur.data?.detail
      ? erreur.data.detail
      : interpretation.message;
  };

  const payer = () => {
    if (preparationLogo) return;
    const trouvees = validerEngagements(valeurs);
    if (Object.keys(trouvees).length) {
      signaler(trouvees, CHAMPS_ENGAGEMENTS);
      return;
    }
    setErreurs({});
    setEnvoi({ enCours: false, message: "" });
    paiement.payer(creerDemande, messageCreation);
  };

  const telechargerRecu = async () => {
    setErreurRecu("");
    try {
      // Logo imprimé seulement s'il a bien été transmis à l'organisation (lu localement, sans nouvel appel)
      const logoRecu = resultat.logoEnvoye ? await fichierEnDataUrl(logo) : null;
      await PDFGenerator.generateStandReceiptPDF({
        reference: resultat.reference, entreprise: resultat.entreprise, offre: resultat.offre?.libelle,
        montant: resultat.montantPaye, statut: resultat.statut, exposants: resultat.exposants,
      }, { logo: logoRecu });
      setRecuTelecharge(true);
    } catch {
      setErreurRecu("Le reçu n'a pas pu être généré. Notez votre référence et réessayez.");
    }
  };

  const nouvelleDemande = () => {
    paiement.reinitialiser();
    setDemande(null);
    setValeurs(VALEURS_INITIALES);
    setLogo(null);
    setResultat(null);
    setErreurRecu("");
    setRecuTelecharge(false);
    setDemandeNouvelle(false);
    setErreurs({});
    setEtape(1);
    charger();
  };

  const renduMessage = () => envoi.message && (
    <div className="rco-alerte rco-alerte-erreur" role="alert">
      <p className="rco-alerte-titre">{envoi.message}</p>
    </div>
  );

  const renduResultat = () => (
    <div className="rco-alerte rco-alerte-succes" role="status" tabIndex={-1} ref={zoneResultat}>
      <p className="rco-alerte-titre">Votre demande de stand est enregistrée et payée.</p>
      <p>
        Référence : <strong className="stand-reference">{resultat.reference}</strong>. Conservez-la : elle vous sera
        demandée par l'organisation.
      </p>
      {resultat.offre && (
        <p>
          Offre choisie : <strong>{resultat.offre.libelle} ({prixAffiche(resultat.offre)})</strong>.
        </p>
      )}
      {typeof resultat.montantPaye === "number" && (
        <p>Paiement Wave reçu : <strong>{formaterMontant(resultat.montantPaye)}</strong>.</p>
      )}
      <p>
        Votre demande sera étudiée par l'organisation, qui la validera ou non ; si elle n'est pas retenue, votre
        paiement vous sera remboursé.
        {resultat.email_envoye
          ? " Un email de confirmation vous est envoyé ; la décision vous sera aussi communiquée par email."
          : " La décision vous sera communiquée par téléphone ou WhatsApp."}
      </p>
      {resultat.logoEnvoye && <p>Votre logo a bien été reçu.</p>}
      {resultat.logoMessage && <p className="stand-avertissement">Logo non reçu : {resultat.logoMessage}</p>}
      {erreurRecu && <p className="stand-avertissement" role="alert">{erreurRecu}</p>}
      <div className="rco-actions">
        <button type="button" className="rco-bouton rco-bouton-principal" onClick={telechargerRecu}>
          Télécharger le reçu de paiement (PDF)
        </button>
        <button type="button" className="rco-bouton rco-bouton-secondaire"
          onClick={() => (recuEnAttente ? setDemandeNouvelle(true) : nouvelleDemande())}>
          Faire une autre demande
        </button>
      </div>
    </div>
  );

  const renduOffres = () => (
    <div className={`rco-champ${erreurs.offre ? " rco-champ-erreur" : ""}`}>
      <fieldset className="stand-radios" aria-describedby={erreurs.offre ? "stand-offre-erreur" : undefined}>
        <legend className="rco-libelle">
          Votre offre <span className="rco-requis" aria-hidden="true">*</span>
        </legend>
        <div className="stand-offres">
          {offres.map((o, index) => (
            <label key={o.code} className={`stand-offre${valeurs.offre === o.code ? " stand-offre-choisie" : ""}`}>
              <span className="stand-offre-entete">
                <input type="radio" id={index === 0 ? "stand-offre" : undefined} name="offre" value={o.code}
                  checked={valeurs.offre === o.code} onChange={modifier("offre")} />
                <span className="stand-offre-libelle">{o.libelle}</span>
                <span className="stand-offre-prix">{prixAffiche(o)}</span>
              </span>
              <ul className="stand-offre-inclus">
                {(o.inclus || []).map((element) => <li key={element}>{element}</li>)}
              </ul>
              {o.gerants_max && (
                <span className="stand-offre-gerants">Jusqu'à {o.gerants_max} gérants sur le stand</span>
              )}
            </label>
          ))}
        </div>
      </fieldset>
      {erreurs.offre && <p className="rco-message-erreur" id="stand-offre-erreur">{erreurs.offre}</p>}
      <p className="rco-aide">{AIDE_PAIEMENT}</p>
    </div>
  );

  const renduFiche = () => (
    <form ref={formulaire} className="rco-formulaire" onSubmit={continuer} noValidate>
      <p className="rco-intro">
        Les champs marqués d'un astérisque (<span aria-hidden="true">*</span>) sont obligatoires. Une seule demande
        par numéro de téléphone.
      </p>
      <div className="rco-piege" aria-hidden="true">
        <label htmlFor="champ_controle_stand">Laisser ce champ vide</label>
        <input ref={piege} id="champ_controle_stand" name="champ_controle_stand" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <fieldset className="rco-section">
        <legend>Offre</legend>
        {renduOffres()}
      </fieldset>

      <fieldset className="rco-section">
        <legend>Exposant</legend>
        <Champ id="stand-nom_prenoms" libelle="Nom et prénoms" requis erreur={erreurs.nom_prenoms}>
          {(attributs) => <input {...attributs} type="text" autoComplete="name" maxLength={120}
            value={valeurs.nom_prenoms} onChange={modifier("nom_prenoms")} />}
        </Champ>
        <GroupeRadios id="stand-sexe" legende="Sexe" name="sexe" options={SEXES} valeur={valeurs.sexe}
          onChange={modifier("sexe")} erreur={erreurs.sexe} />
        <Champ id="stand-entreprise" libelle="Nom de l'entreprise / activité" requis erreur={erreurs.entreprise}
          aide="Imprimé sur votre badge d'exposant.">
          {(attributs) => <input {...attributs} type="text" autoComplete="organization" maxLength={80}
            value={valeurs.entreprise} onChange={modifier("entreprise")} />}
        </Champ>
        <Champ id="stand-domaine" libelle="Domaine d'activité" requis erreur={erreurs.domaine}>
          {(attributs) => (
            <select {...attributs} value={valeurs.domaine} onChange={modifier("domaine")}>
              <option value="">Choisir…</option>
              {(donnees.domaines || []).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          )}
        </Champ>
        {valeurs.domaine === "Autre" && (
          <Champ id="stand-domaine_precision" libelle="Précisez le domaine" requis erreur={erreurs.domaine_precision}>
            {(attributs) => <input {...attributs} type="text" maxLength={80}
              value={valeurs.domaine_precision} onChange={modifier("domaine_precision")} />}
          </Champ>
        )}
        <Champ id="stand-telephone" libelle="Numéro de téléphone / WhatsApp" requis erreur={erreurs.telephone}
          aide="10 chiffres, par exemple 07 00 00 00 00.">
          {(attributs) => <input {...attributs} type="tel" inputMode="tel" autoComplete="tel" maxLength={25}
            value={valeurs.telephone} onChange={modifier("telephone")} />}
        </Champ>
        <Champ id="stand-email" libelle="Adresse e-mail" facultatif erreur={erreurs.email}
          aide="Pour recevoir la confirmation et la décision par email.">
          {(attributs) => <input {...attributs} type="email" autoComplete="email" maxLength={254}
            value={valeurs.email} onChange={modifier("email")} />}
        </Champ>
      </fieldset>

      {secondExposant && (
        <fieldset className="rco-section">
          <legend>Second exposant</legend>
          <p className="rco-aide">
            Inclus dans le grand stand : il reçoit son propre badge, la restauration, le logement et un diplôme.
          </p>
          <Champ id="stand-exposant2_nom_prenoms" libelle="Nom et prénoms du second exposant" requis
            erreur={erreurs.exposant2_nom_prenoms}>
            {(attributs) => <input {...attributs} type="text" autoComplete="off" maxLength={120}
              value={valeurs.exposant2_nom_prenoms} onChange={modifier("exposant2_nom_prenoms")} />}
          </Champ>
          <GroupeRadios id="stand-exposant2_sexe" legende="Sexe du second exposant" name="exposant2_sexe"
            options={SEXES} valeur={valeurs.exposant2_sexe} onChange={modifier("exposant2_sexe")}
            erreur={erreurs.exposant2_sexe} />
        </fieldset>
      )}

      <fieldset className="rco-section">
        <legend>Stand</legend>
        <Champ id="stand-description" libelle="Description des produits ou services proposés" requis
          erreur={erreurs.description} aide="10 à 500 caractères. Seuls les produits déclarés et validés pourront être vendus.">
          {(attributs) => <textarea {...attributs} rows={4} maxLength={500}
            value={valeurs.description} onChange={modifier("description")} />}
        </Champ>
        <GroupeRadios id="stand-electricite" legende="Besoin en électricité" name="electricite"
          options={[{ valeur: "oui", libelle: "Oui" }, { valeur: "non", libelle: "Non" }]}
          valeur={valeurs.electricite} onChange={modifier("electricite")} erreur={erreurs.electricite} />
      </fieldset>

      <fieldset className="rco-section">
        <legend>
          Logo de l'entreprise / activité <span className="rco-facultatif">(facultatif)</span>
        </legend>
        <PhotoField
          id="stand-logo"
          fichier={logo}
          onChoisir={setLogo}
          onRetirer={() => setLogo(null)}
          onPreparation={setPreparationLogo}
          preparer={compresserLogo}
          textes={TEXTES_LOGO}
          ajustement="contain"
          vide={LOGO_VIDE}
        />
      </fieldset>

      {renduMessage()}
      <div className="rco-actions">
        <button type="submit" className="rco-bouton rco-bouton-principal" disabled={preparationLogo}>
          {preparationLogo ? "Préparation du logo…" : "Continuer"}
        </button>
      </div>
    </form>
  );

  const renduReglement = () => (
    <section className="stand-reglement" aria-labelledby="stand-reglement-titre">
      <h3 id="stand-reglement-titre" className="stand-reglement-titre">{REGLEMENT.titre}</h3>
      <p>{REGLEMENT.introduction}</p>
      {REGLEMENT.articles.map((article) => (
        <div key={article.titre} className="stand-reglement-article">
          <h4>{article.titre}</h4>
          {article.introduction && <p>{article.introduction}</p>}
          <ul>
            {article.points.map((point) => <li key={point}>{point}</li>)}
          </ul>
          {article.conclusion && <p className="stand-reglement-conclusion">{article.conclusion}</p>}
        </div>
      ))}
    </section>
  );

  const renduPaiement = () => {
    const { etat, session } = paiement;
    const prix = offre ? prixAffiche(offre) : "";
    if (etat === "paye") {
      return (
        <div className="rco-alerte rco-alerte-succes" role="status">
          <p className="rco-alerte-titre">Paiement confirmé par Wave ✓</p>
          <p>
            {formaterMontant(paiement.montantPaye)} reçus pour la demande{" "}
            <strong className="stand-reference">{demande?.reference}</strong>. Affichage de votre reçu…
          </p>
        </div>
      );
    }
    return (
      <div className="stand-paiement" aria-live="polite">
        {etat === "attente" && (
          <div className="rco-alerte rco-alerte-info" role="status">
            <p className="rco-alerte-titre">En attente de la confirmation de Wave</p>
            <p>
              Terminez le paiement dans l'onglet Wave : dès que le paiement sera reçu, cette page affichera votre
              demande envoyée et votre reçu. Ne fermez pas cette page.
            </p>
            {demande?.reference && (
              <p>Demande enregistrée sous la référence <strong className="stand-reference">{demande.reference}</strong>.</p>
            )}
            {paiement.messageStatut && <p className="stand-avertissement">{paiement.messageStatut}</p>}
          </div>
        )}
        {paiement.erreur && (
          <div className="rco-alerte rco-alerte-erreur" role="alert">
            <p className="rco-alerte-titre">{paiement.erreur}</p>
          </div>
        )}
        <div className="rco-actions">
          <button type="button" className={`rco-bouton ${etat === "attente" ? "rco-bouton-secondaire" : "rco-bouton-principal"}`}
            onClick={payer} disabled={etat === "creation" || preparationLogo}>
            {etat === "creation" ? "Préparation du paiement…"
              : etat === "attente" ? "Relancer le paiement" : prix ? `Payer ${prix} avec Wave` : "Payer avec Wave"}
          </button>
          {etat === "attente" && session?.wave_launch_url && (
            <a className="rco-bouton rco-bouton-secondaire" href={session.wave_launch_url} target="_blank"
              rel="noopener noreferrer">
              {paiement.ongletBloque
                ? "Ouvrir la page de paiement Wave (ouverture automatique bloquée)"
                : "Rouvrir la page de paiement Wave"}
            </a>
          )}
          {etat === "attente" && (
            <button type="button" className="rco-bouton rco-bouton-secondaire" onClick={paiement.verifierMaintenant}
              disabled={paiement.verification}>
              {paiement.verification ? "Vérification…" : "J'ai payé : vérifier maintenant"}
            </button>
          )}
        </div>
      </div>
    );
  };

  const renduEngagements = () => (
    <form ref={formulaire} className="rco-formulaire" onSubmit={(evenement) => evenement.preventDefault()} noValidate
      aria-busy={paiement.etat === "creation"}>
      <div className="stand-rappel">
        <p className="rco-sous-titre">Votre demande</p>
        <dl>
          <div className="rco-recap-ligne">
            <dt>Offre</dt>
            <dd>{offre ? `${offre.libelle} — ${prixAffiche(offre)}` : "—"}</dd>
          </div>
          <div className="rco-recap-ligne">
            <dt>Entreprise / activité</dt>
            <dd>{valeurs.entreprise.trim()}</dd>
          </div>
          <div className="rco-recap-ligne">
            <dt>{secondExposant ? "Exposants" : "Exposant"}</dt>
            <dd>
              {`${valeurs.nom_prenoms.trim()} (${LIBELLES_SEXE[valeurs.sexe] || "—"})`}
              {secondExposant &&
                `\n${valeurs.exposant2_nom_prenoms.trim()} (${LIBELLES_SEXE[valeurs.exposant2_sexe] || "—"})`}
            </dd>
          </div>
        </dl>
        {!paiement.objetCree && (
          <button type="button" className="rco-bouton rco-bouton-discret" onClick={revenirALaFiche}>
            Modifier la fiche
          </button>
        )}
      </div>

      {renduReglement()}

      <div className={`rco-consentement${erreurs.reglement_accepte ? " rco-champ-erreur" : ""}`}>
        <label className="rco-option rco-option-consentement">
          <input id="stand-reglement_accepte" type="checkbox" checked={valeurs.reglement_accepte}
            onChange={modifier("reglement_accepte")} disabled={paiement.objetCree} aria-invalid={erreurs.reglement_accepte ? true : undefined}
            aria-describedby={erreurs.reglement_accepte ? "stand-reglement_accepte-erreur" : undefined} />
          <span>{TEXTE_ACCEPTATION_REGLEMENT}</span>
        </label>
        {erreurs.reglement_accepte && (
          <p className="rco-message-erreur" id="stand-reglement_accepte-erreur">{erreurs.reglement_accepte}</p>
        )}
      </div>

      <div className={`rco-consentement${erreurs.consentement ? " rco-champ-erreur" : ""}`}>
        <label className="rco-option rco-option-consentement">
          <input id="stand-consentement" type="checkbox" checked={valeurs.consentement} onChange={modifier("consentement")}
            disabled={paiement.objetCree}
            aria-invalid={erreurs.consentement ? true : undefined}
            aria-describedby={erreurs.consentement ? "stand-consentement-erreur" : undefined} />
          <span>{TEXTE_CONSENTEMENT}</span>
        </label>
        {erreurs.consentement && <p className="rco-message-erreur" id="stand-consentement-erreur">{erreurs.consentement}</p>}
      </div>

      <p className="rco-aide">{AIDE_PAIEMENT}</p>
      {renduMessage()}
      {renduPaiement()}
      {!paiement.objetCree && (
        <div className="rco-actions">
          <button type="button" className="rco-bouton rco-bouton-secondaire" onClick={revenirALaFiche}
            disabled={paiement.etat === "creation"}>
            Retour à la fiche
          </button>
        </div>
      )}
    </form>
  );

  const renduContenu = () => {
    if (config.etat === "chargement" && !config.donnees) {
      return <p role="status">Chargement du formulaire… (le serveur peut mettre jusqu'à une minute à démarrer)</p>;
    }
    if (config.etat === "erreur") {
      return (
        <div className="rco-alerte rco-alerte-erreur" role="alert">
          <p className="rco-alerte-titre">{config.message}</p>
          <div className="rco-actions">
            <button type="button" className="rco-bouton rco-bouton-secondaire" onClick={charger}>Réessayer</button>
          </div>
        </div>
      );
    }
    if (config.etat === "ferme") {
      return (
        <div className="rco-alerte rco-alerte-info" role="status">
          <p className="rco-alerte-titre">Les réservations de stand ne sont pas ouvertes pour le moment.</p>
          <p>Revenez plus tard ou contactez l'organisation du séminaire.</p>
        </div>
      );
    }
    if (resultat) return renduResultat();
    return (
      <>
        <CoStepper etapes={ETAPES} etapeCourante={etape} />
        <h2 className="rco-titre-etape" ref={titre} tabIndex={-1}>{ETAPES[etape - 1]}</h2>
        {etape === 1 ? renduFiche() : renduEngagements()}
      </>
    );
  };

  return (
    <div className="rco-page" lang="fr">
      <EntetePublic
        titre="Fiche de réservation de stand"
        confirmer={valeurs !== VALEURS_INITIALES && !resultat ? CONFIRMER_SORTIE : null}
        surtitre={`Séminaire ${EDITION.nom}${donnees.edition?.libelle ? ` — ${donnees.edition.libelle}` : ""}`}
      />
      <main className="rco-conteneur rco-principal">
        <div className="rco-carte">{renduContenu()}</div>
      </main>
      {recuEnAttente && (sortie.state === "blocked" || demandeNouvelle) && (
        <ConfirmationSortie
          titre="Quitter sans votre reçu ?"
          message={messageRecuStandManquant(resultat.reference)}
          onRester={() => (demandeNouvelle ? setDemandeNouvelle(false) : sortie.reset())}
          onQuitter={() => (demandeNouvelle ? nouvelleDemande() : sortie.proceed())}
        />
      )}
    </div>
  );
};

export default StandsPage;
