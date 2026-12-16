// Confirmation avant de quitter une saisie non enregistrée. <dialog> natif : focus contenu dans la fenêtre, Échap
// équivaut à « Rester sur la page ».
import React, { useEffect, useRef } from "react";
import "./ConfirmationSortie.css";

const ConfirmationSortie = ({ titre, message, onRester, onQuitter }) => {
  const fenetre = useRef(null);

  useEffect(() => {
    const element = fenetre.current;
    if (element && !element.open) element.showModal?.();
  }, []);

  return (
    <dialog
      ref={fenetre}
      className="confirmation-sortie"
      aria-labelledby="confirmation-sortie-titre"
      aria-describedby="confirmation-sortie-message"
      onCancel={(e) => {
        e.preventDefault();
        onRester();
      }}
    >
      <h2 id="confirmation-sortie-titre">{titre}</h2>
      <p id="confirmation-sortie-message">{message}</p>
      <div className="confirmation-sortie-actions">
        <button type="button" className="btn btn-secondary" onClick={onQuitter}>Quitter</button>
        <button type="button" className="btn btn-primary" onClick={onRester}>Rester sur la page</button>
      </div>
    </dialog>
  );
};

export default ConfirmationSortie;
