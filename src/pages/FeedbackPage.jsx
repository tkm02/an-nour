// Avis sur le séminaire. Champs et styles partagés avec les autres formulaires publics (.rco-*) ; notes et échelle :
// FeedbackPage.css.
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import EntetePublic from "../components/Commun/EntetePublic";
import Champ from "../components/RecensementCo/Champ";
import { createFeedback } from "../services/api";
import "./RecensementCoPage.css";
import "./FeedbackPage.css";

const LONGUEUR_MAX_TEXTE = 2000; // limite de l'API

const VIDE = {
  gender: "",
  globalRating: 0,
  organizationRating: 5,
  cateringRating: 0,
  accommodationRating: 0,
  trainingRating: 0,
  contentQuality: 0,
  durationAppropriate: "",
  recommend: "",
  likedAspects: "",
  improvementAspects: "",
  contactName: "",
};

const NOTE_REQUISE = "Choisissez une note de 1 à 5.";
const CHOIX_REQUIS = "Choisissez une réponse.";
const TEXTE_REQUIS = "Écrivez une réponse, même courte.";

// Ordre d'affichage : le premier champ en erreur reçoit le focus
const REGLES = [
  ["gender", CHOIX_REQUIS],
  ["globalRating", NOTE_REQUISE],
  ["cateringRating", NOTE_REQUISE],
  ["accommodationRating", NOTE_REQUISE],
  ["trainingRating", NOTE_REQUISE],
  ["contentQuality", NOTE_REQUISE],
  ["durationAppropriate", CHOIX_REQUIS],
  ["recommend", CHOIX_REQUIS],
  ["likedAspects", TEXTE_REQUIS],
  ["improvementAspects", TEXTE_REQUIS],
];

export const validerAvis = (valeurs) =>
  Object.fromEntries(
    REGLES.filter(([champ]) => !String(valeurs[champ] || "").trim()).map(([champ, message]) => [champ, message])
  );

// Groupe de choix : titre relié, message d'erreur annoncé avec le groupe
const Groupe = ({ champ, titre, erreur, className, children }) => (
  <div className={`rco-champ${erreur ? " rco-champ-erreur" : ""}`}>
    <p className="rco-libelle" id={`avis-${champ}-titre`}>{titre}</p>
    <div
      className={className}
      role="radiogroup"
      aria-labelledby={`avis-${champ}-titre`}
      aria-describedby={erreur ? `avis-${champ}-erreur` : undefined}
      aria-invalid={erreur ? true : undefined}
    >
      {children}
    </div>
    {erreur && <p className="rco-message-erreur" id={`avis-${champ}-erreur`}>{erreur}</p>}
  </div>
);

// Notes accessibles au clavier (P-25) : chaque valeur est un radio natif masqué visuellement dans son étoile
const NoteEtoiles = ({ champ, titre, valeur, erreur, onChoisir }) => (
  <Groupe champ={champ} titre={titre} erreur={erreur} className="avis-etoiles">
    {[1, 2, 3, 4, 5].map((note) => (
      <label key={note} className={`avis-etoile${note <= valeur ? " active" : ""}`}>
        <input
          type="radio"
          className="visually-hidden"
          id={note === 1 ? `avis-${champ}` : undefined}
          name={champ}
          value={note}
          checked={valeur === note}
          onChange={() => onChoisir(champ, note)}
          aria-label={`${note} sur 5`}
        />
        <span aria-hidden="true">★</span>
      </label>
    ))}
  </Groupe>
);

const Choix = ({ champ, titre, options, valeur, erreur, onChoisir }) => (
  <Groupe champ={champ} titre={titre} erreur={erreur} className="rco-options">
    {options.map(([code, libelle], index) => (
      <label key={code} className="rco-option">
        <input
          type="radio"
          id={index === 0 ? `avis-${champ}` : undefined}
          name={champ}
          value={code}
          checked={valeur === code}
          onChange={() => onChoisir(champ, code)}
        />
        {libelle}
      </label>
    ))}
  </Groupe>
);

const OUI_NON = [["true", "Oui"], ["false", "Non"]];

