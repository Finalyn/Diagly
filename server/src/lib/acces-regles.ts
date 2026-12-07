/**
 * Qui a droit à quoi, sans base ni réseau : les listes d'adresses des réglages
 * du serveur (FINALYN_ADMINS, COMPTES_SANS_LIMITE) et ce qu'il faut à un compte
 * pour ouvrir l'administration. Séparé pour être vérifiable (acces-regles.test.ts).
 */

/** Les adresses d'une liste séparée par des virgules : en minuscules, sans vides ni doublons. */
export function adressesDeLaListe(liste: string): string[] {
  return [...new Set(liste.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean))];
}

/** L'adresse est-elle dans la liste ? La casse et les espaces ne comptent pas. */
export function dansLaListe(liste: string, email: string): boolean {
  return adressesDeLaListe(liste).includes(email.trim().toLowerCase());
}

export interface DoubleAuthDuCompte {
  twoFactorEnabled: boolean;
  /** « TOTP » (application) ou « EMAIL » (code envoyé). null : compte activé avant l'e-mail. */
  twoFactorMethod: string | null;
  twoFactorSecret: string | null;
}

/**
 * La double authentification est-elle vraiment en place ? Activée, et avec de
 * quoi vérifier un code : un secret d'application, ou la méthode par e-mail.
 * Un compte « activé » sans secret ni e-mail ne demanderait aucun code.
 */
export function doubleAuthEnPlace(u: DoubleAuthDuCompte): boolean {
  return u.twoFactorEnabled && (u.twoFactorMethod === "EMAIL" || !!u.twoFactorSecret);
}
