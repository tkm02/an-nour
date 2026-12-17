// Reçu d'inscription v2 (lot 7, maquette docs/taf/maquettes/07_recu_et_pwa.html du dossier parent) : A4 portrait,
// charte commune (bleu #004576, sarcelle #2A665C, vert anis #AACD06), QR code généré dans le navigateur (aucun
// service extérieur) et contenant seulement le matricule. Aucune donnée de santé (document qui circule).
// Police de la charte, photo recadrée ou avatar gris par défaut : src/utils/recuRessources.js. Règles pures :
// src/utils/recu.js. Reçu de paiement d'une demande de stand (même charte) : règles dans src/utils/recuStand.js.
import jsPDF from 'jspdf';
import QRCode from 'qrcode';
// Version réduite du logo (480 px) réservée au PDF : l'original (2517 px) produisait une fiche d'environ 15 Mo
import logoAnnour from '../images/annour-logo-pdf.png';
import { EDITION, sansAccents } from '../edition';
import {
  A_APPORTER, ETAPES_RECU, OPTIONS_QR, champsParticipant, emissionRecu, nomFichierRecu, paiementRecu,
} from '../utils/recu';
import { ajouterPolices, ajusterLogo, avatarRecu, lignesDe, recadrerPhoto } from '../utils/recuRessources';
import { champsRecuStand, nomFichierRecuStand, statutRecuStand, texteSuiteStand } from '../utils/recuStand';
import { formaterMontant } from '../services/paiementWave';

const BLEU = [0, 69, 118];
const SARCELLE = [42, 102, 92];
const ANIS = [170, 205, 6];
const ENCRE = [17, 24, 39];
const GRIS = [75, 85, 99];
const FOND = [244, 246, 248];
const TONS = {
  ok: { fond: [232, 245, 233], texte: [22, 101, 52] },
  info: { fond: [227, 242, 253], texte: [0, 69, 118] },
  attente: { fond: [255, 243, 224], texte: [146, 64, 14] },
  refus: { fond: [253, 236, 234], texte: [142, 27, 27] },
};

/** Document A4 et outils de mise en page communs aux reçus (police de la charte, repli Helvetica sans accents). */
const nouveauRecu = async () => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const W = doc.internal.pageSize.width;
  const H = doc.internal.pageSize.height;
  const M = 16;
  const couleur = (c) => doc.setTextColor(c[0], c[1], c[2]);
  const remplir = (c) => doc.setFillColor(c[0], c[1], c[2]);
  const jakarta = await ajouterPolices(doc);
  const famille = jakarta ? 'Jakarta' : 'helvetica';
  const gras = () => doc.setFont(famille, 'bold');
  const tresGras = () => doc.setFont(famille, jakarta ? 'extrabold' : 'bold');
  const normal = () => doc.setFont(famille, 'normal');
  // Repli Helvetica : texte sans diacritiques (encodage limité de jsPDF)
  const t = (texte) => (jakarta ? String(texte ?? '') : sansAccents(String(texte ?? '')));
  /** Texte sur `max` lignes : police réduite de `taille` à `mini` pt tant qu'il ne tient pas, puis « … ». */
  const ajuste = (texte, largeur, max, taille, mini) => {
    let corps = taille;
    doc.setFontSize(corps);
    while (corps > mini && doc.splitTextToSize(t(texte), largeur).length > max) {
      corps -= 0.5;
      doc.setFontSize(corps);
    }
    return { lignes: lignesDe(doc, t(texte), largeur, max), corps };
  };
  const titreSection = (texte, yTitre) => {
    tresGras();
    doc.setFontSize(9.5);
    couleur(BLEU);
    doc.text(t(texte.toUpperCase()), M, yTitre);
    remplir(ANIS);
    doc.rect(M, yTitre + 1.8, 14, 0.9, 'F');
  };
  return { doc, W, H, M, couleur, remplir, gras, tresGras, normal, t, ajuste, titreSection };
};

