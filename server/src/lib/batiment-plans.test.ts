import { describe, it, expect } from "vitest";
import { consigneBatiment, presentationApercu, texteDuBatiment, validerBatiment, type PageApercu } from "./batiment-plans.js";
import { consigneAnalyse, validerAnalyse, type PageEnvoyee } from "./analyse-plans.js";

const APERCU: PageApercu = { repere: "F1 p. 2", nom: "Jeu.pdf", largeurImage: 1600, hauteurImage: 1131, largeurPt: 1190.55, hauteurPt: 841.89, textes: "12% 40% R.: 1935\n50% 52% 120×130" };

const REPONSE = {
  resume: "Immeuble de 4 niveaux, deux angles arrondis côté rue.",
  niveaux: [{ nom: "Sous-sol", altitude: -3, hauteur: 3 }, { nom: "Rez", altitude: "0,00", hauteur: 2.9 }, { nom: "" }],
  corps: [{ nom: "Bâtiment principal" }, { nom: "Dépôt", description: "annexe au nord", altitude: "-0,86", sommet: 2.56 }],
  angles: [
    { position: "sud-ouest", forme: "Arrondi", rayon: "1,935", aGaucheDe: "sud", aDroiteDe: "ouest" },
    { position: "nord-est", forme: "vif", rayon: 4, aGaucheDe: "nord", aDroiteDe: "est" },
    { position: "nord-ouest", forme: "ovale" },
  ],
  facades: [{ nom: "sud", feuille: "F1 p. 12", longueur: 13.22, hauteur: 11.85, description: "Façade sur rue — balcons" }],
  ouvertures: [{ facade: "sud", niveau: "1er", nombre: 2, genre: "porte-fenêtre", cotes: "1.20 × 2.20" }, { facade: "sud", nombre: -1 }],
  balcons: [{ facade: "sud", niveau: "1er", gardeCorps: 8.18 }],
  gardeCorps: [{ ou: "terrasse du sous-sol", nombre: 1, longueur: 16.65 }],
  descentes: [{ ou: "angle nord-est", nombre: 2, longueur: 8.85 }],
  escalier: "Cage fermée au centre, sur 4 niveaux.",
  toiture: "Plate, acrotère, débord de 90 cm.",
  aVerifier: ["La façade ouest ne montre pas la fenêtre du réduit."],
};

describe("la lecture d'ensemble", () => {
  it("présente chaque feuille avec son texte vectoriel", () => {
    expect(presentationApercu(APERCU)).toMatch(/^Feuille F1 p\. 2 \(Jeu\.pdf\) : PDF, feuille de 420 × 297 mm\.\nTexte vectoriel/);
    expect(presentationApercu({ ...APERCU, textes: null, largeurPt: null, hauteurPt: null })).toBe("Feuille F1 p. 2 (Jeu.pdf) : image (photo ou scan).");
  });

  it("demande de comprendre le bâtiment en 3D et de situer chaque angle à gauche ou à droite des élévations", () => {
    const c = consigneBatiment([APERCU]);
    expect(c).toMatch(/COMPRENDRE LE BÂTIMENT EN TROIS DIMENSIONS/);
    expect(c).toMatch(/"aGaucheDe"/);
    expect(c).toMatch(/Feuilles envoyées : F1 p\. 2\./);
  });

  it("valide la réponse avec tolérance : nombres écrits en texte, formes en clair, entrées vides écartées", () => {
    const b = validerBatiment(REPONSE)!;
    expect(b.niveaux).toEqual([{ nom: "Sous-sol", altitude: -3, hauteur: 3 }, { nom: "Rez", altitude: 0, hauteur: 2.9 }]);
    expect(b.angles).toEqual([
      { position: "sud-ouest", forme: "arrondi", rayon: 1.935, aGaucheDe: "sud", aDroiteDe: "ouest" },
      { position: "nord-est", forme: "vif", rayon: null, aGaucheDe: "nord", aDroiteDe: "est" },
    ]);
    expect(b.ouvertures).toHaveLength(1);
    expect(b.facades[0].description).toBe("Façade sur rue, balcons");
    expect(b.descentes).toEqual([{ ou: "angle nord-est", nombre: 2, longueur: 8.85 }]);
    expect(b.corps).toEqual([
      { nom: "Bâtiment principal", description: null, altitude: null, sommet: null },
      { nom: "Dépôt", description: "annexe au nord", altitude: -0.86, sommet: 2.56 },
    ]);
  });

  it("rend null une réponse qui ne décrit rien", () => {
    expect(validerBatiment({ remarques: "rien" })).toBeNull();
    expect(validerBatiment([1, 2])).toBeNull();
  });

  it("rédige la lecture pour les lots, angle par angle", () => {
    const t = texteDuBatiment(validerBatiment(REPONSE)!);
    expect(t).toMatch(/- sud-ouest : arrondi, rayon 1,935 m ; apparaît à gauche de l'élévation « sud », à droite de l'élévation « ouest »\./);
    expect(t).toMatch(/- sud, 1er : 2 porte-fenêtres 1\.20 × 2\.20\./);
    expect(t).toMatch(/Balcons : façade sud, 1er, garde-corps 8,18 m\./);
    expect(t).toMatch(/Corps : Bâtiment principal ; Dépôt \(annexe au nord\) \[sol à -0\.86, haut à 2\.56\]\./);
    expect(t).toMatch(/À vérifier : La façade ouest/);
  });
});

