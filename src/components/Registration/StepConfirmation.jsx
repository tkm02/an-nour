
// src/components/Registration/StepConfirmation.jsx
import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useNavigate } from 'react-router-dom';
import PDFGenerator from '../PDFGenerator';
import './StepConfirmation.css';
import { EDITION, montant } from '../../edition';
import Icone from '../Commun/Icone';
import Telephones from '../Commun/Telephones';
import { OPTIONS_QR } from '../../utils/recu';
import { useReponseRetourWave } from '../../hooks/useReponseRetourWave';
import { effacerInscription, inscriptionComplete } from '../../utils/inscription/stockage';
import { ApercuPhoto } from '../RecensementCo/PhotoField';
import '../../pages/RecensementCoPage.css';
import './Reinscription.css';
import './PhotoInscription.css';

// Statut de la photo (en mémoire, RegistrationPage) : envoyee | reprise | echec | absente
const StatutPhoto = ({ photo, sexe, onReessayer }) => {
  if (!photo) return null;
  const { statut, url, fichier, jeton, enCours } = photo;
  if (statut === 'envoyee' || statut === 'reprise') {
    return (
      <div className="rco-formulaire-public photo-inscription-statut" role="status">
        <ApercuPhoto fichier={statut === 'envoyee' ? fichier : null} urlExistante={url} sexe={sexe} />
        <p>Photo enregistrée : elle figurera sur votre badge.</p>
      </div>
    );
  }
  if (statut === 'echec' || statut === 'a_envoyer') {
    return (
      <div className="rco-formulaire-public">
        <div className="rco-alerte rco-alerte-info" role="alert">
          <p>
            {enCours
              ? 'Envoi de la photo en cours…'
              : "Votre inscription est bien enregistrée, mais la photo n'a pas pu être envoyée. Vous pouvez " +
                "réessayer maintenant (dans les 30 minutes) ; sinon elle sera prise à l'accueil."}
          </p>
          {jeton && fichier && (
            <button type="button" className="rco-bouton rco-bouton-secondaire" onClick={onReessayer}
              aria-disabled={enCours ? 'true' : undefined} disabled={enCours}>
              Réessayer l'envoi de la photo
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="rco-formulaire-public">
      <p className="rco-aide">Aucune photo envoyée : elle sera prise à l'accueil.</p>
    </div>
  );
};

// onRecuTelecharge : appelé une fois le reçu produit (lève l'avertissement de sortie de RegistrationPage) ;
// onNouvelleInscription : « Inscrire une autre personne » (par défaut : formulaire vierge, sans confirmation)
const StepConfirmation = ({
  data: enMemoire, photo = null, onReessayerPhoto = () => {}, onRecuTelecharge = () => {}, onNouvelleInscription,
}) => {
  const navigate = useNavigate();
  // Inscription conservée dans l'onglet (paiement, matricule) + identité, dortoir et santé lus en mémoire
  // (la santé n'est jamais écrite dans le navigateur)
  const [data] = useState(() => {
    const complete = inscriptionComplete(enMemoire);
    return complete.personalInfo?.nom || complete.matricule ? complete : null;
  });

  // QR code du matricule généré dans le navigateur (lot 7) : le matricule n'est plus envoyé à un service extérieur
  const matriculeQr = data?.matricule || data?.dormitoryInfo?.matricule;
  // Page de retour Wave encore ouverte dans un autre onglet : elle peut se fermer et ramener ici (2026-12-17)
  useReponseRetourWave(matriculeQr);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [erreurPdf, setErreurPdf] = useState('');
  useEffect(() => {
    let actif = true;
    if (matriculeQr) {
      QRCode.toDataURL(matriculeQr, OPTIONS_QR)
        .then((url) => { if (actif) setQrCodeUrl(url); })
        .catch(() => { if (actif) setQrCodeUrl(''); });
    }
    return () => { actif = false; };
  }, [matriculeQr]);

  // Photo envoyée pendant l'inscription : imprimée sur le reçu (lue localement, sans nouvel appel)
  const lirePhoto = () => new Promise((resolve) => {
    const fichier = photo?.statut === 'envoyee' ? photo.fichier : null;
    if (!fichier || typeof FileReader === 'undefined') { resolve(null); return; }
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(typeof lecteur.result === 'string' ? lecteur.result : null);
    lecteur.onerror = () => resolve(null);
    lecteur.readAsDataURL(fichier);
  });

  const handleDownloadPDF = async () => {
    if (!data) return;
    setErreurPdf('');
    try {
      await PDFGenerator.generateRegistrationPDF(data, { photo: await lirePhoto() });
      onRecuTelecharge();
    } catch {
      setErreurPdf("Le reçu n'a pas pu être généré. Notez votre matricule et réessayez.");
    }
  };

  const handleNewRegistration = () => {
    effacerInscription();
    navigate('/inscription');
    window.location.reload();
  };

  if (!data) {
    return (
      <div className="step-form etape-message" role="status">
        <span className="spinner" aria-hidden="true"></span>
        <p>Chargement…</p>
      </div>
    );
  }

  const matricule = data.matricule || data.dormitoryInfo?.matricule || 'N/A';

  const lignes = [
    ['Nom complet', `${data.personalInfo.prenom} ${data.personalInfo.nom}`],
    ['Sexe', data.personalInfo.sexe === 'M' ? 'Masculin' : 'Féminin'],
    ['Âge', `${data.personalInfo.age} ans`],
    ['Niveau académique', data.personalInfo.niveauAcademique],
    ['Dortoir', data.dormitoryInfo.dortoir],
    ['Allergie', data.healthInfo.allergie],
    ['Antécédent médical', data.healthInfo.antecedentMedical],
    [
      'Paiement',
      `Payé avec Wave${typeof data.paymentInfo?.amount === 'number' ? ` (${montant(data.paymentInfo.amount)} FCFA)` : ''}`,
    ],
  ];

  return (
    <div className="step-form">
      <div className="confirmation-entete">
        <Icone nom="circle-check" taille={56} />
        <h2>Inscription confirmée</h2>
        <p>Votre inscription au Séminaire {EDITION.nom} est validée.</p>
      </div>

      <StatutPhoto photo={photo} sexe={data.personalInfo?.sexe} onReessayer={onReessayerPhoto} />

      <section className="confirmation-fiche" aria-labelledby="confirmation-fiche-titre">
        <h3 id="confirmation-fiche-titre">Votre fiche d'inscription</h3>
        <div className="confirmation-fiche-corps">
          <div className="confirmation-qr">
            {qrCodeUrl ? (
              <img src={qrCodeUrl} alt={`QR code du matricule ${matriculeQr}`} width="160" height="160" />
            ) : (
              <span className="spinner" aria-hidden="true"></span>
            )}
            <p>Matricule</p>
            <p className="confirmation-matricule">{matricule}</p>
          </div>
          <dl className="confirmation-lignes">
            {lignes.map(([libelle, valeur]) => (
              <div key={libelle}>
                <dt>{libelle}</dt>
                <dd>{valeur || 'Non renseigné'}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="confirmation-infos" aria-labelledby="confirmation-infos-titre">
        <h3 id="confirmation-infos-titre">Informations importantes</h3>
        <ul>
          <li><strong>Dates :</strong> {EDITION.periodeLongue}</li>
          <li><strong>Lieu :</strong> {EDITION.lieu}</li>
          <li><strong>Arrivée :</strong> {EDITION.arrivee}</li>
          <li>
            <strong>À apporter :</strong> effets personnels, vêtements, articles de toilette, Qur'an, cahier et stylo
          </li>
          <li><strong>QR code :</strong> présentez-le à l'entrée le jour de votre arrivée</li>
        </ul>
      </section>

      {erreurPdf && (
        <div className="alert alert-error" role="alert">
          <Icone nom="circle-alert" />
          <span>{erreurPdf}</span>
        </div>
      )}

      <div className="confirmation-actions">
        <button type="button" className="btn btn-primary" onClick={handleDownloadPDF}>
          Télécharger mon reçu (PDF)
        </button>
        <button type="button" className="btn btn-secondary" onClick={onNouvelleInscription || handleNewRegistration}>
          Inscrire une autre personne
        </button>
        <button type="button" className="btn-text" onClick={() => navigate('/')}>
          Retour à l'accueil
        </button>
      </div>

      <div className="confirmation-aide">
        <p>Besoin d'aide ? Appelez-nous.</p>
        <Telephones />
      </div>
    </div>
  );
};

export default StepConfirmation;
