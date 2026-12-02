import { describe, it, expect } from "vitest";
import {
  consigneAnalyse, dimensionsImage, presentationDePage, seRecoupe, tientDansLeModele, validerAnalyse, MAX_REPERES, MAX_ZONES,
  type PageEnvoyee,
} from "./analyse-plans.js";

const PAGE: PageEnvoyee = { numero: 1, largeurImage: 2296, hauteurImage: 1623, largeurPt: 1190.55, hauteurPt: 841.89 };
const RELEVE = ["crepi", "fenetres"];

const zone = (extra: Record<string, unknown> = {}) => ({
  type: "fenetre", libelle: "Fenêtre rez, 1re", orientation: "Sud", mesure: "surface",
  points: [[100, 100], [160, 100], [160, 170], [100, 170]], releveId: "fenetres", confiance: "haute",
  valeurCotee: 1.68, cotes: "1.20 × 1.40", remarque: null, ...extra,
});

const reponse = (zones: unknown[], page: Record<string, unknown> = {}) => ({
  pages: [{
    page: 1, type: "elevation", titre: "Façade sud", orientation: "Sud", echelle: "1 : 100", echelleOu: "cartouche",
    cote: { texte: "12.40", longueurM: 12.4, p1: [400, 1200], p2: [1090, 1200] }, zones, remarque: null, ...page,
  }],
  remarques: "Pas de coupe.",
});

describe("une analyse valide", () => {
  const a = validerAnalyse(reponse([zone(), zone({ type: "facade", libelle: "Façade sud", releveId: "crepi", points: [[50, 50], [1000, 50], [1000, 900], [50, 900]], valeurCotee: 96.72 })]), [PAGE], RELEVE)!;

  it("garde la page, son échelle ramenée à « 1:100 » et sa cote de contrôle", () => {
    expect(a.pages).toEqual([{
      page: 1, type: "elevation", feuille: null, titre: "Façade sud", niveau: null, etagesIdentiques: null,
      orientation: "sud", echelle: "1:100", echelleOu: "cartouche",
      cote: { texte: "12.40", longueurM: 12.4, p1: [400, 1200], p2: [1090, 1200] }, remarque: null,
    }]);
    expect(a.remarques).toBe("Pas de coupe.");
  });

  it("garde les zones avec leur page, leurs points et leur ouvrage", () => {
    expect(a.ecartees).toEqual([]);
    expect(a.zones).toHaveLength(2);
    expect(a.zones[0]).toEqual({
      page: 1, type: "fenetre", libelle: "Fenêtre rez, 1re", orientation: "sud", mesure: "surface",
      points: [[100, 100], [160, 100], [160, 170], [100, 170]], releveId: "fenetres", confiance: "haute",
      valeurCotee: 1.68, cotes: "1.20 × 1.40", developpement: null, remarque: null,
    });
    expect(a.zones[1].releveId).toBe("crepi");
  });
});

