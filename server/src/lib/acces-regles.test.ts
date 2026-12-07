import { describe, expect, it } from "vitest";
import { adressesDeLaListe, dansLaListe, doubleAuthEnPlace } from "./acces-regles";

describe("les listes d'adresses des réglages", () => {
  it("lit une liste séparée par des virgules, sans casse, sans vides ni doublons", () => {
    expect(adressesDeLaListe(" Demo@Diagly.ch , chloe@diagly.ch,,demo@diagly.ch ")).toEqual(["demo@diagly.ch", "chloe@diagly.ch"]);
    expect(adressesDeLaListe("")).toEqual([]);
    expect(adressesDeLaListe(" , ")).toEqual([]);
  });

  it("reconnaît une adresse quelle que soit sa casse", () => {
    expect(dansLaListe("demo@diagly.ch,chloe@diagly.ch", "Chloe@Diagly.ch ")).toBe(true);
    expect(dansLaListe("demo@diagly.ch", "demo@diagly.ch.exemple.ch")).toBe(false);
    expect(dansLaListe("demo@diagly.ch", "xdemo@diagly.ch")).toBe(false);
  });

  it("ne reconnaît personne dans une liste vide", () => {
    expect(dansLaListe("", "")).toBe(false);
    expect(dansLaListe("", "demo@diagly.ch")).toBe(false);
  });
});

describe("la double authentification", () => {
  const sans = { twoFactorEnabled: false, twoFactorMethod: null, twoFactorSecret: null };

  it("n'est pas en place sur un compte qui ne l'a pas activée", () => {
    expect(doubleAuthEnPlace(sans)).toBe(false);
    // Un secret posé par /2fa/setup sans confirmation du code : pas encore activée.
    expect(doubleAuthEnPlace({ ...sans, twoFactorSecret: "JBSWY3DPEHPK3PXP" })).toBe(false);
  });

  it("est en place avec une application ou avec l'e-mail", () => {
    expect(doubleAuthEnPlace({ twoFactorEnabled: true, twoFactorMethod: "TOTP", twoFactorSecret: "JBSWY3DPEHPK3PXP" })).toBe(true);
    expect(doubleAuthEnPlace({ twoFactorEnabled: true, twoFactorMethod: null, twoFactorSecret: "JBSWY3DPEHPK3PXP" })).toBe(true);
    expect(doubleAuthEnPlace({ twoFactorEnabled: true, twoFactorMethod: "EMAIL", twoFactorSecret: null })).toBe(true);
  });

  it("n'est pas en place si rien ne permet de vérifier un code", () => {
    expect(doubleAuthEnPlace({ twoFactorEnabled: true, twoFactorMethod: "TOTP", twoFactorSecret: null })).toBe(false);
    expect(doubleAuthEnPlace({ twoFactorEnabled: true, twoFactorMethod: null, twoFactorSecret: null })).toBe(false);
  });
});
