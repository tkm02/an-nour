// Ressources du reçu PDF chargées dans le navigateur : polices de la charte (fichiers du site, aucun service
// extérieur) et photo recadrée au format du cadre. Un échec ne bloque jamais le reçu.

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

/** Photo (data URL) recadrée au centre, sans déformation, en JPEG `l` × `h` px ; null si elle est illisible. */
export const recadrerPhoto = (dataUrl, l = 400, h = 513) =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = l;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        const k = Math.max(l / image.naturalWidth, h / image.naturalHeight);
        const [li, hi] = [image.naturalWidth * k, image.naturalHeight * k];
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, l, h);
        ctx.drawImage(image, (l - li) / 2, (h - hi) / 2, li, hi);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = dataUrl;
  });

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
