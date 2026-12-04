import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_UNITES, PRIX_ABONNEMENT, PRIX_DIAGNOSTIC, francs, libelleCommande, prixUnitaire } from "./tarifs";

describe("tarifs des commandes", () => {
  it("suit les prix affichés par la page Offres", () => {
    const site = readFileSync(new URL("../../../src/pages/marketing/accueil/contenu.ts", import.meta.url), "utf8");
    const unite = /export const PRIX_DIAGNOSTIC = (\d+)/.exec(site);
    const abonnement = /export const PRIX_ABONNEMENT = \[([\d,\s]+)\]/.exec(site);
    expect(Number(unite?.[1])).toBe(PRIX_DIAGNOSTIC);
    expect(abonnement?.[1].split(",").map((x) => Number(x.trim()))).toEqual(PRIX_ABONNEMENT);
  });

  it("donne le prix d'un diagnostic selon l'offre et la quantité", () => {
    expect(prixUnitaire("UNITE", 1)).toBe(400);
    expect(prixUnitaire("UNITE", MAX_UNITES)).toBe(400);
    expect(prixUnitaire("PRO", 1)).toBe(375);
    expect(prixUnitaire("PRO", 9)).toBe(215);
  });

  it("refuse ce qui ne se commande pas en ligne", () => {
    expect(prixUnitaire("PRO", 10)).toBeNull();
    expect(prixUnitaire("UNITE", MAX_UNITES + 1)).toBeNull();
    expect(prixUnitaire("UNITE", 0)).toBeNull();
    expect(prixUnitaire("PRO", 1.5)).toBeNull();
  });

  it("écrit les montants et les libellés", () => {
    expect(francs(300)).toBe("300 CHF");
    expect(francs(1230)).toBe("1’230 CHF");
    expect(libelleCommande("UNITE", 1)).toBe("1 diagnostic à l’unité");
    expect(libelleCommande("PRO", 3)).toBe("Abonnement Pro, 3 diagnostics par mois");
  });
});
