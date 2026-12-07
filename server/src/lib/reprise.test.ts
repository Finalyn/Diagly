import { describe, expect, it } from "vitest";
import { avecReprise, estConflitDEcriture } from "./reprise";

const conflitMariaDB = () => new Error(
  "Invalid `tx.lotDeDiagnostics.updateMany()` invocation\nConnectorError(ConnectorError { kind: QueryError(Server(MysqlError { code: 1020, message: \"Record has changed since last read in table 'lots_diagnostics'\", state: \"HY000\" })) })",
);

describe("conflit d'écriture", () => {
  it("reconnaît les conflits de la base et celui de Prisma", () => {
    expect(estConflitDEcriture(conflitMariaDB())).toBe(true);
    expect(estConflitDEcriture(new Error("Deadlock found when trying to get lock; try restarting transaction"))).toBe(true);
    expect(estConflitDEcriture(Object.assign(new Error("Transaction failed due to a write conflict"), { code: "P2034" }))).toBe(true);
  });

  it("ne prend pas une autre erreur pour un conflit", () => {
    expect(estConflitDEcriture(new Error("Plus de diagnostic disponible"))).toBe(false);
    expect(estConflitDEcriture(Object.assign(new Error("Unique constraint failed"), { code: "P2002" }))).toBe(false);
    expect(estConflitDEcriture(null)).toBe(false);
    expect(estConflitDEcriture("code: 1020")).toBe(false);
  });
});

describe("avecReprise", () => {
  it("rend le résultat sans rejouer quand tout va bien", async () => {
    let appels = 0;
    expect(await avecReprise(async () => { appels++; return "fait"; })).toBe("fait");
    expect(appels).toBe(1);
  });

  it("rejoue après un conflit, jusqu'à passer", async () => {
    let appels = 0;
    const resultat = await avecReprise(async () => {
      appels++;
      if (appels < 3) throw conflitMariaDB();
      return appels;
    });
    expect(resultat).toBe(3);
  });

  it("laisse remonter un refus métier dès le premier essai", async () => {
    let appels = 0;
    const refus = new Error("Plus de diagnostic disponible");
    await expect(avecReprise(async () => { appels++; throw refus; })).rejects.toBe(refus);
    expect(appels).toBe(1);
  });

  it("abandonne après le nombre d'essais prévu", async () => {
    let appels = 0;
    await expect(avecReprise(async () => { appels++; throw conflitMariaDB(); }, 3)).rejects.toThrow(/1020/);
    expect(appels).toBe(3);
  });
});
