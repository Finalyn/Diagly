/**
 * Qui, chez Finalyn, tient ce qui est commun à tous les comptes : l'annuaire
 * des prestataires, les commandes et les licences, l'adresse d'un diagnostic.
 *
 * Le rôle produit ADMIN, ou une adresse listée dans FINALYN_ADMINS.
 *
 * L'administration (routes/admin.ts) demande en plus la double
 * authentification : elle crédite des comptes, un mot de passe volé ne doit
 * pas suffire à l'ouvrir.
 *
 * Ces droits tiennent à une adresse e-mail, et l'inscription par mot de passe
 * ne vérifie pas qu'on la possède : une adresse listée ne s'inscrit donc pas
 * par mot de passe (adresseReservee, routes/auth.ts).
 */
import { adressesDeLaListe, dansLaListe, doubleAuthEnPlace } from "./acces-regles.js";
import { env } from "./env.js";
import { HttpError, forbidden } from "./http-error.js";
import { prisma } from "./prisma.js";

/** Le code que l'application lit pour proposer d'activer la double authentification. */
export const CODE_DOUBLE_AUTH_REQUISE = "DOUBLE_AUTH_REQUISE";

/** Les adresses de FINALYN_ADMINS, en minuscules. */
export function adressesAdmin(): string[] {
  return adressesDeLaListe(env.FINALYN_ADMINS);
}

/** Vrai pour un compte dont le rôle ou l'adresse en fait un administrateur Finalyn. */
export function estUnAdmin(u: { email: string; role: string }): boolean {
  return u.role === "ADMIN" || dansLaListe(env.FINALYN_ADMINS, u.email);
}

/** Vrai pour un compte listé dans COMPTES_SANS_LIMITE : il crée sans compter, sans être de Finalyn. */
export function estSansLimiteParReglage(u: { email: string }): boolean {
  return dansLaListe(env.COMPTES_SANS_LIMITE, u.email);
}

/**
 * Une adresse qui donne des droits par les réglages du serveur. Elle ne
 * s'inscrit pas par mot de passe : n'importe qui pourrait la prendre avant sa
 * vraie propriétaire. Son compte se crée par une connexion qui vérifie l'adresse.
 */
export function adresseReservee(email: string): boolean {
  return dansLaListe(env.FINALYN_ADMINS, email) || dansLaListe(env.COMPTES_SANS_LIMITE, email);
}

export async function estAdminFinalyn(userId: string): Promise<boolean> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, role: true } });
  return !!u && estUnAdmin(u);
}

/** Ce que l'application doit savoir pour montrer l'administration, ou dire ce qui lui manque. */
export async function accesAdministration(userId: string): Promise<{ admin: boolean; doubleAuth: boolean }> {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, role: true, twoFactorEnabled: true, twoFactorMethod: true, twoFactorSecret: true },
  });
  if (!u || !estUnAdmin(u)) return { admin: false, doubleAuth: false };
  return { admin: true, doubleAuth: doubleAuthEnPlace(u) };
}

/**
 * L'administration : un compte de Finalyn, et sa double authentification en
 * place. Lu en base à chaque requête : retirer le rôle, ou la double
 * authentification, ferme l'accès tout de suite, sans attendre la fin de la session.
 */
export async function exigerAdministration(userId: string): Promise<void> {
  const acces = await accesAdministration(userId);
  if (!acces.admin) throw forbidden("Cette page est réservée à Finalyn.");
  if (!acces.doubleAuth) {
    throw new HttpError(403, "Activez la double authentification de votre compte pour ouvrir l'administration.", { code: CODE_DOUBLE_AUTH_REQUISE });
  }
}
