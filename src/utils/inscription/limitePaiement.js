/** Date limite de paiement renvoyée par l'API (`paiement_limite_at`) : « 20/12/2026 à 14 h 05 » ; "" si absente. */
export const formaterLimite = (valeur) => {
  const date = valeur ? new Date(valeur) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  const jour = date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
  return `${jour} à ${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
};
