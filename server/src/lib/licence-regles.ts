/**
 * Les règles des licences, sans base ni réseau.
 *
 * Un compte a des diagnostics : créer un dossier en prend un. Ils arrivent par
 * lots (une commande à l'unité confirmée, un mois d'abonnement, un geste de
 * Finalyn), et un lot peut avoir une échéance. Ce fichier dit ce qui est dû,
 * ce qui reste et dans quel ordre on le prend ; licence.ts lit et écrit la
 * base. Séparé pour être vérifiable (licence-regles.test.ts).
 */

/** Un abonnement se souscrit pour douze mois (conditions de vente). */
export const DUREE_ABONNEMENT_MOIS = 12;

/**
 * Ce que deviennent les diagnostics d'un mois d'abonnement non utilisés.
 *
 * true : ils restent disponibles jusqu'au terme de l'abonnement.
 * false : ils se perdent à la fin de leur mois.
 *
 * Les conditions de vente ne le disent pas. Le report est le choix le moins
 * dur pour le client ; c'est à Jack de trancher, et de l'écrire dans les
 * conditions. Le changer ne touche pas les lots déjà crédités.
 */
export const REPORT_JUSQU_AU_TERME = true;

/** Au-delà, un abonnement sans terme ne crédite plus de mois (garde-fou de boucle). */
const MOIS_MAX = 600;

/**
 * La même date, `n` mois plus tard, en UTC. Un 31 tombe sur le dernier jour
 * d'un mois plus court. Toujours comptée depuis le départ, jamais de proche en
 * proche : douze mois après un 31 janvier, on est encore un 31.
 */
export function ajouterMois(depart: Date, n: number): Date {
  const cible = new Date(Date.UTC(
    depart.getUTCFullYear(), depart.getUTCMonth() + n, 1,
    depart.getUTCHours(), depart.getUTCMinutes(), depart.getUTCSeconds(), depart.getUTCMilliseconds(),
  ));
  const dernierJour = new Date(Date.UTC(cible.getUTCFullYear(), cible.getUTCMonth() + 1, 0)).getUTCDate();
  cible.setUTCDate(Math.min(depart.getUTCDate(), dernierJour));
  return cible;
}

export interface AbonnementRegle {
  debut: Date;
  fin: Date | null;
  arreteLe: Date | null;
  /** Diagnostics par mois. null : sans limite. */
  parMois: number | null;
}

/** L'abonnement court-il à cette date ? */
export function abonnementEnCours(a: AbonnementRegle, maintenant: Date): boolean {
  if (a.debut > maintenant) return false;
  if (a.arreteLe && a.arreteLe <= maintenant) return false;
  return !a.fin || a.fin > maintenant;
}

/**
 * Les mois d'abonnement commencés à cette date, comptés depuis le début
 * (0 : le premier). Un mois qui commence après le terme ou après l'arrêt n'est
 * pas dû.
 */
export function moisEchus(a: AbonnementRegle, maintenant: Date): number[] {
  const mois: number[] = [];
  for (let k = 0; k < MOIS_MAX; k++) {
    const debutDuMois = ajouterMois(a.debut, k);
    if (debutDuMois > maintenant) break;
    if (a.fin && debutDuMois >= a.fin) break;
    if (a.arreteLe && debutDuMois >= a.arreteLe) break;
    mois.push(k);
  }
  return mois;
}

/** L'échéance du lot d'un mois d'abonnement. null : sans échéance. */
export function echeanceDuMois(a: AbonnementRegle, mois: number): Date | null {
  return REPORT_JUSQU_AU_TERME ? a.fin : ajouterMois(a.debut, mois + 1);
}

/** Le jour où le prochain mois sera crédité, s'il y en a un. */
export function prochainCredit(a: AbonnementRegle, maintenant: Date): Date | null {
  if (a.parMois === null || !abonnementEnCours(a, maintenant)) return null;
  const echus = moisEchus(a, maintenant);
  const prochain = ajouterMois(a.debut, echus.length);
  if (a.fin && prochain >= a.fin) return null;
  return prochain;
}

export interface LotRegle {
  restant: number;
  expireLe: Date | null;
  createdAt: Date;
}

/** Reste-t-il quelque chose à prendre dans ce lot, à cette date ? */
export function lotUtilisable(l: LotRegle, maintenant: Date): boolean {
  return l.restant > 0 && (!l.expireLe || l.expireLe > maintenant);
}

/** Le nombre de diagnostics disponibles dans ces lots. */
export function soldeDesLots(lots: LotRegle[], maintenant: Date): number {
  return lots.reduce((s, l) => s + (lotUtilisable(l, maintenant) ? l.restant : 0), 0);
}

/**
 * Dans quel ordre prendre : ce qui expire le plus tôt d'abord, ce qui n'expire
 * pas en dernier, et à échéance égale le plus ancien. Un diagnostic acheté à
 * l'unité ne part pas avant celui du mois qui se perdrait.
 */
export function ordreDeConsommation<T extends LotRegle>(lots: T[], maintenant: Date): T[] {
  const infini = Number.POSITIVE_INFINITY;
  return lots
    .filter((l) => lotUtilisable(l, maintenant))
    .sort((a, b) =>
      (a.expireLe?.getTime() ?? infini) - (b.expireLe?.getTime() ?? infini)
      || a.createdAt.getTime() - b.createdAt.getTime());
}
