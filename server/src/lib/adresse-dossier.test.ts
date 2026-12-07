import { describe, expect, it } from "vitest";
import { champsVerrouillesTouches } from "./adresse-dossier";

const dossier = { address: "Avenue de la Gare 10", postalCode: "1003", city: "Lausanne", canton: "VD" };

describe("adresse d'un diagnostic", () => {
  it("laisse passer une modification qui ne touche pas à l'adresse", () => {
    expect(champsVerrouillesTouches(dossier, {})).toEqual([]);
    // Le formulaire renvoie toute la fiche : la même adresse n'est pas un changement.
    expect(champsVerrouillesTouches(dossier, { ...dossier })).toEqual([]);
  });

  it("refuse de changer la rue, le NPA, la localité ou le canton", () => {
    expect(champsVerrouillesTouches(dossier, { address: "Rue du Lac 4" })).toEqual(["address"]);
    expect(champsVerrouillesTouches(dossier, { postalCode: "1800", city: "Vevey" })).toEqual(["postalCode", "city"]);
    expect(champsVerrouillesTouches(dossier, { canton: "GE" })).toEqual(["canton"]);
    expect(champsVerrouillesTouches(dossier, { address: "Avenue de la Gare 12" })).toEqual(["address"]);
  });

  it("refuse de vider un champ rempli", () => {
    expect(champsVerrouillesTouches(dossier, { address: "" })).toEqual(["address"]);
    expect(champsVerrouillesTouches(dossier, { postalCode: null })).toEqual(["postalCode"]);
  });

  it("laisse corriger la casse, un accent, une espace ou la ponctuation", () => {
    expect(champsVerrouillesTouches(dossier, { address: "avenue de la gare  10" })).toEqual([]);
    expect(champsVerrouillesTouches({ ...dossier, city: "Geneve" }, { city: "Genève" })).toEqual([]);
    expect(champsVerrouillesTouches({ ...dossier, address: "Av. de la Gare, 10" }, { address: "Av de la Gare 10" })).toEqual([]);
  });

  it("laisse compléter un dossier né sans adresse, canton compris", () => {
    const sansAdresse = { address: "", postalCode: null, city: "", canton: "VD" };
    expect(champsVerrouillesTouches(sansAdresse, { address: "Rue du Rhône 8", postalCode: "1204", city: "Genève", canton: "GE" })).toEqual([]);
  });

  it("laisse remplir un champ encore vide, sans rouvrir les autres", () => {
    const sansNpa = { ...dossier, postalCode: null };
    expect(champsVerrouillesTouches(sansNpa, { postalCode: "1003" })).toEqual([]);
    expect(champsVerrouillesTouches(sansNpa, { postalCode: "1003", city: "Renens" })).toEqual(["city"]);
    // Le canton, posé d'office, ne se change plus une fois la rue connue.
    expect(champsVerrouillesTouches(sansNpa, { canton: "GE" })).toEqual(["canton"]);
  });
});
