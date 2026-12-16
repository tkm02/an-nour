// Numéros de l'organisation (src/edition.js), avec lien d'appel. Un seul composant pour toutes les pages.
import React from "react";
import { EDITION, lienTelephone, useEdition } from "../../edition";
import Icone from "./Icone";
import "./Telephones.css";

const Telephones = ({ className = "" }) => {
  useEdition();
  return (
    <ul className={`telephones ${className}`.trim()}>
      {EDITION.telephones.map((numero) => (
        <li key={numero}>
          <a href={lienTelephone(numero)}>
            <Icone nom="phone" taille={18} />
            {numero}
          </a>
        </li>
      ))}
    </ul>
  );
};

export default Telephones;
