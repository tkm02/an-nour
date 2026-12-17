// Ressources du reçu PDF chargées dans le navigateur : polices de la charte (fichiers du site, aucun service
// extérieur), photo recadrée au format du cadre et, sans photo, avatar gris selon le sexe. Un échec ne bloque jamais
// le reçu.

const POLICES = {
  "PlusJakartaSans-Regular.ttf": "normal",
  "PlusJakartaSans-Bold.ttf": "bold",
  "PlusJakartaSans-ExtraBold.ttf": "extrabold",
};

const enBase64 = (tampon) => {
  const octets = new Uint8Array(tampon);
  let binaire = "";
  for (let i = 0; i < octets.length; i += 0x8000) binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return window.btoa(binaire);
};

/** Enregistre Plus Jakarta Sans dans le document ; false si un fichier ne se charge pas (le reçu garde Helvetica). */
export const ajouterPolices = async (doc) => {
  try {
    const fichiers = await Promise.all(
      Object.entries(POLICES).map(async ([fichier, style]) => {
        const reponse = await fetch(`${process.env.PUBLIC_URL || ""}/polices/${fichier}`);
        // Page HTML renvoyée à la place d'un fichier absent : ce n'est pas une police
        if (!reponse.ok || (reponse.headers.get("content-type") || "").includes("text/html")) throw new Error(fichier);
        return { fichier, style, contenu: enBase64(await reponse.arrayBuffer()) };
      }),
    );
    fichiers.forEach(({ fichier, style, contenu }) => {
      doc.addFileToVFS(fichier, contenu);
      doc.addFont(fichier, "Jakarta", style);
    });
    return true;
  } catch {
    return false;
  }
};

// Délai maximal de chargement d'une image : au-delà, le reçu est produit sans elle
const DELAI_IMAGE_MS = 8000;

/**
 * Image (data URL ou adresse du site) en JPEG `l` × `h` px sur le fond `fond` (zones transparentes), sans déformation :
 * recadrée au centre (`entiere` faux) ou entière et centrée (`entiere` vrai) ; null si elle est illisible ou trop
 * longue à charger.
 */
const dessinerImage = (source, l, h, fond, entiere) =>
  new Promise((resolve) => {
    const image = new Image();
    const minuterie = setTimeout(() => resolve(null), DELAI_IMAGE_MS);
    const terminer = (valeur) => {
      clearTimeout(minuterie);
      resolve(valeur);
    };
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = l;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        const k = (entiere ? Math.min : Math.max)(l / image.naturalWidth, h / image.naturalHeight);
        const [li, hi] = [image.naturalWidth * k, image.naturalHeight * k];
        ctx.fillStyle = fond;
        ctx.fillRect(0, 0, l, h);
        ctx.drawImage(image, (l - li) / 2, (h - hi) / 2, li, hi);
        terminer(canvas.toDataURL("image/jpeg", 0.85));
      } catch {
        terminer(null);
      }
    };
    image.onerror = () => terminer(null);
    image.src = source;
  });

/** Photo recadrée au centre au format du cadre ; null si elle est illisible. */
export const recadrerPhoto = (source, l = 400, h = 513, fond = "#FFFFFF") => dessinerImage(source, l, h, fond, false);

/**
 * Logo d'un stand imprimé EN ENTIER (comme sur le badge exposant), centré sur fond blanc, au format `l` × `h` px du
 * cadre du reçu ; null s'il est illisible (le reçu reste alors sans logo).
 */
export const ajusterLogo = (source, l = 480, h = 360) => dessinerImage(source, l, h, "#FFFFFF", true);

/** Fichier choisi dans le formulaire (logo, photo) lu en data URL, sans appel réseau ; null s'il est illisible. */
export const fichierEnDataUrl = (fichier) =>
  new Promise((resolve) => {
    if (!fichier || typeof FileReader === "undefined") {
      resolve(null);
      return;
    }
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(typeof lecteur.result === "string" ? lecteur.result : null);
    lecteur.onerror = () => resolve(null);
    lecteur.readAsDataURL(fichier);
  });

// Avatars gris des impressions (décision du 2026-12-13 ; les avatars bleus restent pour les écrans du site), copies
// des fichiers du back-office (public/avatars, 600 px)
const AVATARS_RECU = { M: "avatar-homme-gris.png", F: "avatar-femme-gris.png" };

/** Adresse de l'avatar gris du sexe "M" ou "F" ; null pour une autre valeur (le cadre garde son texte). */
export const adresseAvatarRecu = (sexe) =>
  AVATARS_RECU[sexe] ? `${process.env.PUBLIC_URL || ""}/avatars/${AVATARS_RECU[sexe]}` : null;

/** Avatar par défaut du reçu, au format du cadre photo, sur le fond clair du cadre (FOND de PDFGenerator) ; null
 * s'il ne peut pas être chargé. */
export const avatarRecu = (sexe, fond = "#F4F6F8") => {
  const adresse = adresseAvatarRecu(sexe);
  return adresse ? recadrerPhoto(adresse, 400, 513, fond) : Promise.resolve(null);
};

/** Lignes d'un texte sur `max` lignes au plus ; la dernière finit par « … » si le texte ne tient pas. */
export const lignesDe = (doc, texte, largeur, max) => {
  const lignes = doc.splitTextToSize(texte, largeur);
  if (lignes.length <= max) return lignes;
  const gardees = lignes.slice(0, max);
  let derniere = gardees[max - 1];
  while (derniere && doc.getTextWidth(`${derniere}…`) > largeur) derniere = derniere.slice(0, -1);
  gardees[max - 1] = `${derniere.trimEnd()}…`;
  return gardees;
};