describe("les parties courbes", () => {
  it("garde le développement d'un angle arrondi et de ses fenêtres", () => {
    const a = validerAnalyse(reponse([
      zone({ type: "facade", libelle: "Angle arrondi, à gauche de la façade sud", points: [[50, 50], [300, 50], [300, 900], [50, 900]], developpement: 1.57 }),
      zone({ developpement: "1,57" }),
    ]), [PAGE], RELEVE)!;
    expect(a.zones.map((z) => z.developpement)).toEqual([1.57, 1.57]);
  });

  it("ramène un développement de 1 à null, et écarte un facteur invraisemblable ou hors d'une façade", () => {
    const a = validerAnalyse(reponse([
      zone({ developpement: 1 }),
      zone({ developpement: 3 }),
      zone({ type: "piece", libelle: "Séjour", developpement: 1.57 }),
    ]), [PAGE], RELEVE)!;
    expect(a.zones.map((z) => z.developpement)).toEqual([null, null, null]);
    expect(a.zones[1].remarque).toMatch(/développement invraisemblable/);
    expect(a.zones[2].remarque).toMatch(/développement invraisemblable/);
  });

  it("demande dans la consigne la cage d'escalier, l'existant, les annexes et les angles comptés une fois", () => {
    const c = consigneAnalyse([PAGE], []);
    expect(c).toMatch(/cage d'escalier est TOUJOURS une zone "piece"/);
    expect(c).toMatch(/mesure l'EXISTANT/);
    expect(c).toMatch(/une emprise par corps de bâtiment/);
    expect(c).toMatch(/partie courbe à GAUCHE du dessin devient sa propre zone "facade"/);
    expect(c).toMatch(/ne contient JAMAIS de partie courbe/);
    expect(c).toMatch(/"developpement": 1\.57/);
  });
});

describe("ce que la validation écarte", () => {
  const ecartee = (z: Record<string, unknown>) => {
    const a = validerAnalyse(reponse([zone(z)]), [PAGE], RELEVE)!;
    expect(a.zones).toHaveLength(0);
    expect(a.ecartees).toHaveLength(1);
    return a.ecartees[0].raison;
  };

  it("un point hors de l’image", () => {
    expect(ecartee({ points: [[100, 100], [2600, 100], [160, 170]] })).toMatch(/hors de l'image/);
    expect(ecartee({ points: [[100, 100], ["a", 100], [160, 170]] })).toMatch(/paire de nombres/);
  });

  it("ramène sur le bord un point qui le dépasse à peine", () => {
    const a = validerAnalyse(reponse([zone({ points: [[-3, 0], [300, 0], [300, 1625], [0, 1625]] })]), [PAGE], RELEVE)!;
    expect(a.zones[0].points).toEqual([[0, 0], [300, 0], [300, 1623], [0, 1623]]);
  });

  it("un contour dégénéré : trop peu de sommets, aplati ou qui se recoupe", () => {
    expect(ecartee({ points: [[100, 100], [160, 100]] })).toMatch(/trois sommets/);
    expect(ecartee({ points: [[100, 100], [100.4, 100.2], [160, 100], [160, 100]] })).toMatch(/trois sommets/);
    expect(ecartee({ points: [[100, 100], [200, 100], [300, 100.5]] })).toMatch(/aplati/);
    expect(ecartee({ points: [[100, 100], [200, 200], [200, 100], [100, 200]] })).toMatch(/se recoupe/);
  });

  it("un type ou une mesure inconnus", () => {
    expect(ecartee({ type: "balcon" })).toMatch(/type inconnu « balcon »/);
    expect(ecartee({ mesure: "volume" })).toMatch(/mesure inconnue/);
  });

  it("une longueur qui n’a pas exactement deux extrémités", () => {
    expect(ecartee({ type: "mur", mesure: "longueur", points: [[0, 0], [10, 0], [10, 10]] })).toMatch(/deux extrémités/);
  });

  it("une zone sur une page qui n’a pas été envoyée", () => {
    const deux: PageEnvoyee[] = [PAGE, { ...PAGE, numero: 3 }];
    const a = validerAnalyse({ pages: [{ page: 2, type: "elevation", zones: [zone()] }] }, deux, RELEVE)!;
    expect(a.zones).toEqual([]);
    expect(a.ecartees[0].raison).toMatch(/pas été envoyée/);
  });

  it("au-delà du plafond de zones", () => {
    const a = validerAnalyse(reponse(Array.from({ length: MAX_ZONES + 3 }, () => zone())), [PAGE], RELEVE)!;
    expect(a.zones).toHaveLength(MAX_ZONES);
    expect(a.ecartees).toHaveLength(3);
  });

  it("garde la zone mais retire un ouvrage qui n’est pas dans le relevé", () => {
    const a = validerAnalyse(reponse([zone({ releveId: "invente" })]), [PAGE], RELEVE)!;
    expect(a.zones[0].releveId).toBeNull();
    expect(a.zones[0].remarque).toMatch(/inconnu du relevé/);
  });

  it("écarte une cote de contrôle invalide, en le disant sur la page", () => {
    const a = validerAnalyse(reponse([], { cote: { texte: "12.40", longueurM: 12.4, p1: [400, 1200], p2: [405, 1200] } }), [PAGE], RELEVE)!;
    expect(a.pages[0].cote).toBeNull();
    expect(a.pages[0].remarque).toMatch(/Cote de contrôle écartée : extrémités trop proches/);
  });
});

describe("les écarts de forme tolérés", () => {
  it("lit les zones à plat, les types de page en clair, les confiances en anglais", () => {
    const a = validerAnalyse({
      pages: [{ page: "1", type: "Plan d'étage", echelle: "Échelle 1/50" }],
      zones: [{ ...zone({ confiance: "medium", type: "Fenêtre" }), page: 1 }],
    }, [PAGE], RELEVE)!;
    expect(a.pages[0].type).toBe("plan_etage");
    expect(a.pages[0].echelle).toBe("1:50");
    expect(a.zones[0].type).toBe("fenetre");
    expect(a.zones[0].confiance).toBe("moyenne");
  });

  it("déduit la mesure du nombre de points, retire le premier point recopié à la fin", () => {
    const a = validerAnalyse(reponse([zone({ mesure: undefined, points: [[100, 100], [160, 100], [160, 170], [100, 170], [100, 100]] })]), [PAGE], RELEVE)!;
    expect(a.zones[0].mesure).toBe("surface");
    expect(a.zones[0].points).toHaveLength(4);
  });

  it("remplace le tiret cadratin et donne un libellé par défaut", () => {
    const a = validerAnalyse(reponse([zone({ libelle: null, remarque: "Cadre peu lisible — à vérifier" })]), [PAGE], RELEVE)!;
    expect(a.zones[0].libelle).toBe("Fenêtre");
    expect(a.zones[0].remarque).toBe("Cadre peu lisible, à vérifier");
  });

  it("refuse ce qui n’a pas la forme d’une analyse", () => {
    expect(validerAnalyse(null, [PAGE], RELEVE)).toBeNull();
    expect(validerAnalyse([1, 2], [PAGE], RELEVE)).toBeNull();
    expect(validerAnalyse({}, [PAGE], RELEVE)).toEqual({ pages: [], projet: null, zones: [], elements: [], comptages: [], ecartees: [], remarques: null });
  });
});

describe("les feuilles d'un jeu de plans", () => {
  const PLAN: PageEnvoyee = { ...PAGE, numero: 2 };
  const lire = (page: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    validerAnalyse({ pages: [{ page: 2, zones: [], ...page }], ...extra }, [PAGE, PLAN], RELEVE)!;

  it("lit le numéro de feuille, le niveau et les étages identiques d'un plan d'étage type", () => {
    const a = lire({ type: "plan_etage", feuille: "A-102", titre: "Étage type (1er au 3e)", niveau: "1er au 3e", etagesIdentiques: "3" });
    expect(a.pages[0]).toMatchObject({ page: 2, type: "plan_etage", feuille: "A-102", niveau: "1er au 3e", etagesIdentiques: 3 });
  });

  it("ne garde ni niveau ni étages identiques pour une vue qui n'est pas un plan d'étage", () => {
    const a = lire({ type: "elevation", feuille: 201, niveau: "Rez", etagesIdentiques: 3 });
    expect(a.pages[0]).toMatchObject({ feuille: "201", niveau: null, etagesIdentiques: null });
  });

  it("écarte un nombre d'étages identiques absurde plutôt que de multiplier tout l'étage", () => {
    expect(lire({ type: "plan_etage", etagesIdentiques: 0 }).pages[0].etagesIdentiques).toBeNull();
    expect(lire({ type: "plan_etage", etagesIdentiques: 2.5 }).pages[0].etagesIdentiques).toBeNull();
    expect(lire({ type: "plan_etage", etagesIdentiques: 80 }).pages[0].etagesIdentiques).toBeNull();
    expect(lire({ type: "plan_etage", etagesIdentiques: "trois" }).pages[0].etagesIdentiques).toBeNull();
  });

  it("lit le bâtiment au cartouche, sans garder un NPA ou un canton mal formés", () => {
    const a = lire({ type: "plan_etage" }, { projet: { nom: "Immeuble Les Essais", adresse: "Chemin du Contrôle 12", npa: "1004", localite: "Lausanne", canton: "vd" } });
    expect(a.projet).toEqual({ nom: "Immeuble Les Essais", adresse: "Chemin du Contrôle 12", npa: "1004", localite: "Lausanne", canton: "VD" });
    const b = lire({ type: "plan_etage" }, { projet: { nom: null, adresse: null, npa: "10045", localite: null, canton: "Vaud" } });
    expect(b.projet).toBeNull();
  });

  it("garde les pièces avec leur nom et la surface imprimée", () => {
    const a = validerAnalyse(reponse([zone({
      type: "piece", libelle: "Logement A, Séjour", orientation: null, releveId: null, valeurCotee: "24,15", cotes: "surface imprimée",
      points: [[100, 100], [600, 100], [600, 500], [100, 500]],
    })], { type: "plan_etage" }), [PAGE], RELEVE)!;
    expect(a.ecartees).toEqual([]);
    expect(a.zones[0]).toMatchObject({ type: "piece", libelle: "Logement A, Séjour", valeurCotee: 24.15, cotes: "surface imprimée" });
  });

  it("donne un libellé par défaut à une pièce sans nom", () => {
    const a = validerAnalyse(reponse([zone({ type: "Pièce", libelle: null })]), [PAGE], RELEVE)!;
    expect(a.zones[0]).toMatchObject({ type: "piece", libelle: "Pièce" });
  });

  it("demande feuilles, niveaux, étages identiques, pièces et bâtiment dans la consigne", () => {
    const c = consigneAnalyse([PAGE], []);
    expect(c).toContain('"feuille"');
    expect(c).toContain('"niveau"');
    expect(c).toContain('"etagesIdentiques"');
    expect(c).toContain('"piece"');
    expect(c).toContain('"projet"');
    expect(c).not.toContain("\u2014");
  });
});

describe("les images envoyées", () => {
  it("lit les dimensions d’un PNG et d’un JPEG", () => {
    const png = Buffer.alloc(33);
    png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(0x0d0a1a0a, 4);
    png.writeUInt32BE(13, 8); png.write("IHDR", 12, "ascii");
    png.writeUInt32BE(2296, 16); png.writeUInt32BE(1623, 20);
    expect(dimensionsImage(png)).toEqual({ largeur: 2296, hauteur: 1623, type: "image/png" });

    // SOI, un segment APP0 de 16 octets, puis SOF0 : hauteur 1200, largeur 1600.
    const jpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, ...Array(14).fill(0),
      0xff, 0xc0, 0x00, 0x11, 0x08, 0x04, 0xb0, 0x06, 0x40, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
    expect(dimensionsImage(jpeg)).toEqual({ largeur: 1600, hauteur: 1200, type: "image/jpeg" });
    expect(dimensionsImage(Buffer.from("pas une image"))).toBeNull();
  });

  it("vérifie les deux limites du modèle", () => {
    expect(tientDansLeModele(2296, 1623)).toBe(true);
    expect(tientDansLeModele(2576, 1822)).toBe(false);
    expect(tientDansLeModele(2600, 100)).toBe(false);
  });
});

describe("la consigne", () => {
  it("présente chaque page et liste les ouvrages", () => {
    expect(presentationDePage(PAGE)).toBe("Page 1 : image de 2296 × 1623 px ; PDF vectoriel, feuille de 420 × 297 mm.");
    expect(presentationDePage({ ...PAGE, largeurPt: null, hauteurPt: null })).toMatch(/photo ou scan/);
    const c = consigneAnalyse([PAGE], [{ id: "crepi", cfcCode: "226.2", libelle: "Crépi de façade", unite: "m²" }]);
    expect(c).toContain("crepi | 226.2 | Crépi de façade | m²");
    expect(c).toContain("[2296, 1623]");
    expect(c).not.toContain("—");
  });

  it("détecte un contour en huit", () => {
    expect(seRecoupe([[0, 0], [10, 10], [10, 0], [0, 10]])).toBe(true);
    expect(seRecoupe([[0, 0], [10, 0], [10, 10], [0, 10]])).toBe(false);
  });
});

describe("les éléments comptés", () => {
  const PLAN: PageEnvoyee = { numero: 2, largeurImage: 2296, hauteurImage: 1623, largeurPt: 1190.55, hauteurPt: 841.89 };
  const repere = (extra: Record<string, unknown> = {}) => ({ categorie: "porte_paliere", point: [800, 600], libelle: "Logement gauche", ...extra });
  const analyse = (elements: unknown[], comptages?: unknown, pages: PageEnvoyee[] = [PLAN]) => validerAnalyse({
    pages: [{ page: 2, type: "plan_etage", titre: "Étage type (1er au 3e)", zones: [], elements }],
    ...(comptages !== undefined ? { comptages } : {}),
  }, pages, [])!;

  it("garde les repères dans leur page et les totaux avec leur calcul", () => {
    const a = analyse(
      [repere(), repere({ point: [1400, 600], libelle: "Logement droit" }), repere({ categorie: "fenetre", point: [300, 200] })],
      [{ categorie: "porte_paliere", nombre: 6, detail: "2 par palier × 3 étages = 6", pages: [2, 7], confiance: "haute" }],
    );
    expect(a.elements).toEqual([
      { page: 2, categorie: "porte_paliere", point: [800, 600], libelle: "Logement gauche" },
      { page: 2, categorie: "porte_paliere", point: [1400, 600], libelle: "Logement droit" },
      { page: 2, categorie: "fenetre", point: [300, 200], libelle: "Logement gauche" },
    ]);
    expect(a.comptages).toEqual([
      { categorie: "porte_paliere", nombre: 6, surface: null, detail: "2 par palier × 3 étages = 6", pages: [2], confiance: "haute" },
    ]);
    expect(a.ecartees).toEqual([]);
  });

  it("écarte un repère de catégorie inconnue, hors de l'image ou en double", () => {
    const a = analyse([
      repere({ categorie: "ascenseur" }),
      repere({ point: [3000, 600] }),
      repere({ point: [-50, 600] }),
      repere(),
      repere({ point: [803, 602] }),
      repere({ categorie: "fenetre", point: [803, 602] }),
    ]);
    expect(a.elements.map((e) => e.categorie)).toEqual(["porte_paliere", "fenetre"]);
    expect(a.ecartees.map((e) => e.raison)).toEqual([
      "repère : catégorie inconnue « ascenseur »",
      expect.stringMatching(/^repère : un point tombe hors de l'image/),
      expect.stringMatching(/^repère : un point tombe hors de l'image/),
      "repère : en double, au même endroit qu'un autre repère",
    ]);
  });

  it("plafonne les repères à quatre cents, en une seule ligne d'explication", () => {
    const beaucoup = Array.from({ length: MAX_REPERES + 30 }, (_, i) => repere({ categorie: "fenetre", point: [20 + (i % 100) * 20, 20 + Math.floor(i / 100) * 40] }));
    const a = analyse(beaucoup);
    expect(a.elements).toHaveLength(MAX_REPERES);
    expect(a.ecartees).toEqual([{ page: null, libelle: null, raison: `30 repères au-delà de ${MAX_REPERES}` }]);
  });

  it("écarte un total négatif, décimal, illisible, de catégorie inconnue ou donné deux fois", () => {
    const a = analyse([], [
      { categorie: "balcon", nombre: -1 },
      { categorie: "cuisine", nombre: 2.5 },
      { categorie: "porte_entree", nombre: "deux" },
      { categorie: "piscine", nombre: 1 },
      { categorie: "fenetre", nombre: 6000 },
      { categorie: "porte_paliere", nombre: 6 },
      { categorie: "porte_paliere", nombre: 8 },
    ]);
    expect(a.comptages.map((c) => [c.categorie, c.nombre])).toEqual([["porte_paliere", 6]]);
    expect(a.ecartees.map((e) => e.raison)).toEqual([
      "comptage : nombre négatif (-1)",
      "comptage : nombre non entier (2,5)",
      "comptage : nombre illisible",
      "comptage : catégorie inconnue",
      "comptage : nombre au-delà de 5000 (6000)",
      "comptage : catégorie donnée deux fois",
    ]);
  });

  it("lit les totaux rendus par clé, et ne garde la surface que des fenêtres", () => {
    const a = analyse([], { fenetre: { nombre: 12, surface: 20.16, confiance: "moyenne" }, balcon: { nombre: 3, surface: 9 } });
    expect(a.comptages).toEqual([
      { categorie: "fenetre", nombre: 12, surface: 20.16, detail: null, pages: [], confiance: "moyenne" },
      { categorie: "balcon", nombre: 3, surface: null, detail: null, pages: [], confiance: "basse" },
    ]);
  });

  it("compte les repères quand la réponse ne donne pas de totaux, en confiance basse", () => {
    const a = analyse([repere(), repere({ point: [1400, 600] })]);
    expect(a.comptages).toEqual([{
      categorie: "porte_paliere", nombre: 2, surface: null, pages: [2], confiance: "basse",
      detail: "2 repères sur la page 2, sans multiplication par des étages identiques",
    }]);
  });

  it("rend une analyse sans élément quand le modèle n'en parle pas", () => {
    const a = validerAnalyse(reponse([zone()]), [PAGE], RELEVE)!;
    expect(a.elements).toEqual([]);
    expect(a.comptages).toEqual([]);
  });

  it("demande les repères et les totaux dans la consigne", () => {
    const c = consigneAnalyse([PAGE], []);
    expect(c).toContain("porte_paliere : porte d'un logement");
    expect(c).toContain("étage type");
    expect(c).toContain('"comptages"');
    expect(c).not.toContain("—");
  });
});
