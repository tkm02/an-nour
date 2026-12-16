// Inscription d'un visiteur (personne qui passe pendant le séminaire, sans hébergement). Page publique, remplie par le
// visiteur lui-même. Champs et styles partagés avec le recensement CO et les stands (Champ, .rco-*).
import { useEffect, useRef, useState } from "react";
import EntetePublic from "../components/Commun/EntetePublic";
import Champ from "../components/RecensementCo/Champ";
import { createVisitor } from "../services/api";
import { formaterTelephone, normaliserTelephone, validerTelephone } from "../utils/commun/telephone";
import "./RecensementCoPage.css";

const VIDE = { nom: "", prenom: "", contact: "" };
const ORDRE = ["nom", "prenom", "contact"];
const MESSAGE_ERREUR = "Votre inscription n'a pas pu être enregistrée. Vérifiez votre connexion puis réessayez.";

const valider = ({ nom, prenom, contact }) => ({
  nom: nom.trim().length < 2 ? "Le nom est obligatoire (2 lettres au moins)." : "",
  prenom: prenom.trim().length < 2 ? "Le prénom est obligatoire (2 lettres au moins)." : "",
  contact: validerTelephone(contact),
});

const VisitorRegistrationPage = () => {
  const [valeurs, setValeurs] = useState(VIDE);
  const [erreurs, setErreurs] = useState({});
  const [envoi, setEnvoi] = useState(false);
  const [resultat, setResultat] = useState(null); // { type: "succes" | "erreur", message }
  const zoneResultat = useRef(null);

  useEffect(() => {
    if (resultat) zoneResultat.current?.focus();
  }, [resultat]);

  const saisir = (champ) => (e) => {
    const { value } = e.target;
    setValeurs((v) => ({ ...v, [champ]: value }));
    setErreurs((err) => ({ ...err, [champ]: "" }));
  };

  const envoyer = async (e) => {
    e.preventDefault();
    if (envoi) return;
    const trouvees = valider(valeurs);
    setErreurs(trouvees);
    const premiere = ORDRE.find((champ) => trouvees[champ]);
    if (premiere) {
      document.getElementById(`visiteur-${premiere}`)?.focus();
      return;
    }
    setEnvoi(true);
    setResultat(null);
    try {
      const reponse = await createVisitor({
        nom: valeurs.nom.trim(),
        prenom: valeurs.prenom.trim(),
        contact: normaliserTelephone(valeurs.contact),
      });
      if (reponse?.id) {
        setResultat({ type: "succes", message: "Votre inscription visiteur est enregistrée. À bientôt au séminaire !" });
        setValeurs(VIDE);
      } else {
        // Refus de l'API : son message s'il est écrit pour l'utilisateur, jamais le détail technique d'une validation
        setResultat({ type: "erreur", message: typeof reponse?.detail === "string" ? reponse.detail : MESSAGE_ERREUR });
      }
    } catch {
      setResultat({ type: "erreur", message: MESSAGE_ERREUR });
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="rco-page">
      <EntetePublic titre="Inscription visiteur" />
      <main className="rco-conteneur rco-principal">
        <div className="rco-carte">
          <p>Vous venez au séminaire pour une visite&nbsp;? Laissez-nous vos coordonnées.</p>
          {resultat && (
            <div
              ref={zoneResultat}
              tabIndex={-1}
              className={`rco-alerte rco-alerte-${resultat.type}`}
              role={resultat.type === "erreur" ? "alert" : "status"}
            >
              <p>{resultat.message}</p>
            </div>
          )}
          <form className="rco-formulaire" onSubmit={envoyer} noValidate>
            <div className="rco-grille">
              <Champ id="visiteur-nom" libelle="Nom" requis erreur={erreurs.nom}>
                {(attributs) => (
                  <input {...attributs} type="text" autoComplete="family-name" maxLength={80} value={valeurs.nom}
                    onChange={saisir("nom")} />
                )}
              </Champ>
              <Champ id="visiteur-prenom" libelle="Prénom(s)" requis erreur={erreurs.prenom}>
                {(attributs) => (
                  <input {...attributs} type="text" autoComplete="given-name" maxLength={80} value={valeurs.prenom}
                    onChange={saisir("prenom")} />
                )}
              </Champ>
            </div>
            <Champ id="visiteur-contact" libelle="Téléphone" requis aide="10 chiffres, par exemple 07 00 00 00 00"
              erreur={erreurs.contact}>
              {(attributs) => (
                <div className="rco-telephone">
                  <span className="rco-prefixe" aria-hidden="true">+225</span>
                  <input {...attributs} type="tel" inputMode="tel" autoComplete="tel-national" maxLength={25}
                    value={valeurs.contact} onChange={saisir("contact")}
                    onBlur={() => setValeurs((v) => ({ ...v, contact: formaterTelephone(v.contact) }))} />
                </div>
              )}
            </Champ>
            <div className="rco-actions">
              <button type="submit" className="rco-bouton rco-bouton-principal" disabled={envoi}>
                {envoi ? "Enregistrement…" : "Enregistrer"}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};

export default VisitorRegistrationPage;
