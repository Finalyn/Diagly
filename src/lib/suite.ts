/**
 * Où revenir après la connexion ou l'inscription.
 *
 * Qui veut commander sans être connecté passe par la création de compte, puis
 * doit retrouver sa commande telle qu'il l'avait choisie (Commander.tsx). Le
 * chemin est gardé dans l'onglet (sessionStorage) : il survit ainsi à l'aller
 * et retour chez Google ou Apple, et disparaît avec l'onglet.
 *
 * Seule la page de commande peut être une suite : ce qu'on relit ici décide
 * d'une redirection, il ne doit jamais pouvoir mener ailleurs.
 */
const CLE = 'diagly.suite'
const PERMIS = /^\/commander(\?[\w=&%.-]*)?$/

/** Note la page de commande à rouvrir une fois connecté. */
export function noterLaSuite(chemin: string): void {
  try { if (PERMIS.test(chemin)) sessionStorage.setItem(CLE, chemin) } catch { /* stockage refusé : on ira au tableau de bord */ }
}

/** La page à rouvrir, s'il y en a une ; elle n'est rendue qu'une fois. */
export function prendreLaSuite(): string | null {
  try {
    const chemin = sessionStorage.getItem(CLE)
    sessionStorage.removeItem(CLE)
    return chemin && PERMIS.test(chemin) ? chemin : null
  } catch {
    return null
  }
}
