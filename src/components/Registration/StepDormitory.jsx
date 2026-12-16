import React, { useCallback, useEffect, useState } from "react";
import "./StepDormitory.css";
import { chargerDortoirs } from "../../services/api";
import Icone from "../Commun/Icone";
import Telephones from "../Commun/Telephones";

// Dortoirs Pépinière (5–11 ans) identifiés par leur CODE, stable côté API (« PEPINIERE-G » / « PEPINIERE-F ») :
// les libellés (« Pépinière – Garçons/Filles ») ne doivent pas servir à la sélection (bug P-30).
export const codePepiniere = (sexe) => (sexe === "M" ? "PEPINIERE-G" : "PEPINIERE-F");
const StepDormitory = ({ data, sexe, onChange, onNext, onPrevious }) => {
  const [dortoirs, setDortoirs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [apiError, setApiError] = useState("");

  // Liste des dortoirs : au premier affichage, puis à la demande (« Réessayer » relance la requête seule, sans
  // recharger la page, pour ne rien perdre de la saisie)
  const charger = useCallback(async () => {
    if (!sexe) {
      setDortoirs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setApiError("");
    setError("");
    try {
      const { data: reponse } = await chargerDortoirs(sexe);
      const liste = [reponse, reponse?.dormitories, reponse?.data].find(Array.isArray);
      if (!liste) {
        setApiError("Réponse inattendue du serveur. Réessayez plus tard ou contactez l'organisation.");
        return;
      }
      setDortoirs(liste);
    } catch (err) {
      setApiError(
        err.response?.data?.message ||
          "Impossible de charger les dortoirs. Vérifiez votre connexion puis réessayez."
      );
      setDortoirs([]);
    } finally {
      setLoading(false);
    }
  }, [sexe]);

  useEffect(() => {
    charger();
  }, [charger]);

  // Pépinière (5–11 ans) : dortoir attribué automatiquement
  useEffect(() => {
    const age = Number(data.age);
    if (!age || age < 5 || age > 11) return;
    if (!Array.isArray(dortoirs) || dortoirs.length === 0) return;

    const targetCode = codePepiniere(sexe);

    const target = dortoirs.find(
      (d) => d.code === targetCode && (d.available || 0) > 0
    );

    if (target) {
      onChange({
        dortoir: target.name,
        dortoirId: target.code,
        dortoirCode: target.code,
        matricule: "",
      });
      setError("");
    } else {
      setError("Aucun dortoir Pépinière n'est disponible pour le moment.");
    }
  }, [data.age, sexe, dortoirs, onChange]);

  const handleDormitorySelect = (dortoir) => {
    const age = Number(data.age);
    if (age >= 5 && age <= 11) {
      // On bloque le choix manuel pour la pépinière
      return;
    }

    const available = dortoir.available || 0;

    if (available <= 0) {
      setError(
        `Le dortoir « ${dortoir.name} » est complet. Veuillez en choisir un autre.`
      );
      return;
    }

    if (data.dortoirId === dortoir.code) {
      onChange({
        dortoir: "",
        dortoirId: "",
        dortoirCode: "",
      });
      setError("");
      return;
    }

    onChange({
      dortoir: dortoir.name,
      dortoirId: dortoir.code,
      dortoirCode: dortoir.code,
      matricule: "",
    });
    setError("");

  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!data.dortoir) {
      setError("Veuillez sélectionner un dortoir.");
      return;
    }
    onNext();
  };

  const precedent = (
    <button type="button" className="btn btn-secondary" onClick={onPrevious}>
      <Icone nom="arrow-left" />
      Précédent
    </button>
  );

  if (loading) {
    return (
      <div className="step-form etape-message" role="status">
        <span className="spinner" aria-hidden="true"></span>
        <p>Chargement des dortoirs disponibles…</p>
      </div>
    );
  }

  if (apiError) {
    return (
      <div className="step-form">
        <div className="etape-message" role="alert">
          <h2>Erreur de connexion</h2>
          <p>{apiError}</p>
        </div>
        <div className="form-actions">
          {precedent}
          <button type="button" className="btn btn-primary" onClick={charger}>
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  const allFull = dortoirs.length > 0 && dortoirs.every((d) => (d.available || 0) === 0);

  if (allFull) {
    return (
      <div className="step-form">
        <div className="etape-message" role="status">
          <h2>Aucun dortoir disponible</h2>
          <p>Tous les dortoirs {sexe === "M" ? "des frères" : "des sœurs"} sont complets pour le moment.</p>
          <p>Réessayez plus tard, ou contactez-nous :</p>
          <Telephones />
          <a href="mailto:contact@annour.ci">contact@annour.ci</a>
        </div>
        <div className="form-actions">
          {precedent}
          <button type="button" className="btn btn-primary" onClick={charger}>
            Vérifier à nouveau
          </button>
        </div>
      </div>
    );
  }

  const age = Number(data.age);
  const isPepiniereAge = age >= 5 && age <= 11;

  return (
    <div className="step-form">
      <div className="form-header">
        <h2>Choix du dortoir</h2>
        <p>
          {isPepiniereAge
            ? "Pour les 5-11 ans, le dortoir Pépinière est attribué automatiquement."
            : "Choisissez votre dortoir parmi ceux qui ont encore des places"}
        </p>
      </div>
    
      {error && (
        <div className="alert alert-error" role="alert">
          <Icone nom="circle-alert" />
          <span>{error}</span>
        </div>
      )}
      <form onSubmit={handleSubmit}>
        <div className="dormitory-grid" role="radiogroup" aria-label="Dortoirs">
          {Array.isArray(dortoirs) && dortoirs.length > 0 ? (
            dortoirs.map((dortoir) => {
              const available = dortoir.available || 0;
              const capacity = dortoir.capacity || 30;
              const isAvailable = available > 0;
              const isSelected = data.dortoirId === dortoir.code;
              const occupancyPercent =
                ((capacity - available) / capacity) * 100;

              const isPepiniere = dortoir.code === codePepiniere(sexe);

              const clickable =
                !isPepiniereAge || (isPepiniereAge && isPepiniere);

              return (
                <div
                  key={dortoir.code}
                  className={`dormitory-card ${
                    !isAvailable ? "disabled" : ""
                  } ${isSelected ? "selected" : ""} ${
                    !clickable ? "non-clickable" : ""
                  }`}
                  onClick={() =>
                    isAvailable && clickable && handleDormitorySelect(dortoir)
                  }
                >
                  {/* Radio natif masqué visuellement : sélection au clavier (Tab, flèches, Espace) et nom
                      accessible ; le clic souris reste géré par la carte (P-25) */}
                  <input
                    type="radio"
                    name="dortoir"
                    className="visually-hidden"
                    value={dortoir.code}
                    checked={isSelected}
                    disabled={!isAvailable || !clickable}
                    aria-label={`${dortoir.name} : ${
                      isAvailable
                        ? `${available} places disponibles sur ${capacity}`
                        : "indisponible"
                    }`}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => !isSelected && handleDormitorySelect(dortoir)}
                  />
                  <div className="dormitory-card-header">
                    <h3 className="dormitory-name">{dortoir.name}</h3>
                    {isSelected && (
                      <span className="selected-badge"><Icone nom="circle-check" taille={18} /> Choisi</span>
                    )}
                  </div>

                  <div className="dormitory-capacity">
                    <div className="capacity-text">
                      <span className="available-count">{available}</span>
                      <span className="capacity-total">/{capacity}</span>
                      <span className="capacity-label">places disponibles</span>
                    </div>

                    <div className="capacity-bar">
                      <div
                        className={`capacity-fill ${
                          occupancyPercent > 80 ? "critical" : ""
                        }`}
                        style={{
                          width: `${Math.min(occupancyPercent, 100)}%`,
                        }}
                      ></div>
                    </div>
                  </div>

                  <div
                    className={`availability-status ${
                      isAvailable ? "disponible" : "indisponible"
                    }`}
                  >
                    {isAvailable ? "Disponible" : "Complet"}
                  </div>
                </div>
              );
            })
          ) : (
            <p>Aucun dortoir trouvé. Veuillez vérifier votre sélection.</p>
          )}
        </div>

        <div className="form-actions">
          {precedent}
          <button type="submit" className="btn btn-primary" disabled={!data.dortoir}>
            Continuer
            <Icone nom="arrow-right" />
          </button>
        </div>
      </form>
    </div>
  );
};

export default StepDormitory;
