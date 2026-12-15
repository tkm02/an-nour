import React from 'react';
import { useNavigate } from 'react-router-dom';
import { EDITION, periodeCourte } from '../../edition';
import { formaterPrix, OFFRES_ACCUEIL } from '../../utils/stands/offres';
import './StandsSection.css';

// Section « Exposez au séminaire » de l'accueil : les deux offres de stand (prix, contenu) et les étapes, puis la fiche
// /stands. Offres : utils/stands/offres.js (copie de celles de l'API, à modifier aux deux endroits). Quand les
// réservations sont fermées, la page /stands l'indique elle-même.

const ETAPES = [
  {
    titre: 'Choisissez votre offre',
    texte: "Remplissez la fiche : vos coordonnées, votre activité et le nom de chaque exposant.",
  },
  {
    titre: 'Acceptez le règlement et payez avec Wave',
    texte: "Le règlement des exposants est affiché en entier ; la demande est envoyée une fois le paiement Wave confirmé.",
  },
  {
    titre: "L'organisation étudie votre demande",
    texte: 'Décision par email ou par téléphone ; paiement remboursé si la demande n’est pas retenue.',
  },
];

const StandsSection = () => {
  const navigate = useNavigate();

  return (
    <section id="stands" className="stands-section" aria-labelledby="stands-titre">
      <div className="stands-bg" aria-hidden="true">
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
          <defs>
            <pattern id="stands-dots" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
              <circle cx="20" cy="20" r="2" fill="currentColor" opacity="0.1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#stands-dots)" />
        </svg>
      </div>

      <div className="container">
        <div className="section-header">
          <h2 id="stands-titre" className="section-title">Exposez au séminaire</h2>
          <p className="section-description">
            Vous avez une entreprise ou une activité{' '}? Présentez vos produits et services aux participants
            pendant le séminaire, à {EDITION.lieu} ({periodeCourte()}).
          </p>
        </div>

        <ul className="stands-offres">
          {OFFRES_ACCUEIL.map((offre) => (
            <li key={offre.code}>
              <article
                className={`stands-offre stands-offre-${offre.code}`}
                aria-labelledby={`stands-offre-${offre.code}`}
              >
                <h3 id={`stands-offre-${offre.code}`} className="stands-offre-titre">{offre.libelle}</h3>
                <p className="stands-offre-prix">
                  <span className="stands-offre-montant">{formaterPrix(offre.prix)}</span>
                  <span className="stands-offre-devise">FCFA</span>
                </p>
                <p className="stands-offre-sous-titre">
                  {offre.nb_exposants > 1 ? `Pour ${offre.nb_exposants} exposants` : 'Pour 1 exposant'}
                </p>
                <ul className="stands-offre-inclus">
                  {offre.inclus.map((element) => (
                    <li key={element}>
                      <span className="stands-coche" aria-hidden="true">✓</span>
                      {element}
                    </li>
                  ))}
                </ul>
                <p className="stands-offre-gerants">Jusqu'à {offre.gerants_max} gérants sur le stand</p>
              </article>
            </li>
          ))}
        </ul>

        <ol className="stands-etapes">
          {ETAPES.map((etape, index) => (
            <li key={etape.titre} className="stands-etape">
              <span className="stands-etape-numero" aria-hidden="true">{index + 1}</span>
              <div>
                <h3 className="stands-etape-titre">{etape.titre}</h3>
                <p className="stands-etape-texte">{etape.texte}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="stands-action">
          <button type="button" className="btn btn-primary stands-cta" onClick={() => navigate('/stands')}>
            <span>Réserver un stand</span>
            <svg className="btn-arrow" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M10 3L9 4L14 9H3v2h11l-5 5 1 1 7-7-7-7z" fill="currentColor" />
            </svg>
          </button>
          <p className="stands-note">
            Paiement en ligne avec Wave à l'envoi de la demande, remboursé si elle n'est pas retenue.
          </p>
        </div>
      </div>
    </section>
  );
};

export default StandsSection;