/**
 * En-tête : dégradé bleu → sarcelle, filet vert anis, logo, édition, titre du reçu (court : il partage la ligne du nom
 * officiel), date d'émission et, sous celle-ci, un complément facultatif.
 */
const dessinerEntete = (r, titre, complement = '') => {
  const { doc, W, M, couleur, remplir, gras, tresGras, normal, t, ajuste } = r;
  const bandes = 40;
  for (let i = 0; i < bandes; i++) {
    const k = i / (bandes - 1);
    doc.setFillColor(
      Math.round(BLEU[0] + (SARCELLE[0] - BLEU[0]) * k),
      Math.round(BLEU[1] + (SARCELLE[1] - BLEU[1]) * k),
      Math.round(BLEU[2] + (SARCELLE[2] - BLEU[2]) * k),
    );
    doc.rect((W / bandes) * i, 0, W / bandes + 0.3, 42, 'F');
  }
  remplir(ANIS);
  doc.rect(0, 42, W, 1.8, 'F');

  doc.setFillColor(255, 255, 255);
  doc.circle(M + 13, 21, 13, 'F');
  try {
    doc.addImage(logoAnnour, 'PNG', M + 2, 14.6, 22, 12.82, 'logo-annour', 'FAST');
  } catch {
    // logo indisponible : en-tête sans logo
  }

  const xTitre = M + 32;
  doc.setTextColor(255, 255, 255);
  gras();
  doc.text(ajuste(EDITION.nomOfficiel.toUpperCase(), 100, 1, 7.5, 5.5).lignes, xTitre, 15);
  tresGras();
  doc.setFontSize(22);
  doc.text('AN-NOUR', xTitre, 25);
  couleur(ANIS);
  doc.text(EDITION.numero, xTitre + doc.getTextWidth('AN-NOUR '), 25);
  doc.setTextColor(255, 255, 255);
  normal();
  doc.text(ajuste(`« ${EDITION.theme} »`, 92, 2, 8, 6.5).lignes, xTitre, 31, { lineHeightFactor: 1.3 });
  gras();
  doc.setFontSize(11);
  doc.text(t(titre), W - M, 18, { align: 'right' });
  normal();
  doc.setFontSize(7.5);
  doc.text(t(emissionRecu()), W - M, 23.5, { align: 'right' });
  if (complement) {
    gras();
    doc.text(t(complement), W - M, 28.5, { align: 'right' });
  }
};

/** Pied de page : séminaire, mention propre au reçu et téléphones de l'organisation. */
const dessinerPied = (r, mention) => {
  const { doc, W, H, M, couleur, gras, normal, t } = r;
  const yPied = H - 20;
  doc.setDrawColor(BLEU[0], BLEU[1], BLEU[2]);
  doc.setLineWidth(0.4);
  doc.line(M, yPied, W - M, yPied);
  gras();
  doc.setFontSize(7.5);
  couleur(ENCRE);
  doc.text(t(`Séminaire ${EDITION.nom} · AEEMCI · ${EDITION.site}`), M, yPied + 5);
  normal();
  doc.setFontSize(7);
  couleur(GRIS);
  doc.text(t(mention), M, yPied + 9.5);
  doc.text('Contacts', W - M, yPied + 5, { align: 'right' });
  gras();
  couleur(ENCRE);
  doc.text(EDITION.telephones.join(' / '), W - M, yPied + 9.5, { align: 'right' });
};

/** Pastille de statut (paiement) de largeur `largeur` à la position donnée. */
const dessinerPastille = (r, statut, x, y, largeur) => {
  const { doc, couleur, remplir, gras, ajuste } = r;
  const ton = TONS[statut.ton];
  gras();
  remplir(ton.fond);
  doc.roundedRect(x, y, largeur, 7, 3.5, 3.5, 'F');
  couleur(ton.texte);
  doc.text(ajuste(statut.libelle, largeur - 8, 1, 8, 6).lignes, x + 4, y + 4.6);
};

