import React, { useState, useEffect } from "react";
import axios from "axios";
import "./StepDormitory.css";
import { API_URL } from "../../config";

// Dortoirs Pépinière (5–11 ans) identifiés par leur CODE, stable côté API (« PEPINIERE-G » / « PEPINIERE-F ») :
// les libellés (« Pépinière – Garçons/Filles ») ne doivent pas servir à la sélection (bug P-30).
export const codePepiniere = (sexe) => (sexe === "M" ? "PEPINIERE-G" : "PEPINIERE-F");
const StepDormitory = ({ data, sexe, onChange, onNext, onPrevious }) => {
  const [dortoirs, setDortoirs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [apiError, setApiError] = useState("");

  // Fetch dormitories from API
  useEffect(() => {
    const fetchDormitories = async () => {
      try {
        setLoading(true);
        setApiError("");
        setError(""); // Clear previous errors

        const response = await axios.get(
          `${API_URL}/api/v1/registrations/dortoirs`,
          {
            params: { sexe: sexe },
          }
        );


        let dortoirsData = [];
        if (Array.isArray(response.data)) {
          dortoirsData = response.data;
        } else if (
          response.data.dormitories &&
          Array.isArray(response.data.dormitories)
        ) {
          dortoirsData = response.data.dormitories;
        } else if (response.data.data && Array.isArray(response.data.data)) {
          dortoirsData = response.data.data;
        } else {
          setApiError(
            "Réponse inattendue du serveur. Réessayez plus tard ou contactez l'organisation."
          );
          setLoading(false);
          return;
        }

        setDortoirs(dortoirsData);
        setLoading(false);
      } catch (err) {
        setApiError(
          err.response?.data?.message ||
            "Impossible de charger les dortoirs. Vérifiez votre connexion puis réessayez."
        );
        setLoading(false);
        setDortoirs([]);
      }
    };

    if (sexe) {
      fetchDormitories();
    } else {
      setDortoirs([]);
      setLoading(false);
    }
  }, [sexe]);

  // ✅ Auto-select "Pépinière" dormitory for age 5–11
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

  if (loading) {
    return (
      <div className="step-form">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Chargement des dortoirs disponibles…</p>
        </div>
      </div>
    );
  }

  if (apiError) {
    return (
      <div className="step-form">
        <div className="error-container">
          <div className="error-icon">⚠️</div>
          <h3>Erreur de connexion</h3>
          <p>{apiError}</p>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              style={{ margin: "0 5px" }}
              onClick={onPrevious}
            >
              ← Précédent
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }

  const allFull =
    Array.isArray(dortoirs) &&
    dortoirs.length > 0 &&
    dortoirs.every((d) => (d.available || 0) === 0);

  if (allFull) {
    return (
      <div className="step-form">
        <div className="no-availability-container">
          <div className="icon-large">🏠</div>
          <h3>Aucun Dortoir Disponible</h3>
          <p>
            Tous les dortoirs {sexe === "M" ? "masculins" : "féminins"} sont
            actuellement complets.
          </p>

          <div className="info-card">
            <p>
              <strong>Que faire ?</strong> – Contactez-nous au{" "}
              <a href="tel:+2250787944973">+2250787944973</a> – Envoyez un email
              à <a href="mailto:contact@annour.ci">contact@annour.ci</a> –
              Réessayez plus tard
            </p>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              style={{ margin: "0 5px" }}
              onClick={onPrevious}
            >
              ← Précédent
            </button>
          </div>
        </div>
      </div>
    );
  }

  const age = Number(data.age);
  const isPepiniereAge = age >= 5 && age <= 11;

  return (
    <div className="step-form">
      <div className="step-header">
        <h2>🏠 Sélection du Dortoir</h2>
        <p>
          {isPepiniereAge
            ? "Pour les 5-11 ans, le dortoir Pépinière est attribué automatiquement."
            : "Sélectionnez votre dortoir parmi les options disponibles"}
        </p>
      </div>
    
      {error && (
        <div className="alert alert-error">
          <span>⚠️</span>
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
                      <span className="selected-badge">✓</span>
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
                    {isAvailable ? "✓ Disponible" : "✗ Indisponible"}
                  </div>
                </div>
              );
            })
          ) : (
            <p>Aucun dortoir trouvé. Veuillez vérifier votre sélection.</p>
          )}
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn btn-secondary"
            style={{ margin: "0 5px" }}
            onClick={onPrevious}
          >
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
                d="M15 19l-7-7 7-7"
              />
            </svg>
            Précédent
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ margin: "0 5px" }}
            disabled={!data.dortoir}
          >
            Suivant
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
    </div>
  );
};

export default StepDormitory;