describe("les lots, en cohérence avec la lecture d'ensemble", () => {
  const PAGE: PageEnvoyee = { numero: 1, largeurImage: 2296, hauteurImage: 1623, largeurPt: 1190.55, hauteurPt: 841.89 };

  it("donnent la lecture au modèle quand elle existe, et rien sinon", () => {
    const avec = consigneAnalyse([PAGE], [], texteDuBatiment(validerBatiment(REPONSE)!));
    expect(avec).toMatch(/LE BÂTIMENT, LU SUR TOUT LE JEU DE PLANS/);
    expect(avec).toMatch(/EN COHÉRENCE avec cette lecture/);
    expect(consigneAnalyse([PAGE], [])).not.toMatch(/LU SUR TOUT LE JEU/);
  });

  it("acceptent les garde-corps et les descentes, tracés en longueur", () => {
    const a = validerAnalyse({ pages: [{ page: 1, type: "plan_etage", zones: [
      { type: "garde_corps", libelle: "Garde-corps du balcon, 1er, front", mesure: "longueur", points: [[100, 100], [400, 100]], confiance: "haute" },
      { type: "descente", libelle: "Descente EP", mesure: "longueur", points: [[500, 100], [500, 900]], confiance: "moyenne" },
    ] }] }, [PAGE], [])!;
    expect(a.zones.map((z) => [z.type, z.mesure])).toEqual([["garde_corps", "longueur"], ["descente", "longueur"]]);
  });
});

describe("les feuilles sans rien à métrer", () => {
  it("lit les feuilles écartées par la lecture d'ensemble, avec leur raison", () => {
    const b = validerBatiment({ ...REPONSE, ecartees: [{ feuille: "F1 p. 6", raison: "plan de situation" }, { raison: "sans feuille" }] })!;
    expect(b.ecartees).toEqual([{ feuille: "F1 p. 6", raison: "plan de situation" }]);
    expect(consigneBatiment([APERCU])).toMatch(/"ecartees" : les feuilles qui n'ont RIEN à métrer/);
  });

  it("ne garde ni zone, ni repère, ni cote sur un plan de situation", () => {
    const PAGE2: PageEnvoyee = { numero: 2, largeurImage: 2296, hauteurImage: 1623, largeurPt: 1190.55, hauteurPt: 841.89 };
    const PAGE1: PageEnvoyee = { ...PAGE2, numero: 1 };
    const a = validerAnalyse({ pages: [
      { page: 1, type: "situation", cote: { texte: "12.40", longueurM: 12.4, p1: [400, 1200], p2: [1090, 1200] }, zones: [{ type: "emprise", points: [[10, 10], [300, 10], [300, 300]], mesure: "surface" }], elements: [{ categorie: "fenetre", point: [50, 50] }] },
      { page: 2, type: "plan_etage", zones: [{ type: "piece", libelle: "Séjour", points: [[10, 10], [300, 10], [300, 300]], mesure: "surface" }] },
    ] }, [PAGE1, PAGE2], [])!;
    expect(a.zones.map((z) => z.page)).toEqual([2]);
    expect(a.elements).toEqual([]);
    expect(a.pages[0].cote).toBeNull();
    expect(a.ecartees.map((e) => e.raison)).toContain("1 zone sur un plan de situation, qui n'a rien à métrer");
  });
});
