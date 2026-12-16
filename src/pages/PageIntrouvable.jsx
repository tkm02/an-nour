// Adresse inconnue (route « * ») ou erreur d'affichage d'une page (errorElement du routeur) : message en français et
// retour à l'accueil, au lieu de l'écran technique en anglais de React Router.
import React from "react";
import { Link, useRouteError } from "react-router-dom";
import EntetePublic from "../components/Commun/EntetePublic";
import "./RecensementCoPage.css";

export const PageIntrouvable = () => (
  <div className="rco-page">
    <EntetePublic titre="Page introuvable" />
    <main className="rco-conteneur rco-principal">
      <div className="rco-carte">
        <p>Cette adresse n'existe pas ou n'est plus utilisée. Vérifiez le lien, ou repartez de l'accueil.</p>
        <div className="rco-actions">
          <Link className="btn btn-secondary" to="/inscription">S'inscrire au séminaire</Link>
          <Link className="btn btn-primary" to="/">Aller à l'accueil</Link>
        </div>
      </div>
    </main>
  </div>
);

export const PageErreur = () => {
  const erreur = useRouteError();
  if (erreur?.status === 404) return <PageIntrouvable />;
  return (
    <div className="rco-page">
      <EntetePublic titre="Une erreur est survenue" />
      <main className="rco-conteneur rco-principal">
        <div className="rco-carte">
          <p role="alert">
            La page n'a pas pu s'afficher. Rechargez-la ; si le problème continue, revenez à l'accueil.
          </p>
          <div className="rco-actions">
            <Link className="btn btn-secondary" to="/">Aller à l'accueil</Link>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Recharger la page
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
