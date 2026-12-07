import React, { useCallback, useEffect, useRef, useState } from "react";
import Champ from "../components/RecensementCo/Champ";
import PhotoField from "../components/RecensementCo/PhotoField";
import { EDITION } from "../edition";
import { chargerConfigurationStands, envoyerDemandeStand, envoyerLogoStand } from "../services/stands";
import { ErreurApi, interpreterErreur, interpreterErreurPhoto } from "../utils/recensementCo/erreurs";
import { compresserLogo } from "../utils/stands/logo";
import { CHAMPS, construireCorps, validerDemande, VALEURS_INITIALES } from "../utils/stands/validation";
import "./RecensementCoPage.css";
import "./StandsPage.css";

// Fiche de réservation de stand (lot 6) : demande enregistrée « en attente », validée ou refusée par l'organisation.
// Contrat : dépôt Backend, docs/features/stands.md. Aucun tarif affiché : ils seront confirmés par l'organisation.

// [À VALIDER] Texte de consentement (version renvoyée par l'API : 2026-12-stands-v1), à valider par l'organisation
// comme celui du recensement CO ; le formulaire reste fermé (STANDS_OPEN=false) tant qu'il n'est pas validé.
export const TEXTE_CONSENTEMENT =
  "J'accepte que les informations de ce formulaire, et le logo s'il est envoyé, soient utilisées par l'organisation " +
  "du séminaire An-Nour pour étudier ma demande de stand, me contacter et préparer les badges des exposants. Elles " +
  "ne sont pas transmises à des tiers et ne servent qu'à l'édition en cours.";

const CONFIG_INITIALE = { etat: "chargement", donnees: null, message: "" };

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

