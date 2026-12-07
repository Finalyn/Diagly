/**
 * Les licences : combien de diagnostics un compte peut encore créer.
 *
 * Créer un diagnostic (un dossier, un bâtiment) en prend un sur le compte ;
 * sans diagnostic disponible, la création est refusée. Le compte, c'est la
 * personne, ou toute son organisation : les diagnostics d'un membre servent à
 * tous, comme ses dossiers se partagent (org-context.ts).
 *
 * Les diagnostics arrivent par lots : une commande à l'unité confirmée par
 * Finalyn, un mois d'abonnement, ou un geste de Finalyn (routes/admin.ts).
 * Un abonnement sans limite, un compte de Finalyn, ou un compte listé dans
 * COMPTES_SANS_LIMITE (démonstration, équipe) ne compte rien.
 *
 * Supprimer un dossier ne rend pas son diagnostic : sinon un seul suffirait à
 * tout faire, en supprimant après chaque rapport. Le support rend à la main ce
 * qui a été créé par erreur.
 *
 * Les règles (échéances, ordre de consommation) sont dans licence-regles.ts.
 */
import { Prisma } from "@prisma/client";
import { estSansLimiteParReglage, estUnAdmin } from "./admin-finalyn.js";
import { HttpError } from "./http-error.js";
import {
  abonnementEnCours, echeanceDuMois, moisEchus, ordreDeConsommation, prochainCredit, soldeDesLots,
} from "./licence-regles.js";
import { getOrgContext } from "./org-context.js";
import { prisma } from "./prisma.js";

/** Le code que l'application lit pour proposer de commander plutôt qu'afficher une erreur. */
export const CODE_LICENCE_EPUISEE = "LICENCE_EPUISEE";

/** 402 : le compte n'a plus de diagnostic disponible. */
export function licenceEpuisee(): HttpError {
  return new HttpError(402, "Votre compte n'a plus de diagnostic disponible.", { code: CODE_LICENCE_EPUISEE });
}

/** Les personnes dont les diagnostics forment le compte : la personne, ou les membres de son organisation. */
export async function titulairesDuCompte(userId: string): Promise<string[]> {
  const ctx = await getOrgContext(userId);
  if (!ctx.organizationId) return [userId];
  const membres = await prisma.user.findMany({ where: { organizationId: ctx.organizationId }, select: { id: true } });
  const ids = membres.map((m) => m.id);
  return ids.includes(userId) ? ids : [userId, ...ids];
}

/**
 * Crédite les mois d'abonnement commencés et pas encore crédités.
 *
 * Fait à la lecture du solde plutôt que par une tâche planifiée : rien à
 * surveiller, et un serveur arrêté le jour de l'échéance ne fait perdre aucun
 * mois. L'unicité (abonnement, mois) empêche le double crédit quand deux
 * requêtes arrivent ensemble.
 */
export async function crediterLesMoisEchus(titulaires: string[], maintenant: Date): Promise<void> {
  const abonnements = await prisma.abonnement.findMany({ where: { userId: { in: titulaires }, parMois: { not: null } } });
  if (abonnements.length === 0) return;
  const faits = await prisma.lotDeDiagnostics.findMany({
    where: { abonnementId: { in: abonnements.map((a) => a.id) } },
    select: { abonnementId: true, mois: true },
  });
  const dejaCredite = new Set(faits.map((l) => `${l.abonnementId}:${l.mois}`));
  for (const a of abonnements) {
    for (const mois of moisEchus(a, maintenant)) {
      if (dejaCredite.has(`${a.id}:${mois}`)) continue;
      try {
        await prisma.lotDeDiagnostics.create({
          data: {
            userId: a.userId, quantite: a.parMois!, restant: a.parMois!, origine: "ABONNEMENT",
            abonnementId: a.id, commandeId: a.commandeId, mois, expireLe: echeanceDuMois(a, mois),
          },
        });
      } catch (e) {
        // Une autre requête vient de créditer ce mois : c'est fait, on passe.
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
      }
    }
  }
}