/** Champs (libellé, valeur) sur deux colonnes sous le titre de section placé en `ys` ; renvoie le bas de la grille. */
const dessinerChamps = (r, champs, ys) => {
  const { doc, W, M, couleur, gras, normal, t, ajuste } = r;
  const colonne = (W - 2 * M - 8) / 2;
  champs.forEach((c, i) => {
    const x = M + (i % 2) * (colonne + 8);
    const yc = ys + 9 + Math.floor(i / 2) * 11;
    normal();
    doc.setFontSize(7);
    couleur(GRIS);
    doc.text(t(c.libelle), x, yc);
    gras();
    couleur(ENCRE);
    const { lignes } = ajuste(c.valeur, colonne - 2, 1, 10, 7.5);
    const serre = lignes[0]?.endsWith('…') ? ajuste(c.valeur, colonne - 2, 2, 7.5, 6.5).lignes : lignes;
    doc.text(serre, x, serre.length > 1 ? yc + 3.4 : yc + 5, { lineHeightFactor: 1.15 });
    doc.setDrawColor(229, 231, 235);
    doc.setLineWidth(0.2);
    doc.line(x, yc + 7.5, x + colonne, yc + 7.5);
  });
  return ys + 9 + Math.ceil(champs.length / 2) * 11;
};

