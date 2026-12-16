// En-tête commun des pages du site (hors accueil) : bandeau blanc avec le logo officiel, qui ramène à l'accueil,
// puis le titre de la page. Le logo porte un texte bleu : il reste toujours sur fond blanc.
import React from "react";
import { Link } from "react-router-dom";
import logoAnnour from "../../images/logo-annour.png";
import { EDITION, useEdition } from "../../edition";
import Icone from "./Icone";
import "./EntetePublic.css";

export const CONFIRMER_SORTIE =
  "Quitter cette page ? Les informations que vous avez saisies ne sont pas enregistrées et seront perdues.";

// `confirmer` : question posée avant de quitter la page par l'en-tête quand une saisie serait perdue
// `retour` : bouton de remplacement { libelle, onClick } (par exemple l'étape précédente d'un formulaire)
const EntetePublic = ({ titre, surtitre = `Séminaire ${EDITION.nom}`, retour = null, confirmer = null, children }) => {
  useEdition();
  const quitter = (e) => {
    if (confirmer && !window.confirm(confirmer)) e.preventDefault();
  };

  return (
    <header className="entete-public">
      <div className="entete-public-barre">
        <div className="entete-public-conteneur">
          <Link to="/" className="entete-public-logo" aria-label="An-Nour, retour à l'accueil" onClick={quitter}>
            <img src={logoAnnour} alt="" width="103" height="60" />
          </Link>
          {retour ? (
            <button type="button" className="entete-public-retour" onClick={retour.onClick}>
              <Icone nom="arrow-left" />
              {retour.libelle}
            </button>
          ) : (
            <Link to="/" className="entete-public-retour" onClick={quitter}>
              <Icone nom="house" />
              Accueil
            </Link>
          )}
        </div>
      </div>
      <div className="entete-public-conteneur entete-public-titre">
        <p className="entete-public-surtitre">{surtitre}</p>
        <h1>{titre}</h1>
        {children}
      </div>
    </header>
  );
};

export default EntetePublic;
