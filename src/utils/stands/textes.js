// src/utils/stands/textes.js
// Textes affichés avant l'envoi d'une demande de stand, avec leur version. La version envoyée est celle du texte
// affiché ici : l'API la compare à la sienne (Backend, app/routes/stands.py) et refuse (409) si l'un des textes a
// changé. Toute modification d'un texte change sa version ici ET dans l'API.

// Règlement des exposants (texte fourni par l'organisation le 2026-12-06 ; limite des gérants ajoutée en tête de
// l'article 5 le 2026-12-07).
export const VERSION_REGLEMENT = "2026-12-reglement-v1";

export const REGLEMENT = {
  titre: "Règlement intérieur et conditions de participation des exposants",
  introduction:
    "Tout exposant souhaitant prendre part au séminaire s’engage à respecter les conditions suivantes :",
  articles: [
    {
      titre: "Article 1 : Horaires et ventes",
      points: [
        "L’installation et la sortie des marchandises sont autorisées à partir de 6h00.",
        "Les ventes sont autorisées uniquement pendant les heures de pause prévues dans le programme.",
        "Toute vente est strictement interdite pendant les cours, conférences, enseignements et autres activités.",
        "À la reprise des activités, les ventes doivent immédiatement être suspendues.",
        "Chaque exposant doit respecter les horaires communiqués par le comité d’organisation.",
      ],
    },
    {
      titre: "Article 2 : Produits autorisés et interdits",
      points: [
        "Seuls les produits déclarés et validés par le comité d’organisation sont autorisés à la vente.",
        "La vente d’alcool, de cigarettes, de stupéfiants et de tout produit illicite est strictement interdite.",
        "Les produits contraires aux valeurs islamiques et à l’esprit du séminaire sont interdits.",
        "Aucun exposant ne peut introduire ou vendre un produit non déclaré sans autorisation.",
      ],
    },
    {
      titre: "Article 3 : Hygiène et propreté",
      points: [
        "Chaque exposant est responsable de la propreté de son stand.",
        "Le port de tenues propres et adaptées est exigé.",
        "Les déchets doivent être déposés dans les poubelles prévues à cet effet.",
        "Chaque exposant doit laisser son emplacement propre après les ventes.",
      ],
    },
    {
      titre: "Article 4 : Discipline et comportement",
      points: [
        "Respecter les organisateurs, les participants et les autres exposants.",
        "Éviter les cris, les disputes et les nuisances sonores.",
        "Ne pas utiliser de haut-parleurs ou de musique sans autorisation.",
        "Porter son badge pendant toute la durée du séminaire.",
        "Respecter les limites de l’espace attribué à chaque stand.",
      ],
    },
    {
      titre: "Article 5 : Installation et sécurité",
      points: [
        "Le nombre de gérants présents sur un stand est limité à 2 pour le petit stand et à 3 pour le grand stand.",
        "Respecter l’emplacement attribué par le comité d’organisation.",
        "Ne pas déplacer ou modifier les installations sans autorisation.",
        "Toute installation électrique ou tout appareil utilisé doit être préalablement autorisé.",
        "L’exposant est responsable de ses marchandises et de son matériel.",
      ],
    },
    {
      titre: "Article 6 : Sanctions",
      introduction: "Tout manquement au présent règlement peut entraîner :",
      points: [
        "Un avertissement ;",
        "Une suspension temporaire des ventes ;",
        "La fermeture du stand en cas de faute grave ou de récidive.",
      ],
      conclusion: "Aucun remboursement ne sera effectué en cas de sanction liée au non-respect du règlement.",
    },
  ],
};

export const TEXTE_ACCEPTATION_REGLEMENT =
  "J'ai lu le règlement intérieur des exposants et je m'engage à le respecter, ainsi que les personnes présentes sur " +
  "mon stand.";

// [À VALIDER] Consentement (v2 : offres avec logement, diplômes et second exposant), à valider par l'organisation comme
// celui du recensement CO ; le formulaire reste fermé (STANDS_OPEN=false) tant qu'il n'est pas validé.
export const VERSION_CONSENTEMENT = "2026-12-stands-v2";

export const TEXTE_CONSENTEMENT =
  "J'accepte que les informations de ce formulaire (dont le nom, les prénoms et le sexe des exposants), et le logo " +
  "s'il est envoyé, soient utilisées par l'organisation du séminaire An-Nour pour étudier ma demande de stand, me " +
  "contacter, organiser la restauration et le logement des exposants et préparer leurs badges et diplômes. Pour le " +
  "grand stand, je confirme que le second exposant est d'accord pour que ses informations soient transmises. Elles " +
  "ne sont pas transmises à des tiers et ne servent qu'à l'édition en cours.";