const PDFGenerator = {
  /**
   * @param data inscription (personalInfo, dormitoryInfo, matricule, paymentInfo, paymentStatus)
   * @param options { photo } : data URL de la photo d'identité envoyée (facultatif)
   */
  generateRegistrationPDF: async (data, { photo = null } = {}) => {
    // Photo envoyée ; sans photo (ou photo illisible), avatar gris selon le sexe. Chargée pendant les polices.
    const portraitAttendu = (async () => (photo ? await recadrerPhoto(photo) : null)
      || avatarRecu(data?.personalInfo?.sexe))();
    const r = await nouveauRecu();
    const portrait = await portraitAttendu;
    const { doc, W, M, couleur, remplir, gras, tresGras, normal, t, ajuste, titreSection } = r;

    const personnel = data?.personalInfo || {};
    const matricule = data?.matricule || data?.dormitoryInfo?.matricule || '';
    let qr = '';
    if (matricule) {
      try {
        qr = await QRCode.toDataURL(matricule, OPTIONS_QR);
      } catch {
        qr = '';
      }
    }

    dessinerEntete(r, "REÇU D'INSCRIPTION");

    // ===== IDENTIFICATION : QR, matricule, nom, paiement, photo =====
    const y = 54;
    const qrTaille = 46;
    doc.setDrawColor(BLEU[0], BLEU[1], BLEU[2]);
    doc.setLineWidth(0.6);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(M, y, qrTaille + 6, qrTaille + 6, 3, 3, 'FD');
    if (qr) doc.addImage(qr, 'PNG', M + 3, y + 3, qrTaille, qrTaille);
    remplir(BLEU);
    doc.roundedRect(M + 6, y + qrTaille + 3.5, qrTaille - 6, 5, 2.5, 2.5, 'F');
    doc.setTextColor(255, 255, 255);
    gras();
    doc.setFontSize(6.5);
    doc.text(t("SCANNEZ-MOI À L'ACCUEIL"), M + (qrTaille + 6) / 2, y + qrTaille + 6.9, { align: 'center' });

    const xId = M + qrTaille + 14;
    const largeurId = W - M - 34 - xId;
    couleur(GRIS);
    doc.setFontSize(7.5);
    doc.text('MATRICULE', xId, y + 8);
    tresGras();
    doc.setFontSize(17);
    couleur(BLEU);
    doc.text(matricule || 'N/A', xId, y + 16);
    couleur(ENCRE);
    // Prénom puis nom : réduits, puis sur deux lignes s'ils sont longs
    let yNom = y + 23;
    [[personnel.prenom, normal], [(personnel.nom || '').toUpperCase(), gras]].forEach(([texte, style]) => {
      style();
      const propre = (texte || '').trim();
      const ligne = ajuste(propre, largeurId, 1, 14, 11);
      const bloc = ligne.lignes[0]?.endsWith('…') ? ajuste(propre, largeurId, 2, 9.5, 7.5) : ligne;
      doc.text(bloc.lignes, xId, yNom, { lineHeightFactor: 1.15 });
      yNom += bloc.lignes.length > 1 ? bloc.corps * 0.353 * 2.4 : 6.5;
    });

    const paiement = paiementRecu(data?.paymentStatus, Boolean(data?.paymentInfo?.transactionId));
    dessinerPastille(r, paiement, xId, y + 38, largeurId);

    const xPhoto = W - M - 30;
    doc.setDrawColor(209, 213, 219);
    doc.setLineWidth(0.4);
    remplir(FOND);
    doc.roundedRect(xPhoto, y, 30, 38, 2.5, 2.5, 'FD');
    let photoOk = false;
    if (portrait) {
      try {
        doc.addImage(portrait, 'JPEG', xPhoto + 0.8, y + 0.8, 28.4, 36.4);
        photoOk = true;
      } catch {
        photoOk = false;
      }
    }
    if (!photoOk) {
      normal();
      doc.setFontSize(7);
      couleur(GRIS);
      doc.text('Photo', xPhoto + 15, y + 18, { align: 'center' });
      doc.text(t("d'identité"), xPhoto + 15, y + 22, { align: 'center' });
    }

    // ===== SECTIONS =====
    let ys = 122;
    titreSection('Participant', ys);
    ys = dessinerChamps(r, champsParticipant(personnel, data?.dormitoryInfo?.dortoir), ys) + 8;
    titreSection('Votre séjour', ys);
    const cartes = [
      { titre: 'DATES', texte: EDITION.periodeLongue },
      { titre: 'LIEU', texte: EDITION.lieu },
      { titre: 'ARRIVÉE', texte: EDITION.arrivee },
    ];
    const lCarte = (W - 2 * M - 8) / 3;
    cartes.forEach((c, i) => {
      const x = M + i * (lCarte + 4);
      remplir(FOND);
      doc.roundedRect(x, ys + 5, lCarte, 19, 2, 2, 'F');
      remplir(ANIS);
      doc.rect(x, ys + 5, 1.4, 19, 'F');
      gras();
      doc.setFontSize(6.5);
      couleur(GRIS);
      doc.text(t(c.titre), x + 4.5, ys + 10.5);
      couleur(ENCRE);
      doc.text(ajuste(c.texte, lCarte - 7, 2, 8.5, 6.5).lignes, x + 4.5, ys + 15.5);
    });
    gras();
    doc.setFontSize(8.5);
    couleur(ENCRE);
    doc.text(t('À apporter :'), M, ys + 31);
    normal();
    doc.text(ajuste(A_APPORTER, W - 2 * M - 22, 1, 8.5, 7).lignes, M + 21, ys + 31);

    ys += 42;
    titreSection('Comment utiliser ce reçu', ys);
    const lEtape = (W - 2 * M - 8) / 3;
    ETAPES_RECU.forEach((e, i) => {
      const x = M + i * (lEtape + 4);
      remplir(BLEU);
      doc.circle(x + 3.5, ys + 10, 3.5, 'F');
      gras();
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      doc.text(String(i + 1), x + 3.5, ys + 11.2, { align: 'center' });
      couleur(ENCRE);
      doc.text(t(e.titre), x + 9, ys + 10.5);
      normal();
      doc.setFontSize(7.5);
      couleur(GRIS);
      doc.text(doc.splitTextToSize(t(e.texte), lEtape - 10).slice(0, 3), x + 9, ys + 15);
    });

    dessinerPied(r, 'Ce reçu ne contient aucune donnée de santé. QR code : matricule du séminariste.');

    doc.save(nomFichierRecu(matricule));
  },
  /**
   * Reçu de paiement d'une demande de stand (2026-12-17), proposé une fois le paiement confirmé par l'API.
   * @param recu { reference, entreprise, offre (libellé), montant, statut (en_attente|validee|refusee),
   *   exposants: [noms] (formulaire seulement), stands: [numéros attribués] }
   * @param options { logo } : data URL du logo envoyé avec la demande (facultatif) ; sans logo lisible, reçu inchangé
   */
  generateStandReceiptPDF: async (recu = {}, { logo = null } = {}) => {
    const logoAttendu = logo ? ajusterLogo(logo) : Promise.resolve(null);
    const r = await nouveauRecu();
    const logoPret = await logoAttendu;
    const { doc, W, M, couleur, gras, tresGras, normal, t, ajuste, titreSection } = r;
    dessinerEntete(r, 'REÇU DE PAIEMENT', 'Réservation de stand');

    // ===== IDENTIFICATION : référence, entreprise, statut =====
    const y = 54;
    const largeur = W - 2 * M;
    // Logo de l'exposant (2026-12-17) : imprimé en entier dans un cadre 4:3 à droite, comme la photo du reçu
    // d'inscription ; le nom de l'entreprise se resserre alors pour ne pas le chevaucher
    let logoDessine = false;
    if (logoPret) {
      const xLogo = W - M - 40;
      try {
        doc.addImage(logoPret, 'JPEG', xLogo + 1, y + 0.75, 38, 28.5, 'logo-stand', 'FAST');
        logoDessine = true;
      } catch {
        logoDessine = false;
      }
      // Cadre seulement autour d'un logo effectivement dessiné (fond blanc déjà dans l'image)
      if (logoDessine) {
        doc.setDrawColor(209, 213, 219);
        doc.setLineWidth(0.4);
        doc.roundedRect(xLogo, y, 40, 30, 2.5, 2.5, 'S');
      }
    }
    const largeurTexte = logoDessine ? largeur - 46 : largeur;
    normal();
    couleur(GRIS);
    doc.setFontSize(7.5);
    doc.text(t('RÉFÉRENCE DE LA DEMANDE'), M, y + 4);
    tresGras();
    doc.setFontSize(17);
    couleur(BLEU);
    doc.text(t(recu.reference || 'N/A'), M, y + 12);
    gras();
    couleur(ENCRE);
    const entreprise = ajuste((recu.entreprise || '').trim(), largeurTexte, 2, 14, 10);
    doc.text(entreprise.lignes, M, y + 20, { lineHeightFactor: 1.15 });
    const yStatut = y + 20 + (entreprise.lignes.length > 1 ? entreprise.corps * 0.353 * 1.15 : 0) + 5;
    dessinerPastille(r, statutRecuStand(recu.statut), M, yStatut, 110);

    // ===== RÉSERVATION =====
    let ys = yStatut + 19;
    titreSection('Réservation de stand', ys);
    ys = dessinerChamps(r, champsRecuStand(recu, formaterMontant), ys) + 8;

    titreSection('La suite', ys);
    normal();
    doc.setFontSize(9);
    couleur(ENCRE);
    doc.text(doc.splitTextToSize(t(texteSuiteStand(recu.statut)), largeur).slice(0, 4), M, ys + 9,
      { lineHeightFactor: 1.4 });
    doc.text(doc.splitTextToSize(t(`Événement : ${EDITION.periodeLongue}, ${EDITION.lieu}.`), largeur).slice(0, 2),
      M, ys + 22, { lineHeightFactor: 1.4 });

    dessinerPied(r, 'Reçu du paiement Wave d\'une demande de stand. Conservez la référence de la demande.');

    doc.save(nomFichierRecuStand(recu.reference));
  },
};

export default PDFGenerator;
