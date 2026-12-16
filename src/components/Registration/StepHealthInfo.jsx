import React, { useState } from 'react';
import { CONSENTEMENT_SANTE_REQUIS, DESCRIPTION_SANTE_REQUISE, santeRenseignee } from '../../utils/inscription/sante';

import Icone from '../Commun/Icone';
import './StepHealthInfo.css';

// Longueur maximale acceptée par l'API pour chaque texte de santé (LongText : 2000 caractères) (P-22)
export const LONGUEUR_MAX_SANTE = 2000;

const StepHealthInfo = ({ data, onChange, onNext, onPrevious }) => {
  const [customAllergie, setCustomAllergie] = useState(data.allergie !== 'RAS');
  const [customAntecedent, setCustomAntecedent] = useState(data.antecedentMedical !== 'Néant');
  const [erreurConsentement, setErreurConsentement] = useState('');
  // Champs cochés « j'ai… » mais laissés vides : sans description, l'équipe santé ne verrait rien
  const [erreursDescription, setErreursDescription] = useState({});
  const consentementRequis = santeRenseignee(data);

  // Revue de sécurité des lots 3-4 : un retour à « RAS / Néant » décoche le consentement, qui ne réapparaît pas
  // déjà coché pour une autre information de santé
  const modifierSante = (champs) => {
    setErreursDescription((e) => ({ ...e, ...Object.fromEntries(Object.keys(champs).map((champ) => [champ, ''])) }));
    const retourSansObjet = data.consentementSante && !santeRenseignee({ ...data, ...champs });
    onChange(retourSansObjet ? { ...champs, consentementSante: false } : champs);
  };

  const handleAllergieChange = (value) => {
    if (value === 'custom') {
      setCustomAllergie(true);
      modifierSante({ allergie: '' });
    } else {
      setCustomAllergie(false);
      modifierSante({ allergie: value });
    }
  };

  const handleAntecedentChange = (value) => {
    if (value === 'custom') {
      setCustomAntecedent(true);
      modifierSante({ antecedentMedical: '' });
    } else {
      setCustomAntecedent(false);
      modifierSante({ antecedentMedical: value });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const manquantes = {};
    if (customAllergie && !String(data.allergie ?? '').trim()) manquantes.allergie = DESCRIPTION_SANTE_REQUISE.allergie;
    if (customAntecedent && !String(data.antecedentMedical ?? '').trim()) {
      manquantes.antecedentMedical = DESCRIPTION_SANTE_REQUISE.antecedentMedical;
    }
    setErreursDescription(manquantes);
    if (Object.keys(manquantes).length > 0) {
      const zone = document.getElementById(manquantes.allergie ? 'sante-allergies' : 'sante-antecedents');
      if (zone) zone.focus();
      return;
    }
    // TAF lot 4 : l'API refuse une donnée de santé déclarée sans consentement (422)
    if (consentementRequis && !data.consentementSante) {
      setErreurConsentement(CONSENTEMENT_SANTE_REQUIS);
      const caseConsentement = document.getElementById('consentement-sante');
      if (caseConsentement) caseConsentement.focus();
      return;
    }
    onNext();
  };

  return (
    <div className="step-form">
      <div className="form-header">
        <h2>Informations de santé</h2>
        <p>Ces informations nous permettent de mieux vous accompagner pendant le séminaire</p>
      </div>

      <div className="health-info-notice">
        <Icone nom="heart-pulse" taille={24} />
        <div className="notice-content">
          <strong>Informations confidentielles</strong>
          <p>
            Vos informations médicales sont réservées à la commission Santé et à l'administration du séminaire. Elles
            servent à la prise en charge du séminariste pendant le séminaire.
          </p>
        </div>
      </div>

      {/* noValidate : messages en français sous chaque champ plutôt que la bulle du navigateur */}
      <form onSubmit={handleSubmit} noValidate>
        {/* Allergies */}
        <div className="form-group">
          {/* Libellés reliés aux choix et à la zone de texte (P-28) */}
          <label id="sante-allergies-titre" className="form-libelle">
            Allergies <span className="required">*</span>
          </label>
          <div className="choix-groupe" role="radiogroup" aria-labelledby="sante-allergies-titre">
            <label className={`choix${!customAllergie && data.allergie === 'RAS' ? ' choix-actif' : ''}`}>
              <input
                type="radio"
                name="allergie"
                value="RAS"
                checked={!customAllergie && data.allergie === 'RAS'}
                onChange={(e) => handleAllergieChange(e.target.value)}
              />
              <span>RAS (Rien à signaler)</span>
            </label>
            <label className={`choix${customAllergie ? ' choix-actif' : ''}`}>
              <input
                type="radio"
                name="allergie"
                value="custom"
                checked={customAllergie}
                onChange={(e) => handleAllergieChange(e.target.value)}
              />
              <span>J'ai des allergies</span>
            </label>
          </div>

          {customAllergie && (
            <div className="custom-input-container">
              <textarea
                rows="3"
                id="sante-allergies"
                required
                aria-invalid={erreursDescription.allergie ? true : undefined}
                value={data.allergie ?? ''}
                onChange={(e) => modifierSante({ allergie: e.target.value })}
                maxLength={LONGUEUR_MAX_SANTE}
                aria-label="Décrivez vos allergies"
                aria-describedby={`${erreursDescription.allergie ? 'sante-allergies-erreur ' : ''}sante-allergies-aide`}
              />
              <p className="input-hint" id="sante-allergies-aide">
                Exemple : Arachides, pénicilline, poussière, etc.
              </p>
              {erreursDescription.allergie && (
                <p className="consentement-sante-message" id="sante-allergies-erreur" role="alert">
                  {erreursDescription.allergie}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Antécédents médicaux */}
        <div className="form-group">
          <label id="sante-antecedents-titre">
            Antécédents médicaux <span className="required">*</span>
          </label>
          <div className="choix-groupe" role="radiogroup" aria-labelledby="sante-antecedents-titre">
            <label className={`choix${!customAntecedent && data.antecedentMedical === 'Néant' ? ' choix-actif' : ''}`}>
              <input
                type="radio"
                name="antecedent"
                value="Néant"
                checked={!customAntecedent && data.antecedentMedical === 'Néant'}
                onChange={(e) => handleAntecedentChange(e.target.value)}
              />
              <span>Néant (Aucun antécédent)</span>
            </label>
            <label className={`choix${customAntecedent ? ' choix-actif' : ''}`}>
              <input
                type="radio"
                name="antecedent"
                value="custom"
                checked={customAntecedent}
                onChange={(e) => handleAntecedentChange(e.target.value)}
              />
              <span>J'ai des antécédents médicaux</span>
            </label>
          </div>

          {customAntecedent && (
            <div className="custom-input-container">
              <textarea
                rows="3"
                id="sante-antecedents"
                required
                aria-invalid={erreursDescription.antecedentMedical ? true : undefined}
                value={data.antecedentMedical ?? ''}
                onChange={(e) => modifierSante({ antecedentMedical: e.target.value })}
                maxLength={LONGUEUR_MAX_SANTE}
                aria-label="Décrivez vos antécédents médicaux"
                aria-describedby={`${erreursDescription.antecedentMedical ? 'sante-antecedents-erreur ' : ''}sante-antecedents-aide`}
              />
              <p className="input-hint" id="sante-antecedents-aide">
                Exemple : Asthme, diabète, hypertension, épilepsie, etc.
              </p>
              {erreursDescription.antecedentMedical && (
                <p className="consentement-sante-message" id="sante-antecedents-erreur" role="alert">
                  {erreursDescription.antecedentMedical}
                </p>
              )}
            </div>
          )}
        </div>

        {consentementRequis && (
          <div className={`form-group consentement-sante${erreurConsentement ? ' consentement-sante-erreur' : ''}`}>
            <label className="consentement-sante-label" htmlFor="consentement-sante">
              <input
                id="consentement-sante"
                type="checkbox"
                checked={Boolean(data.consentementSante)}
                onChange={(e) => {
                  onChange({ consentementSante: e.target.checked });
                  if (e.target.checked) setErreurConsentement('');
                }}
                aria-invalid={erreurConsentement ? true : undefined}
                aria-describedby={erreurConsentement ? 'consentement-sante-erreur' : 'consentement-sante-info'}
              />
              {/* Texte du consentement validé le 2026-11-28 (version 2026-11-sante-v1 enregistrée par l'API).
                  Le modifier impose une nouvelle version. */}
              <span>
                J'accepte que ces informations de santé soient enregistrées et utilisées pour la prise en charge
                du séminariste pendant le séminaire. Si le séminariste est mineur, je donne cet accord en tant que
                parent ou tuteur. <span className="required">*</span>
              </span>
            </label>
            <ul className="consentement-sante-info" id="consentement-sante-info">
              <li>Accès limité à la commission Santé et à l'administration du séminaire.</li>
              <li>Effacement au plus tard à la clôture de l'édition suivante du séminaire.</li>
              <li>
                Accès, rectification ou suppression : sur demande auprès de l'administration du séminaire
                (loi ivoirienne n°2013-450 relative à la protection des données à caractère personnel).
              </li>
            </ul>
            {erreurConsentement && (
              <p className="consentement-sante-message" id="consentement-sante-erreur" role="alert">
                {erreurConsentement}
              </p>
            )}
          </div>
        )}

        <div className="health-note">
          <p>
            <strong>Important :</strong> N'oubliez pas d'apporter vos médicaments personnels
            avec les ordonnances si nécessaire.
          </p>
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onPrevious}>
            <Icone nom="arrow-left" />
            Précédent
          </button>
          <button type="submit" className="btn btn-primary">
            Continuer
            <Icone nom="arrow-right" />
          </button>
        </div>
      </form>
    </div>
  );
};

export default StepHealthInfo;