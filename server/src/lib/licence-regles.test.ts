import { describe, expect, it } from "vitest";
import {
  REPORT_JUSQU_AU_TERME, abonnementEnCours, ajouterMois, echeanceDuMois, lotUtilisable, moisEchus,
  ordreDeConsommation, prochainCredit, soldeDesLots, type AbonnementRegle, type LotRegle,
} from "./licence-regles";

const jour = (iso: string) => new Date(`${iso}T09:00:00.000Z`);

describe("ajouterMois", () => {
  it("garde le jour du mois", () => {
    expect(ajouterMois(jour("2026-12-05"), 1)).toEqual(jour("2027-01-05"));
    expect(ajouterMois(jour("2026-12-05"), 12)).toEqual(jour("2027-12-05"));
  });

  it("tombe sur le dernier jour d'un mois plus court, sans dériver ensuite", () => {
    const depart = jour("2027-01-31");
    expect(ajouterMois(depart, 1)).toEqual(jour("2027-02-28"));
    expect(ajouterMois(depart, 2)).toEqual(jour("2027-03-31"));
    expect(ajouterMois(depart, 3)).toEqual(jour("2027-04-30"));
    expect(ajouterMois(jour("2028-01-31"), 1)).toEqual(jour("2028-02-29"));
  });
});

describe("abonnement", () => {
  const abonnement: AbonnementRegle = { debut: jour("2026-12-05"), fin: jour("2027-12-05"), arreteLe: null, parMois: 3 };

  it("crédite le premier mois le jour même, puis un mois à chaque date anniversaire", () => {
    expect(moisEchus(abonnement, jour("2026-12-05"))).toEqual([0]);
    expect(moisEchus(abonnement, jour("2027-01-04"))).toEqual([0]);
    expect(moisEchus(abonnement, jour("2027-01-05"))).toEqual([0, 1]);
    expect(moisEchus(abonnement, jour("2027-03-20"))).toEqual([0, 1, 2, 3]);
  });

  it("ne crédite rien avant le début", () => {
    expect(moisEchus(abonnement, jour("2026-12-04"))).toEqual([]);
    expect(abonnementEnCours(abonnement, jour("2026-12-04"))).toBe(false);
  });

  it("s'arrête à douze mois : le terme n'ouvre pas un treizième mois", () => {
    expect(moisEchus(abonnement, jour("2027-12-05"))).toHaveLength(12);
    expect(moisEchus(abonnement, jour("2029-06-01"))).toHaveLength(12);
    expect(abonnementEnCours(abonnement, jour("2027-12-04"))).toBe(true);
    expect(abonnementEnCours(abonnement, jour("2027-12-05"))).toBe(false);
  });

  it("ne crédite plus rien après un arrêt", () => {
    const arrete = { ...abonnement, arreteLe: jour("2027-02-10") };
    expect(moisEchus(arrete, jour("2027-08-01"))).toEqual([0, 1, 2]);
    expect(abonnementEnCours(arrete, jour("2027-02-11"))).toBe(false);
    expect(prochainCredit(arrete, jour("2027-02-11"))).toBeNull();
  });

  it("annonce le prochain crédit, sauf après le dernier mois", () => {
    expect(prochainCredit(abonnement, jour("2026-12-20"))).toEqual(jour("2027-01-05"));
    expect(prochainCredit(abonnement, jour("2027-11-20"))).toBeNull();
    expect(prochainCredit({ ...abonnement, parMois: null }, jour("2026-12-20"))).toBeNull();
  });

  it("crédite sans fin un abonnement sans terme", () => {
    const sansTerme = { ...abonnement, fin: null };
    expect(moisEchus(sansTerme, jour("2028-12-06"))).toHaveLength(25);
    expect(abonnementEnCours(sansTerme, jour("2040-01-01"))).toBe(true);
  });

  it("donne à chaque mois l'échéance que la règle de report prévoit", () => {
    const attendu = REPORT_JUSQU_AU_TERME ? jour("2027-12-05") : jour("2027-01-05");
    expect(echeanceDuMois(abonnement, 0)).toEqual(attendu);
  });
});

describe("lots", () => {
  const maintenant = jour("2027-03-01");
  const lot = (restant: number, expireLe: string | null, cree: string): LotRegle =>
    ({ restant, expireLe: expireLe ? jour(expireLe) : null, createdAt: jour(cree) });

  it("ne compte ni un lot vide ni un lot échu", () => {
    expect(lotUtilisable(lot(2, null, "2026-12-01"), maintenant)).toBe(true);
    expect(lotUtilisable(lot(0, null, "2026-12-01"), maintenant)).toBe(false);
    expect(lotUtilisable(lot(2, "2027-03-01", "2026-12-01"), maintenant)).toBe(false);
    expect(lotUtilisable(lot(2, "2027-03-02", "2026-12-01"), maintenant)).toBe(true);
  });

  it("additionne ce qui reste d'utilisable", () => {
    const lots = [lot(2, null, "2026-12-01"), lot(3, "2027-02-01", "2026-12-01"), lot(1, "2027-06-01", "2027-01-01"), lot(0, null, "2027-01-01")];
    expect(soldeDesLots(lots, maintenant)).toBe(3);
    expect(soldeDesLots([], maintenant)).toBe(0);
  });

  it("prend d'abord ce qui expire le plus tôt, l'unité sans échéance en dernier", () => {
    const sansEcheance = lot(5, null, "2026-11-01");
    const juin = lot(1, "2027-06-01", "2027-02-01");
    const avril = lot(1, "2027-04-01", "2027-02-15");
    const echu = lot(4, "2027-02-01", "2026-10-01");
    expect(ordreDeConsommation([sansEcheance, juin, avril, echu], maintenant)).toEqual([avril, juin, sansEcheance]);
  });

  it("à échéance égale, prend le plus ancien", () => {
    const ancien = lot(1, null, "2026-10-01");
    const recent = lot(1, null, "2027-01-01");
    expect(ordreDeConsommation([recent, ancien], maintenant)).toEqual([ancien, recent]);
  });
});
