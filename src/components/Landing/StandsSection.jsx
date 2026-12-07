import React from 'react';
import { useNavigate } from 'react-router-dom';
import { EDITION, periodeCourte } from '../../edition';
import './StandsSection.css';

// Section « Exposez au séminaire » de l'accueil : présente la réservation de stand (lot 6) et mène à la fiche
// /stands. Aucun tarif ni chiffre affiché : les tarifs sont confirmés par l'organisation (docs/FEATURES.md). Quand
// les réservations sont fermées, la page /stands l'indique elle-même.

const ETAPES = [
  {
    titre: 'Remplissez la fiche',
    texte: "Vos coordonnées, votre activité, le nombre de stands souhaités et les personnes qui vous accompagnent.",
  },
  {
    titre: "L'organisation étudie votre demande",
    texte: 'Elle la valide ou non et vous confirme les tarifs.',
  },
  {
    titre: 'Recevez la décision',
    texte: 'Par email si vous en indiquez un, sinon par téléphone ou WhatsApp.',
  },
];

const PREVU = [
  { icone: '🪪', texte: "Un badge d'exposant pour vous et pour chaque personne qui vous accompagne" },
  { icone: '🖼️', texte: 'Le logo de votre activité imprimé sur votre badge' },
  { icone: '🔌', texte: "Votre besoin en électricité indiqué dès la réservation" },
  { icone: '🔖', texte: "Une référence de demande pour vos échanges avec l'organisation" },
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

        <div className="stands-grille">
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

          <div className="stands-carte">
            <h3 className="stands-carte-titre">
              <span aria-hidden="true">✨</span> Ce qui est prévu
            </h3>
            <ul className="stands-prevu">
              {PREVU.map((element) => (
                <li key={element.texte} className="stands-prevu-element">
                  <span className="stands-prevu-icone" aria-hidden="true">{element.icone}</span>
                  <span>{element.texte}</span>
                </li>
              ))}
            </ul>
            <p className="stands-note">Les tarifs vous seront confirmés par l'organisation.</p>
            <button type="button" className="btn btn-primary stands-cta" onClick={() => navigate('/stands')}>
              <span>Réserver un stand</span>
              <svg className="btn-arrow" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M10 3L9 4L14 9H3v2h11l-5 5 1 1 7-7-7-7z" fill="currentColor" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default StandsSection;
