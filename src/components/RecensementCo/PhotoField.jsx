import React, { useEffect, useRef, useState } from "react";
import IdPhotoPlaceholder from "./IdPhotoPlaceholder";
import { compresserPhoto, ErreurPhoto, formaterTaille } from "../../utils/recensementCo/photo";
import { urlPhotoSure } from "../../utils/recensementCo/requetes";
import "./PhotoField.css";

// Champ photo partagé : recensement CO, inscription (photo d'identité) et réservation de stand (logo de l'exposant).
// Sans options, comportement de la photo d'identité ; `textes`, `ajustement`, `vide` et `preparer` l'adaptent au logo.

/** Textes de la photo d'identité ; `textes` n'en remplace que certains. */
export const TEXTES_PHOTO = {
  aide: "Prenez une photo de face ou choisissez-en une dans votre galerie (JPEG, PNG ou WEBP).",
  fichier: "Fichier de la photo",
  choisir: "Choisir une photo",
  changer: "Changer de photo",
  retirer: "Retirer la photo",
  preparation: "Préparation de la photo…",
  prete: (taille) => `Photo prête (${taille}).`,
  erreur: "Impossible de préparer cette photo. Choisissez-en une autre.",
  apercu: "Aperçu de la photo choisie",
  existante: "Photo enregistrée sur votre fiche",
};

const useUrlObjet = (fichier) => {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!fichier || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
      setUrl(null);
      return undefined;
    }
    const nouvelle = URL.createObjectURL(fichier);
    setUrl(nouvelle);
    return () => URL.revokeObjectURL(nouvelle);
  }, [fichier]);
  return url;
};

/**
 * Aperçu 3:4 : photo choisie, sinon photo déjà enregistrée, sinon `vide` (à défaut, silhouette selon le sexe).
 * `ajustement` : « cover » (recadrée, photo d'identité) ou « contain » (image entière sur fond blanc, comme le logo
 * sur le badge d'exposant).
 */
export const ApercuPhoto = ({ fichier, urlExistante, sexe, className = "", ajustement = "cover", vide = null, textes = {} }) => {
  const t = { ...TEXTES_PHOTO, ...textes };
  const urlFichier = useUrlObjet(fichier);
  const url = urlFichier || (!fichier ? urlPhotoSure(urlExistante) : null);
  const classes = ["co-apercu-photo", ajustement === "contain" ? "co-apercu-photo-contain" : "", className]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={classes}>
      {url ? (
        <img src={url} alt={fichier ? t.apercu : t.existante} />
      ) : (
        vide || <IdPhotoPlaceholder sexe={sexe} />
      )}
    </div>
  );
};

const PhotoField = ({
  fichier,
  urlExistante,
  sexe,
  onChoisir,
  onRetirer,
  onPreparation = () => {},
  id = "photo",
  textes = {},
  ajustement = "cover",
  vide = null,
  preparer = compresserPhoto,
}) => {
  const t = { ...TEXTES_PHOTO, ...textes };
  const entree = useRef(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const aUnePhoto = Boolean(fichier || urlPhotoSure(urlExistante));
  const idAide = `${id}-aide`;
  const idErreur = `${id}-erreur`;

  const choisir = async (evenement) => {
    const original = evenement.target.files && evenement.target.files[0];
    evenement.target.value = ""; // permet de rechoisir le même fichier
    if (!original || enCours) return;
    setErreur("");
    setEnCours(true);
    onPreparation(true);
    try {
      const compressee = await preparer(original);
      onChoisir(compressee);
    } catch (e) {
      setErreur(e instanceof ErreurPhoto ? e.message : t.erreur);
    } finally {
      setEnCours(false);
      onPreparation(false);
    }
  };

  const retirer = () => {
    if (enCours) return;
    setErreur("");
    onRetirer();
  };

  return (
    <div className="co-photo">
      <ApercuPhoto fichier={fichier} urlExistante={urlExistante} sexe={sexe} ajustement={ajustement} vide={vide}
        textes={textes} />
      <div className="co-photo-actions">
        <p className="rco-aide" id={idAide}>
          {t.aide}
        </p>
        <input
          ref={entree}
          id={id}
          type="file"
          aria-label={t.fichier}
          accept="image/jpeg,image/png,image/webp"
          onChange={choisir}
          hidden
        />
        <button
          type="button"
          className={`rco-bouton rco-bouton-secondaire${enCours ? " rco-bouton-occupe" : ""}`}
          onClick={() => !enCours && entree.current && entree.current.click()}
          aria-disabled={enCours ? "true" : undefined}
          aria-describedby={erreur ? `${idAide} ${idErreur}` : idAide}
        >
          {enCours ? t.preparation : aUnePhoto ? t.changer : t.choisir}
        </button>
        {aUnePhoto && (
          <button
            type="button"
            className="rco-bouton rco-bouton-discret"
            onClick={retirer}
            aria-disabled={enCours ? "true" : undefined}
          >
            {t.retirer}
          </button>
        )}
        {fichier && <p className="rco-aide">{t.prete(formaterTaille(fichier.size))}</p>}
        <div aria-live="polite">
          {erreur && (
            <p className="rco-message-erreur" id={idErreur}>
              {erreur}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default PhotoField;