/** Ce qu'il faut savoir d'un compte avant de lui laisser créer un diagnostic. */
export interface AccesAuxDiagnostics {
  titulaires: string[];
  /** Compte de Finalyn, compte sans limite par réglage, ou abonnement sans limite en cours. */
  illimite: boolean;
  /** Un des titulaires est un administrateur Finalyn. */
  interne: boolean;
  /** Un des titulaires est listé dans COMPTES_SANS_LIMITE (démonstration, équipe). */
  offert: boolean;
}

export async function accesAuxDiagnostics(userId: string, maintenant = new Date()): Promise<AccesAuxDiagnostics> {
  const titulaires = await titulairesDuCompte(userId);
  await crediterLesMoisEchus(titulaires, maintenant);
  const [personnes, sansLimite] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: titulaires } }, select: { email: true, role: true } }),
    prisma.abonnement.findMany({ where: { userId: { in: titulaires }, parMois: null } }),
  ]);
  const interne = personnes.some(estUnAdmin);
  const offert = personnes.some(estSansLimiteParReglage);
  return {
    titulaires, interne, offert,
    illimite: interne || offert || sansLimite.some((a) => abonnementEnCours(a, maintenant)),
  };
}

/** Le nombre de diagnostics disponibles sur le compte, les mois échus crédités. */
export async function soldeDuCompte(titulaires: string[], maintenant = new Date()): Promise<number> {
  const lots = await prisma.lotDeDiagnostics.findMany({
    where: { userId: { in: titulaires }, restant: { gt: 0 } },
    select: { restant: true, expireLe: true, createdAt: true },
  });
  return soldeDesLots(lots, maintenant);
}

/**
 * Refuse (402) si le compte ne peut pas créer `combien` diagnostics. Sert aux
 * lectures par l'IA qui préparent une création : elles coûtent, et ne doivent
 * pas tourner pour un dossier qui ne pourra pas naître.
 */
export async function exigerDesDiagnostics(userId: string, combien = 1): Promise<void> {
  const acces = await accesAuxDiagnostics(userId);
  if (acces.illimite) return;
  if ((await soldeDuCompte(acces.titulaires)) < combien) throw licenceEpuisee();
}

/**
 * Prend un diagnostic sur le compte, dans la transaction qui crée le dossier :
 * si la création échoue, rien n'est pris. Rend le lot débité.
 *
 * Le retrait est conditionnel (« tant qu'il en reste ») : deux créations
 * lancées ensemble sur le dernier diagnostic n'en obtiennent qu'un.
 */
export async function debiterUnDiagnostic(tx: Prisma.TransactionClient, titulaires: string[], maintenant = new Date()): Promise<string> {
  const lots = await tx.lotDeDiagnostics.findMany({
    where: { userId: { in: titulaires }, restant: { gt: 0 } },
    select: { id: true, restant: true, expireLe: true, createdAt: true },
  });
  for (const lot of ordreDeConsommation(lots, maintenant)) {
    const pris = await tx.lotDeDiagnostics.updateMany({
      where: { id: lot.id, restant: { gt: 0 } },
      data: { restant: { decrement: 1 } },
    });
    if (pris.count === 1) return lot.id;
  }
  throw licenceEpuisee();
}

/** L'adresse d'un dossier en une ligne, pour le décompte. */
export function adresseEnLigne(p: { address: string; postalCode: string | null; city: string }): string {
  return [p.address, [p.postalCode, p.city].filter(Boolean).join(" ")].map((s) => s.trim()).filter(Boolean).join(", ");
}

// ------------------------------------------------------------------ lecture

export interface LotLu {
  id: string;
  origine: string;
  quantite: number;
  restant: number;
  expireLe: Date | null;
  /** Vrai si ce qui reste ne compte plus : échéance passée. */
  expire: boolean;
  /** Le mois d'abonnement couvert (0 : le premier). */
  mois: number | null;
  note: string | null;
  /** La référence de la commande d'où vient le lot. */
  reference: string | null;
  createdAt: Date;
}

