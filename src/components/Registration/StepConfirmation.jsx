
// src/components/Registration/StepConfirmation.jsx
import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useNavigate } from 'react-router-dom';
import PDFGenerator from '../PDFGenerator';
import './StepConfirmation.css';
import { EDITION } from '../../edition';
import { OPTIONS_QR } from '../../utils/recu';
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

const StepConfirmation = ({ data: enMemoire, photo = null, onReessayerPhoto = () => {} }) => {
  const navigate = useNavigate();
  // Inscription conservée dans l'onglet (paiement, matricule) + identité, dortoir et santé lus en mémoire
  // (la santé n'est jamais écrite dans le navigateur)
  const [data] = useState(() => {
    const complete = inscriptionComplete(enMemoire);
    return complete.personalInfo?.nom || complete.matricule ? complete : null;
  });

  // QR code du matricule généré dans le navigateur (lot 7) : le matricule n'est plus envoyé à un service extérieur
  const matriculeQr = data?.matricule || data?.dormitoryInfo?.matricule;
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
      <div className="step-form">
        <div className="loading">
          <div className="spinner"></div>
          <p>Chargement...</p>
        </div>
      </div>
    );
  }

  const matricule = data.matricule || data.dormitoryInfo?.matricule || 'N/A';

  return (
    <div className="step-form confirmation-step">
      <div className="confirmation-success">
        <div className="success-animation">
          <div className="success-checkmark">
            <svg width="100" height="100" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="45" fill="none" stroke="#10b981" strokeWidth="4"/>
              <path d="M30 50L45 65L70 35" fill="none" stroke="#10b981" strokeWidth="4" strokeLinecap="round"/>
            </svg>
          </div>
        </div>

        <h2 className="confirmation-title">Inscription confirmée !</h2>
        <p className="confirmation-subtitle">
          Félicitations ! Votre inscription au Séminaire {EDITION.nom} a été validée avec succès.
        </p>
      </div>

      <StatutPhoto photo={photo} sexe={data.personalInfo?.sexe} onReessayer={onReessayerPhoto} />

      <div className="confirmation-card">
        <div className="card-header">
          <h3>Votre fiche d'inscription</h3>
        </div>

        <div className="card-content">
          <div className="qr-code-section">
            <div className="qr-code-container">
              {qrCodeUrl ? (
                <img src={qrCodeUrl} alt={`QR code du matricule ${matriculeQr}`} className="qr-code-image" />
              ) : (
                <div className="qr-code-placeholder">
                  <div className="spinner"></div>
                </div>
              )}
            </div>
            <p className="qr-code-label">Votre QR Code d'identification</p>
            <p className="matricule-display">{matricule}</p>
          </div>

          <div className="participant-info">
            <div className="info-row">
              <span className="info-label">Nom complet</span>
              <span className="info-value">
                {data.personalInfo.prenom} {data.personalInfo.nom}
              </span>
            </div>

            <div className="info-row">
              <span className="info-label">Sexe</span>
              <span className="info-value">
                {data.personalInfo.sexe === 'M' ? 'Masculin' : 'Féminin'}
              </span>
            </div>

            <div className="info-row">
              <span className="info-label">Âge</span>
              <span className="info-value">{data.personalInfo.age} ans</span>
            </div>

            <div className="info-row">
              <span className="info-label">Niveau académique</span>
              <span className="info-value">{data.personalInfo.niveauAcademique}</span>
            </div>

            <div className="info-row">
              <span className="info-label">Dortoir</span>
              <span className="info-value highlight">{data.dormitoryInfo.dortoir}</span>
            </div>

            <div className="info-row">
              <span className="info-label">Allergie</span>
              <span className="info-value">{data.healthInfo.allergie}</span>
            </div>

            <div className="info-row">
              <span className="info-label">Antécédent médical</span>
              <span className="info-value">{data.healthInfo.antecedentMedical}</span>
            </div>

            <div className="info-row payment-row">
              <span className="info-label">Statut paiement</span>
              <span className="info-value status-badge status-paid">
                ✓ Payé avec Wave{typeof data.paymentInfo?.amount === 'number' ? ` (${data.paymentInfo.amount.toLocaleString()} FCFA)` : ''}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="important-info">
        <div className="info-box">
          <div className="info-box-header">
            <span className="info-icon">📌</span>
            <strong>Informations importantes</strong>
          </div>
          <ul className="info-list">
            <li><strong>Dates :</strong> {EDITION.periodeLongue}</li>
            <li><strong>Lieu :</strong> {EDITION.lieu}</li>
            <li><strong>Heure d'arrivée :</strong> {EDITION.arrivee}</li>
            <li><strong>À apporter :</strong> Effets personnels, vêtements, articles de toilette, Coran, cahier et stylo</li>
            <li><strong>QR Code :</strong> Présentez votre QR Code à l'entrée le jour J</li>
          </ul>
        </div>
      </div>

      {erreurPdf && <p className="rco-alerte rco-alerte-info" role="alert">{erreurPdf}</p>}

      <div className="confirmation-actions">
        <button 
          className="btn btn-primary btn-large"
          onClick={handleDownloadPDF}
        >
          <span className="btn-icon" aria-hidden="true">📄</span>
          Télécharger mon reçu (PDF)
        </button>

        <button 
          className="btn btn-secondary"
          onClick={() => navigate('/')}
        >
          Retour à l'accueil
        </button>

        <button 
          className="btn btn-outline"
          onClick={handleNewRegistration}
        >
          Nouvelle inscription
        </button>
      </div>

      <div className="contact-support">
        <p>Besoin d'aide ? Contactez-nous</p>
        <div className="support-contacts">
          <a href="tel:+2250545844135" className="support-link">
            📞 05 45 84 41 35
          </a>
          <a href="tel:+2250142080537" className="support-link">
            📞 01 42 08 05 37
          </a>
          <a href="tel:+2250787944973" className="support-link">
            📞 07 87 94 49 73
          </a>
        </div>
      </div>
    </div>
  );
};

export default StepConfirmation;
