/**
 * Rejouer une transaction qui a perdu une course.
 *
 * Deux requêtes qui touchent la même ligne au même instant (deux créations de
 * diagnostic sur le dernier lot d'un compte, deux clics sur « Confirmer ») ne
 * passent pas toutes les deux : la base en laisse une finir et rend à l'autre
 * une erreur de conflit. Selon la version de MariaDB et son réglage, c'est
 * « Record has changed since last read » (1020), un interblocage (1213) ou,
 * vu par Prisma, P2034. Aucune n'est une panne : rejouée, la transaction lit
 * l'état que la première a laissé et répond ce qu'il faut (un refus net, le
 * plus souvent). Sans reprise, la perdante répondait 500.
 */

/** Vrai pour un conflit d'écriture entre deux transactions, que l'essai suivant résout. */
export function estConflitDEcriture(e: unknown): boolean {
  if ((e as { code?: unknown } | null | undefined)?.code === "P2034") return true;
  const message = e instanceof Error ? e.message : "";
  return /Record has changed since last read|code: 1020\b|Deadlock found|code: 1213\b/.test(message);
}

const attendre = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Lance `geste`, et le relance s'il échoue sur un conflit d'écriture.
 * Toute autre erreur (un refus métier, une vraie panne) remonte telle quelle,
 * dès le premier essai.
 */
export async function avecReprise<T>(geste: () => Promise<T>, essais = 5): Promise<T> {
  for (let essai = 1; ; essai++) {
    try {
      return await geste();
    } catch (e) {
      if (essai >= essais || !estConflitDEcriture(e)) throw e;
      // Une attente courte et inégale : les perdantes ne repartent pas ensemble.
      await attendre(10 * essai + Math.random() * 30);
    }
  }
}