const StandsPage = () => {
  const [config, setConfig] = useState(CONFIG_INITIALE);
  const [valeurs, setValeurs] = useState(VALEURS_INITIALES);
  const [erreurs, setErreurs] = useState({});
  const [logo, setLogo] = useState(null);
  const [preparationLogo, setPreparationLogo] = useState(false);
  const [envoi, setEnvoi] = useState({ enCours: false, message: "" });
  const [resultat, setResultat] = useState(null);
  const piege = useRef(null);
  const formulaire = useRef(null);
  const zoneResultat = useRef(null);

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

  const modifier = (champ) => (evenement) => {
    const { type, checked, value } = evenement.target;
    setValeurs((v) => ({ ...v, [champ]: type === "checkbox" ? checked : value }));
    if (erreurs[champ]) setErreurs((e) => ({ ...e, [champ]: "" }));
  };

  const envoyer = async (evenement) => {
    evenement.preventDefault();
    if (envoi.enCours || preparationLogo) return;
    const trouvees = validerDemande(valeurs, config.donnees || {});
    setErreurs(trouvees);
    if (Object.keys(trouvees).length) {
      setEnvoi({ enCours: false, message: "Certaines informations sont à corriger." });
      const premier = CHAMPS.find((c) => trouvees[c]);
      formulaire.current?.querySelector(`#stand-${premier}`)?.focus();
      return;
    }
    setEnvoi({ enCours: true, message: "" });
    try {
      const reponse = await envoyerDemandeStand(construireCorps(valeurs, config.donnees, piege.current?.value));
      let logoMessage = "";
      if (logo) {
        try {
          await envoyerLogoStand(reponse.jeton_logo, logo);
        } catch (erreur) {
          logoMessage = interpreterErreurPhoto(erreur).message.replace(/photo/g, "logo");
        }
      }
      setResultat({ ...reponse, logoEnvoye: Boolean(logo) && !logoMessage, logoMessage });
      setEnvoi({ enCours: false, message: "" });
    } catch (erreur) {
      const interpretation = interpreterErreur(erreur, { champsConnus: CHAMPS });
      setErreurs(interpretation.champs);
      if (interpretation.action === "ferme") setConfig((c) => ({ ...c, etat: "ferme" }));
      if (interpretation.action === "recommencer") {
        // Jeton du formulaire expiré : nouvelle configuration, les réponses sont conservées
        await charger();
        setEnvoi({ enCours: false, message: "Le formulaire a expiré : vos réponses sont conservées, renvoyez la demande." });
        return;
      }
      const message = erreur instanceof ErreurApi && erreur.status === 409 && erreur.data?.detail
        ? erreur.data.detail
        : interpretation.message;
      setEnvoi({ enCours: false, message });
    }
  };

  const nouvelleDemande = () => {
    setValeurs(VALEURS_INITIALES);
    setLogo(null);
    setResultat(null);
    setErreurs({});
    charger();
  };

  const donnees = config.donnees || {};
  const domaines = donnees.domaines || [];

  const renduResultat = () => (
    <div className="rco-alerte rco-alerte-succes" role="status" tabIndex={-1} ref={zoneResultat}>
      <p className="rco-alerte-titre">Votre demande de stand est enregistrée.</p>
      <p>
        Référence : <strong className="stand-reference">{resultat.reference}</strong>. Conservez-la : elle vous sera
        demandée par l'organisation.
      </p>
      <p>
        Votre demande sera étudiée par l'organisation, qui la validera ou non. Les tarifs vous seront confirmés.
        {resultat.email_envoye
          ? " Un email de confirmation vous a été envoyé ; la décision vous sera aussi communiquée par email."
          : " La décision vous sera communiquée par téléphone ou WhatsApp."}
      </p>
      {resultat.logoEnvoye && <p>Votre logo a bien été reçu.</p>}
      {resultat.logoMessage && <p className="stand-avertissement">Logo non reçu : {resultat.logoMessage}</p>}
      <div className="rco-actions">
        <button type="button" className="rco-bouton rco-bouton-secondaire" onClick={nouvelleDemande}>
          Faire une autre demande
        </button>
      </div>
    </div>
  );

  const renduFormulaire = () => (
    <form ref={formulaire} className="rco-formulaire" onSubmit={envoyer} noValidate aria-busy={envoi.enCours}>
      <p className="rco-intro">
        Les champs marqués d'un astérisque (<span aria-hidden="true">*</span>) sont obligatoires. Une seule demande
        par numéro de téléphone.
      </p>
      <div className="rco-piege" aria-hidden="true">
        <label htmlFor="champ_controle_stand">Laisser ce champ vide</label>
        <input ref={piege} id="champ_controle_stand" name="champ_controle_stand" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <fieldset className="rco-section">
        <legend>Exposant</legend>
        <Champ id="stand-nom_prenoms" libelle="Nom et prénoms" requis erreur={erreurs.nom_prenoms}>
          {(attributs) => <input {...attributs} type="text" autoComplete="name" maxLength={120}
            value={valeurs.nom_prenoms} onChange={modifier("nom_prenoms")} />}
        </Champ>
        <Champ id="stand-entreprise" libelle="Nom de l'entreprise / activité" requis erreur={erreurs.entreprise}
          aide="Imprimé sur votre badge d'exposant.">
          {(attributs) => <input {...attributs} type="text" autoComplete="organization" maxLength={80}
            value={valeurs.entreprise} onChange={modifier("entreprise")} />}
        </Champ>
        <Champ id="stand-domaine" libelle="Domaine d'activité" requis erreur={erreurs.domaine}>
          {(attributs) => (
            <select {...attributs} value={valeurs.domaine} onChange={modifier("domaine")}>
              <option value="">Choisir…</option>
              {domaines.map((d) => <option key={d} value={d}>{d}</option>)}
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

      <fieldset className="rco-section">
        <legend>Stand</legend>
        <div className="rco-grille">
          <Champ id="stand-nb_stands" libelle="Nombre de stands souhaités" requis erreur={erreurs.nb_stands}>
            {(attributs) => (
              <select {...attributs} value={valeurs.nb_stands} onChange={modifier("nb_stands")}>
                {Array.from({ length: donnees.nb_stands_max || 5 }, (_, i) => String(i + 1)).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            )}
          </Champ>
          <Champ id="stand-nb_accompagnants" libelle="Personnes vous accompagnant sur le camp" requis
            erreur={erreurs.nb_accompagnants} aide="Sans vous compter ; chacune recevra un badge d'exposant.">
            {(attributs) => (
              <select {...attributs} value={valeurs.nb_accompagnants} onChange={modifier("nb_accompagnants")}>
                {Array.from({ length: (donnees.nb_accompagnants_max ?? 10) + 1 }, (_, i) => String(i)).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            )}
          </Champ>
        </div>
        <Champ id="stand-description" libelle="Description des produits ou services proposés" requis
          erreur={erreurs.description} aide="10 à 500 caractères.">
          {(attributs) => <textarea {...attributs} rows={4} maxLength={500}
            value={valeurs.description} onChange={modifier("description")} />}
        </Champ>
        <div className={`rco-champ${erreurs.electricite ? " rco-champ-erreur" : ""}`}>
          <fieldset className="stand-radios" aria-describedby={erreurs.electricite ? "stand-electricite-erreur" : undefined}>
            <legend className="rco-libelle">Besoin en électricité <span className="rco-requis" aria-hidden="true">*</span></legend>
            <div className="rco-options" id="stand-electricite">
              {["oui", "non"].map((choix) => (
                <label key={choix} className="rco-option">
                  <input type="radio" name="electricite" value={choix} checked={valeurs.electricite === choix}
                    onChange={modifier("electricite")} />
                  {choix === "oui" ? "Oui" : "Non"}
                </label>
              ))}
            </div>
          </fieldset>
          {erreurs.electricite && <p className="rco-message-erreur" id="stand-electricite-erreur">{erreurs.electricite}</p>}
        </div>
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

      <div className={`rco-consentement${erreurs.consentement ? " rco-champ-erreur" : ""}`}>
        <label className="rco-option rco-option-consentement">
          <input id="stand-consentement" type="checkbox" checked={valeurs.consentement} onChange={modifier("consentement")}
            aria-invalid={erreurs.consentement ? true : undefined}
            aria-describedby={erreurs.consentement ? "stand-consentement-erreur" : undefined} />
          <span>{TEXTE_CONSENTEMENT}</span>
        </label>
        {erreurs.consentement && <p className="rco-message-erreur" id="stand-consentement-erreur">{erreurs.consentement}</p>}
      </div>

      {envoi.message && (
        <div className="rco-alerte rco-alerte-erreur" role="alert">
          <p className="rco-alerte-titre">{envoi.message}</p>
        </div>
      )}
      <div className="rco-actions">
        <button type="submit" className={`rco-bouton rco-bouton-principal${envoi.enCours ? " rco-bouton-occupe" : ""}`}
          disabled={envoi.enCours || preparationLogo}>
          {envoi.enCours ? "Envoi en cours…" : preparationLogo ? "Préparation du logo…" : "Envoyer ma demande"}
        </button>
      </div>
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
    return resultat ? renduResultat() : renduFormulaire();
  };

  return (
    <div className="rco-page" lang="fr">
      <header className="rco-entete">
        <div className="rco-conteneur">
          <p className="rco-surtitre">
            Séminaire {EDITION.nom}{donnees.edition?.libelle ? ` — ${donnees.edition.libelle}` : ""}
          </p>
          <h1>Fiche de réservation de stand</h1>
        </div>
      </header>
      <main className="rco-conteneur rco-principal">
        <div className="rco-carte">{renduContenu()}</div>
      </main>
    </div>
  );
};

export default StandsPage;
