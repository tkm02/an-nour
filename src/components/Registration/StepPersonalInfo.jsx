import React, { useState } from "react";
import "./StepPersonnalInfo.css";
import { COMMUNES_CI, cycleDuNiveau, NIVEAUX_ACADEMIQUES } from "../../utils/inscription/referentiels";
import { PHOTO_VIDE, validerPhoto } from "../../utils/inscription/photo";
import PhotoInscription from "./PhotoInscription";
import { validerTelephone } from "../../utils/commun/telephone";

// Ordre d'affichage des champs → élément à focaliser en cas d'erreur (P-28) ; plusieurs candidats : le premier présent
const FOCUS_ERREUR = [
  ["nom", "nom"],
  ["prenom", "prenom"],
  ["sexe", "sexe-M"],
  ["age", "age"],
  ["contactParent", "contactParent"],
  ["contactSeminariste", "contactSeminariste"],
  ["niveauAcademique", "niveauAcademique", "niveauAcademique-cycle"],
  ["communeHabitation", "commune"],
  ["communeAutre", "communeAutre"],
];

const StepPersonalInfo = ({
  data,
  onChange,
  onNext,
  aideNiveau,
  avertissementIdentite,
  // Photo d'identité facultative (en mémoire, gérée par RegistrationPage)
  photo = PHOTO_VIDE,
  onPhotoChange = () => {},
}) => {
  const [errors, setErrors] = useState({});
  // Résumé annoncé par les lecteurs d'écran après une tentative d'envoi (P-28)
  const [resumeErreurs, setResumeErreurs] = useState("");

  // Champ en erreur : aria-invalid et message relié par aria-describedby (P-28)
  const aria = (champ) =>
    errors[champ] ? { "aria-invalid": true, "aria-describedby": `${champ}-erreur` } : {};
  // Cycle déduit du niveau déjà renseigné (réinscription pré-remplie), sinon aucun
  const [selectedCycle, setSelectedCycle] = useState(() => cycleDuNiveau(data.niveauAcademique));

  // Listes partagées avec le pré-remplissage de la réinscription (src/utils/inscription/referentiels.js)
  const niveauxAcademiques = NIVEAUX_ACADEMIQUES;
  const communesCI = COMMUNES_CI;

  const handleChange = (field, value) => {
    onChange({ [field]: value });

    if (field === "communeHabitation" && value !== "Autre") {
      onChange({ communeHabitation: value, communeAutre: "" });
    }

    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  // ✅ Gestion du cycle (1ère sélection)
  const handleCycleChange = (cycle) => {
    setSelectedCycle(cycle);
    // Réinitialiser le niveau académique quand on change de cycle
    onChange({ niveauAcademique: "" });
    if (errors.niveauAcademique) {
      setErrors((prev) => ({ ...prev, niveauAcademique: "" }));
    }
  };

  // ✅ Gestion de la classe détaillée (2ème sélection)
  const handleNiveauChange = (niveau) => {
    handleChange("niveauAcademique", niveau);
  };

  const validate = () => {
    const newErrors = {};
    if (!data.nom.trim()) newErrors.nom = "Le nom est requis";
    if (!data.prenom.trim()) newErrors.prenom = "Le prénom est requis";
    // Format du téléphone : règle commune déjà appliquée par la réinscription et le recensement CO
    // (src/utils/commun/telephone.js, P-29)
    if (!data.contactParent?.trim()) {
      newErrors.contactParent = "Le contact parent est requis";
    } else if (validerTelephone(data.contactParent)) {
      newErrors.contactParent = validerTelephone(data.contactParent);
    }
    if (data.contactSeminariste?.trim() && validerTelephone(data.contactSeminariste)) {
      newErrors.contactSeminariste = validerTelephone(data.contactSeminariste);
    }
    if (!data.sexe) newErrors.sexe = "Le sexe est requis";
    if (!data.age || data.age < 5 || data.age > 100) {
      newErrors.age = "L'âge doit être entre 5 et 100 ans";
    }
    if (!data.niveauAcademique) {
      newErrors.niveauAcademique = "Le niveau académique est requis";
    }

    if (!data.communeHabitation.trim()) {
      newErrors.communeHabitation = "La commune d'habitation est requise";
    } else if (
      data.communeHabitation === "Autre" &&
      !data.communeAutre?.trim()
    ) {
      newErrors.communeAutre = "Veuillez préciser votre commune";
    }

    const erreurPhoto = validerPhoto(photo);
    if (erreurPhoto) newErrors.photo = erreurPhoto;

    setErrors(newErrors);
    return newErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const erreurs = validate();
    const nombre = Object.keys(erreurs).length;
    if (nombre === 0) {
      setResumeErreurs("");
      onNext();
      return;
    }
    setResumeErreurs(nombre === 1 ? "1 champ est à corriger." : `${nombre} champs sont à corriger.`);
    const cible = FOCUS_ERREUR.filter(([champ]) => erreurs[champ])
      .flatMap(([, ...ids]) => ids)
      .map((id) => document.getElementById(id))
      .find(Boolean);
    if (cible) cible.focus();
  };

  return (
    <form className="step-form" onSubmit={handleSubmit}>
      <div className="form-header">
        <h2>👤 Informations personnelles</h2>
        <p>Veuillez renseigner vos informations pour continuer</p>
      </div>
      <p className="visually-hidden" role="status">{resumeErreurs}</p>

      <div className="form-content">
        {/* Nom et Prénom */}
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="nom">
              Nom <span className="required">*</span>
            </label>
            <input
              id="nom"
              type="text"
              value={data.nom}
              onChange={(e) => handleChange("nom", e.target.value)}
              className={errors.nom ? "error" : ""}
              placeholder="Votre nom"
              {...aria("nom")}
            />
            {errors.nom && <span className="error-message" id="nom-erreur">{errors.nom}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="prenom">
              Prénom(s) <span className="required">*</span>
            </label>
            <input
              id="prenom"
              type="text"
              value={data.prenom}
              onChange={(e) => handleChange("prenom", e.target.value)}
              className={errors.prenom ? "error" : ""}
              placeholder="Votre prénom"
              {...aria("prenom")}
            />
            {errors.prenom && (
              <span className="error-message" id="prenom-erreur">{errors.prenom}</span>
            )}
          </div>
        </div>
        {/* Réinscription : nom ou prénom de l'inscription retrouvée modifié (zone annoncée par les lecteurs d'écran) */}
        <div role="status">
          {avertissementIdentite && <p className="input-hint identite-avertissement">⚠️ {avertissementIdentite}</p>}
        </div>

        {/* Sexe */}
        <div className="form-group">
          <label id="sexe-titre">
            Sexe <span className="required">*</span>
          </label>
          <div
            className="radio-group"
            role="radiogroup"
            aria-labelledby="sexe-titre"
            aria-invalid={errors.sexe ? true : undefined}
          >
            <label
              className={`radio-card ${data.sexe === "M" ? "active" : ""}`}
            >
              <input
                type="radio"
                id="sexe-M"
                name="sexe"
                value="M"
                aria-describedby={errors.sexe ? "sexe-erreur" : undefined}
                checked={data.sexe === "M"}
                onChange={(e) => handleChange("sexe", e.target.value)}
              />
              <span className="radio-label">
                <span className="radio-icon">👳‍♂️</span>
                <span>Masculin</span>
              </span>
            </label>
            <label
              className={`radio-card ${data.sexe === "F" ? "active" : ""}`}
            >
              <input
                type="radio"
                id="sexe-F"
                name="sexe"
                value="F"
                aria-describedby={errors.sexe ? "sexe-erreur" : undefined}
                checked={data.sexe === "F"}
                onChange={(e) => handleChange("sexe", e.target.value)}
              />
              <span className="radio-label">
                <span className="radio-icon">🧕</span>
                <span>Féminin</span>
              </span>
            </label>
          </div>
          {errors.sexe && <span className="error-message" id="sexe-erreur">{errors.sexe}</span>}
        </div>

        {/* Âge */}
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="age">
              Âge <span className="required">*</span>
            </label>
            <input
              id="age"
              type="number"
              value={data.age}
              onChange={(e) => handleChange("age", e.target.value)}
              className={errors.age ? "error" : ""}
              placeholder="Votre âge"
              min="5"
              max="100"
              {...aria("age")}
            />
            {errors.age && <span className="error-message" id="age-erreur">{errors.age}</span>}
          </div>
        </div>
        {/* Contact Parent */}
        <div className="form-group">
          <label htmlFor="contactParent">
            Contact Parent <span className="required">*</span>
          </label>
          <input
            id="contactParent"
            type="tel"
            value={data.contactParent}
            onChange={(e) => handleChange("contactParent", e.target.value)}
            className={errors.contactParent ? "error" : ""}
            placeholder="Ex: 0707123456"
            maxLength="10"
            {...aria("contactParent")}
          />
          {errors.contactParent && (
            <span className="error-message" id="contactParent-erreur">{errors.contactParent}</span>
          )}
        </div>

        {/* Contact Séminariste (optionnel) */}
        <div className="form-group">
          <label htmlFor="contactSeminariste">
            Contact Séminariste <span className="optional">(optionnel)</span>
          </label>
          <input
            id="contactSeminariste"
            type="tel"
            value={data.contactSeminariste}
            onChange={(e) => handleChange("contactSeminariste", e.target.value)}
            className={errors.contactSeminariste ? "error" : ""}
            placeholder="Ex: 0707123456"
            maxLength="10"
            {...aria("contactSeminariste")}
          />
          {errors.contactSeminariste && (
            <span className="error-message" id="contactSeminariste-erreur">{errors.contactSeminariste}</span>
          )}
        </div>

        {/* ✅ Niveau académique en 2 étapes */}
        <div className="form-group">
          <label id="niveau-titre">
            Niveau académique <span className="required">*</span>
          </label>
          {aideNiveau && <p className="input-hint niveau-aide">{aideNiveau}</p>}

          {/* Étape 1 : Sélection du cycle */}
          <div className="niveau-selection">
            <div className="cycle-buttons" role="group" aria-labelledby="niveau-titre">
              {Object.keys(niveauxAcademiques).map((cycle, index) => (
                <button
                  key={cycle}
                  id={index === 0 ? "niveauAcademique-cycle" : undefined}
                  type="button"
                  aria-pressed={selectedCycle === cycle}
                  aria-describedby={errors.niveauAcademique && !selectedCycle ? "niveauAcademique-erreur" : undefined}
                  className={`cycle-btn ${
                    selectedCycle === cycle ? "active" : ""
                  }`}
                  onClick={() => handleCycleChange(cycle)}
                >
                  {cycle}
                </button>
              ))}
            </div>

            {/* Étape 2 : Sélection de la classe détaillée */}
            {selectedCycle && (
              <div className="classe-selection animate-slide-down">
                <label className="classe-label" htmlFor="niveauAcademique">
                  Sélectionnez votre classe :
                </label>
                <select
                  id="niveauAcademique"
                  value={data.niveauAcademique}
                  onChange={(e) => handleNiveauChange(e.target.value)}
                  className={errors.niveauAcademique ? "error" : ""}
                  {...aria("niveauAcademique")}
                >
                  <option value="">-- Choisissez --</option>
                  {niveauxAcademiques[selectedCycle].map((classe) => (
                    <option key={classe} value={classe}>
                      {classe}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {errors.niveauAcademique && (
            <span className="error-message" id="niveauAcademique-erreur">{errors.niveauAcademique}</span>
          )}
        </div>

        {/* Commune d'habitation */}
        <div className="form-group">
          <label htmlFor="commune">
            Commune d'habitation <span className="required">*</span>
          </label>
          <select
            id="commune"
            value={data.communeHabitation}
            onChange={(e) => handleChange("communeHabitation", e.target.value)}
            className={errors.communeHabitation ? "error" : ""}
            {...aria("communeHabitation")}
          >
            <option value="">Sélectionnez votre commune</option>
            {communesCI.map((commune) => (
              <option key={commune} value={commune}>
                {commune}
              </option>
            ))}
          </select>
          {errors.communeHabitation && (
            <span className="error-message" id="communeHabitation-erreur">{errors.communeHabitation}</span>
          )}
        </div>

        {/* Champ conditionnel pour "Autre" */}
        {data.communeHabitation === "Autre" && (
          <div className="form-group animate-slide-down">
            <label htmlFor="communeAutre">
              Précisez votre commune <span className="required">*</span>
            </label>
            <input
              id="communeAutre"
              type="text"
              value={data.communeAutre || ""}
              onChange={(e) => handleChange("communeAutre", e.target.value)}
              className={errors.communeAutre ? "error" : ""}
              placeholder="Entrez le nom de votre commune"
              {...aria("communeAutre")}
            />
            {errors.communeAutre && (
              <span className="error-message" id="communeAutre-erreur">{errors.communeAutre}</span>
            )}
          </div>
        )}
      </div>

      <PhotoInscription
        photo={photo}
        sexe={data.sexe}
        erreur={errors.photo}
        onChange={(nouvelle) => {
          onPhotoChange(nouvelle);
          if (errors.photo && !validerPhoto(nouvelle)) setErrors(({ photo: _ignore, ...reste }) => reste);
        }}
      />

      <div className="form-actions">
        <button type="submit" className="btn btn-primary">
          Continuer
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>
      </div>
    </form>
  );
};

export default StepPersonalInfo;