export interface AbonnementLu {
  id: string;
  /** null : sans limite. */
  parMois: number | null;
  debut: Date;
  fin: Date | null;
  arreteLe: Date | null;
  enCours: boolean;
  /** Quand le prochain mois sera crédité. */
  prochainCredit: Date | null;
  note: string | null;
}

export interface EtatLicence {
  /** Sans limite : rien n'est compté. */
  illimite: boolean;
  /** Diagnostics disponibles. Sans objet si `illimite`. */
  solde: number;
  peutCreer: boolean;
  /** Le compte est celui d'une organisation : ses diagnostics servent à tous ses membres. */
  partage: boolean;
  abonnements: AbonnementLu[];
  lots: LotLu[];
  /** Les commandes reçues, pas encore confirmées par Finalyn. */
  commandesEnAttente: { reference: string; offre: string; quantite: number; createdAt: Date }[];
  /** Les derniers diagnostics créés, du plus récent au plus ancien. */
  decomptes: { projectId: string; nom: string; adresse: string; createdAt: Date; auteur: string | null }[];
}

export async function etatDeLaLicence(userId: string, maintenant = new Date()): Promise<EtatLicence> {
  const acces = await accesAuxDiagnostics(userId, maintenant);
  const { titulaires } = acces;
  const [lots, abonnements, enAttente, decomptes] = await Promise.all([
    prisma.lotDeDiagnostics.findMany({ where: { userId: { in: titulaires } }, orderBy: { createdAt: "desc" }, take: 60 }),
    prisma.abonnement.findMany({ where: { userId: { in: titulaires } }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.commande.findMany({
      where: { userId: { in: titulaires }, statut: "RECUE" },
      orderBy: { createdAt: "desc" }, take: 12,
      select: { reference: true, offre: true, quantite: true, createdAt: true },
    }),
    prisma.diagnosticDecompte.findMany({ where: { userId: { in: titulaires } }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);

  const idsCommandes = [...new Set(lots.map((l) => l.commandeId).filter((x): x is string => !!x))];
  const idsAuteurs = [...new Set(decomptes.map((d) => d.userId))];
  const [commandes, auteurs] = await Promise.all([
    idsCommandes.length
      ? prisma.commande.findMany({ where: { id: { in: idsCommandes } }, select: { id: true, reference: true } })
      : [],
    idsAuteurs.length
      ? prisma.user.findMany({ where: { id: { in: idsAuteurs } }, select: { id: true, firstName: true, lastName: true, email: true } })
      : [],
  ]);
  const reference = new Map(commandes.map((c) => [c.id, c.reference]));
  const nom = new Map(auteurs.map((u) => [u.id, [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email]));

  // Le solde se compte sur tous les lots, pas sur les soixante derniers affichés.
  const solde = await soldeDuCompte(titulaires, maintenant);

  return {
    illimite: acces.illimite,
    solde,
    peutCreer: acces.illimite || solde > 0,
    partage: titulaires.length > 1,
    abonnements: abonnements.map((a) => ({
      id: a.id, parMois: a.parMois, debut: a.debut, fin: a.fin, arreteLe: a.arreteLe,
      enCours: abonnementEnCours(a, maintenant), prochainCredit: prochainCredit(a, maintenant), note: a.note,
    })),
    lots: lots.map((l) => ({
      id: l.id, origine: l.origine, quantite: l.quantite, restant: l.restant, expireLe: l.expireLe,
      expire: !!l.expireLe && l.expireLe <= maintenant, mois: l.mois, note: l.note,
      reference: l.commandeId ? reference.get(l.commandeId) ?? null : null, createdAt: l.createdAt,
    })),
    commandesEnAttente: enAttente,
    decomptes: decomptes.map((d) => ({
      projectId: d.projectId, nom: d.nom, adresse: d.adresse, createdAt: d.createdAt, auteur: nom.get(d.userId) ?? null,
    })),
  };
}