const FeedbackPage = () => {
  const [valeurs, setValeurs] = useState(VIDE);
  const [erreurs, setErreurs] = useState({});
  const [envoi, setEnvoi] = useState(false);
  const [echec, setEchec] = useState("");
  const [envoye, setEnvoye] = useState(false);
  const zoneMessage = useRef(null);

  useEffect(() => {
    if (echec || envoye) zoneMessage.current?.focus();
  }, [echec, envoye]);

  const choisir = (champ, valeur) => {
    setValeurs((v) => ({ ...v, [champ]: valeur }));
    setErreurs(({ [champ]: _corrigee, ...reste }) => reste);
  };
  const saisir = (champ) => (e) => choisir(champ, e.target.value);

  const envoyer = async (e) => {
    e.preventDefault();
    if (envoi) return;
    const trouvees = validerAvis(valeurs);
    setErreurs(trouvees);
    const premiere = REGLES.find(([champ]) => trouvees[champ]);
    if (premiere) {
      document.getElementById(`avis-${premiere[0]}`)?.focus();
      return;
    }
    setEnvoi(true);
    setEchec("");
    try {
      await createFeedback({
        sexe: valeurs.gender,
        nom: valeurs.contactName.trim(),
        note_globale: valeurs.globalRating,
        qualite_nourriture: valeurs.cateringRating,
        confort_dortoirs: valeurs.accommodationRating,
        qualite_formations: valeurs.trainingRating,
        qualite_contenu: valeurs.contentQuality,
        note_organisation: Number(valeurs.organizationRating),
        duree_appropriee: valeurs.durationAppropriate === "true",
        recommande: valeurs.recommend === "true",
        points_apprecies: valeurs.likedAspects.trim(),
        suggestions: valeurs.improvementAspects.trim(),
      });
      setEnvoye(true);
    } catch {
      setEchec("Votre avis n'a pas pu être envoyé. Vérifiez votre connexion puis réessayez : vos réponses sont conservées.");
    } finally {
      setEnvoi(false);
    }
  };

  const nombreErreurs = Object.keys(erreurs).length;
  const note = (champ, titre) => (
    <NoteEtoiles champ={champ} titre={titre} valeur={valeurs[champ]} erreur={erreurs[champ]} onChoisir={choisir} />
  );

  return (
    <div className="rco-page">
      <EntetePublic titre="Votre avis compte" />
      <main className="rco-conteneur rco-principal">
        <div className="rco-carte">
          {envoye ? (
            <>
              <div ref={zoneMessage} tabIndex={-1} className="rco-alerte rco-alerte-succes" role="status">
                <p className="rco-alerte-titre">Merci pour votre avis !</p>
                <p>Il nous aidera à améliorer les prochains séminaires.</p>
              </div>
              <div className="rco-actions">
                <Link className="rco-bouton rco-bouton-principal" to="/">Retour à l'accueil</Link>
              </div>
            </>
          ) : (
            <form className="rco-formulaire" onSubmit={envoyer} noValidate>
              <p>Aidez-nous à améliorer les prochains séminaires. Seul votre nom est facultatif.</p>
              <p className="visually-hidden" role="status">
                {nombreErreurs > 0 && `${nombreErreurs} réponse${nombreErreurs > 1 ? "s" : ""} à compléter.`}
              </p>

              <Choix champ="gender" titre="Sexe" options={[["M", "Homme"], ["F", "Femme"]]} valeur={valeurs.gender}
                erreur={erreurs.gender} onChoisir={choisir} />
              {note("globalRating", "Note globale du séminaire")}

              <div className="rco-champ">
                <label className="rco-libelle" htmlFor="avis-organisation">
                  Comment jugez-vous l'organisation ? (0-10)
                </label>
                <div className="avis-curseur">
                  <input id="avis-organisation" type="range" min="0" max="10" value={valeurs.organizationRating}
                    onChange={saisir("organizationRating")} />
                  <output htmlFor="avis-organisation">{valeurs.organizationRating}/10</output>
                </div>
              </div>

              {note("cateringRating", "Qualité de la nourriture")}
              {note("accommodationRating", "Confort des dortoirs")}
              {note("trainingRating", "Qualité des formations")}
              {note("contentQuality", "Qualité du contenu")}

              <Choix champ="durationAppropriate" titre="La durée du séminaire était-elle appropriée ?" options={OUI_NON}
                valeur={valeurs.durationAppropriate} erreur={erreurs.durationAppropriate} onChoisir={choisir} />
              <Choix champ="recommend" titre="Recommanderiez-vous ce séminaire ?" options={OUI_NON}
                valeur={valeurs.recommend} erreur={erreurs.recommend} onChoisir={choisir} />

              <Champ id="avis-likedAspects" libelle="Qu'avez-vous le plus apprécié ?" erreur={erreurs.likedAspects}>
                {(attributs) => (
                  <textarea {...attributs} rows={4} maxLength={LONGUEUR_MAX_TEXTE} value={valeurs.likedAspects}
                    onChange={saisir("likedAspects")} />
                )}
              </Champ>
              <Champ id="avis-improvementAspects" libelle="Que pouvons-nous améliorer ?"
                erreur={erreurs.improvementAspects}>
                {(attributs) => (
                  <textarea {...attributs} rows={4} maxLength={LONGUEUR_MAX_TEXTE} value={valeurs.improvementAspects}
                    onChange={saisir("improvementAspects")} />
                )}
              </Champ>
              <Champ id="avis-nom" libelle="Votre nom" facultatif>
                {(attributs) => (
                  <input {...attributs} type="text" autoComplete="name" maxLength={80} value={valeurs.contactName}
                    onChange={saisir("contactName")} />
                )}
              </Champ>

              {echec && (
                <div ref={zoneMessage} tabIndex={-1} className="rco-alerte rco-alerte-erreur" role="alert">
                  <p>{echec}</p>
                </div>
              )}
              <div className="rco-actions">
                <button type="submit" className="rco-bouton rco-bouton-principal" disabled={envoi}>
                  {envoi ? "Envoi en cours…" : "Envoyer mon avis"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};

export default FeedbackPage;
