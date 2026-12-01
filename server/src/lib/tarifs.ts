/**
 * Les tarifs des commandes passées sur le site.
 *
 * Ils sont affichés par la page Offres (src/pages/marketing/accueil/contenu.ts :
 * PRIX_DIAGNOSTIC et PRIX_ABONNEMENT). Le serveur a sa propre copie : le prix
 * d'une commande ne doit pas dépendre de ce qu'envoie le navigateur. Les deux
 * listes doivent rester identiques ; tarifs.test.ts le vérifie.
 */

/** Le prix d'un diagnostic acheté à l'unité, en CHF. */
export const PRIX_DIAGNOSTIC = 300;

/**
 * L'abonnement Pro : le prix du diagnostic, en CHF, selon le nombre de
 * diagnostics par mois (rang 0 : 1 par mois). Au-delà, l'offre est sur devis.
 */
export const PRIX_ABONNEMENT = [280, 255, 230, 205, 180, 175, 170, 165, 160];

/** Le plus grand nombre de diagnostics qu'une commande à l'unité peut porter. */
export const MAX_UNITES = 20;

export type Offre = "UNITE" | "PRO";

/**
 * Le prix d'un diagnostic pour une commande, ou null si elle sort de ce qui se
 * commande en ligne (quantité hors bornes, abonnement à partir du seuil de devis).
 */
export function prixUnitaire(offre: Offre, quantite: number): number | null {
  if (!Number.isInteger(quantite) || quantite < 1) return null;
  if (offre === "UNITE") return quantite <= MAX_UNITES ? PRIX_DIAGNOSTIC : null;
  return PRIX_ABONNEMENT[quantite - 1] ?? null;
}

/** « 1'230 CHF » : un montant, à la suisse. */
export function francs(n: number): string {
  return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "’")} CHF`;
}

/** Ce qui est commandé, en une ligne : « 3 diagnostics par mois, abonnement Pro ». */
export function libelleCommande(offre: Offre, quantite: number): string {
  const diag = quantite > 1 ? "diagnostics" : "diagnostic";
  return offre === "PRO" ? `Abonnement Pro, ${quantite} ${diag} par mois` : `${quantite} ${diag} à l’unité`;
}
