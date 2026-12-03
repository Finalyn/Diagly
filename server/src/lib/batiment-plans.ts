/**
 * La lecture d'ensemble d'un jeu de plans : le bâtiment compris en trois
 * dimensions, avant qu'une seule feuille soit métrée.
 *
 * L'outil Métrés analyse les feuilles par lots de huit : les plans d'étage
 * d'un côté, les façades de l'autre. Sans vue d'ensemble, le lot des façades
 * ignore ce que montrent les plans : qu'un angle est arrondi et de quel
 * rayon, combien de fenêtres chaque niveau ouvre sur chaque façade, où sont
 * les balcons et leurs garde-corps. Il compte alors deux fois un angle vu sur
 * deux élévations, ou oublie une fenêtre que le plan montre.
 *
 * D'où cette première lecture : toutes les feuilles du dossier, en résolution
 * réduite, avec le texte vectoriel de chaque page quand c'est un PDF (les
 * cotes y sont exactes, même trop petites pour l'image). Le modèle en tire
 * une description du bâtiment, croisée d'une vue à l'autre. Chaque lot reçoit
 * ensuite cette description, et métre sa feuille en cohérence avec elle.
 *
 * Ce module tient la consigne, la validation de la réponse et le texte remis
 * aux lots. Sans base ni réseau, pour être vérifiable par les tests.
 */
import { sansTiretCadratin } from "./sans-tiret.js";

/** Au-delà, la lecture d'ensemble coûte trop cher : on la fait sur les premières feuilles. */
export const MAX_PAGES_LECTURE = 30;
/** Le texte vectoriel d'une page, au plus : de quoi garder toutes les cotes d'un plan chargé. */
export const MAX_TEXTE_PAGE = 6000;

/** Une feuille envoyée pour la lecture d'ensemble. */
export interface PageApercu {
  /** Repère de la feuille dans le dossier : « F1 p. 3 », fichier 1, page 3. */
  repere: string;
  nom: string;
  largeurImage: number;
  hauteurImage: number;
  largeurPt: number | null;
  hauteurPt: number | null;
  /** Le texte vectoriel de la page, une ligne par texte : « x% y% texte ». null pour une image. */
  textes: string | null;
}

export type FormeAngle = "vif" | "arrondi" | "pan_coupe";

export interface AngleLu {
  position: string;
  forme: FormeAngle;
  /** Rayon d'un angle arrondi, en mètres, s'il est coté. */
  rayon: number | null;
  /** L'élévation sur laquelle l'angle apparaît à gauche du dessin, et celle où il apparaît à droite. */
  aGaucheDe: string | null;
  aDroiteDe: string | null;
}

export interface FacadeLue {
  nom: string;
  /** La feuille qui la montre en élévation : « F1 p. 12 ». */
  feuille: string | null;
  longueur: number | null;
  hauteur: number | null;
  description: string | null;
}

export interface OuvertureLue {
  facade: string;
  niveau: string | null;
  nombre: number;
  genre: string | null;
  cotes: string | null;
  dansAngle: boolean;
}

export interface BalconLu {
  facade: string | null;
  niveau: string | null;
  /** Longueur du garde-corps de ce balcon, retours compris, en mètres. */
  gardeCorps: number | null;
}

export interface LongueurLue {
  ou: string;
  nombre: number;
  /** Longueur d'un seul élément, en mètres. */
  longueur: number | null;
}

/** Une feuille qui n'a rien à métrer, et pourquoi : elle sort de la file. */
export interface FeuilleEcartee {
  feuille: string;
  raison: string;
}

export interface BatimentLu {
  resume: string | null;
  /** Les feuilles à ne pas métrer : plan de situation, page de garde, légende, photo, document écrit. */
  ecartees: FeuilleEcartee[];
  niveaux: { nom: string; altitude: number | null; hauteur: number | null }[];
  /** Altitudes en mètres, le rez du bâtiment principal à 0 : le sol fini du corps, le haut de son toit. */
  corps: { nom: string; description: string | null; altitude: number | null; sommet: number | null }[];
  angles: AngleLu[];
  facades: FacadeLue[];
  ouvertures: OuvertureLue[];
  balcons: BalconLu[];
  gardeCorps: LongueurLue[];
  descentes: LongueurLue[];
  escalier: string | null;
  toiture: string | null;
  /** Ce qui ne concorde pas d'une vue à l'autre : à vérifier. */
  aVerifier: string[];
}

// ---------------------------------------------------------------- consigne

/** La présentation d'une feuille, placée juste avant son image. */
export function presentationApercu(p: PageApercu): string {
  const format = p.largeurPt && p.hauteurPt
    ? `PDF, feuille de ${Math.round((p.largeurPt * 25.4) / 72)} × ${Math.round((p.hauteurPt * 25.4) / 72)} mm`
    : "image (photo ou scan)";
  const texte = p.textes?.trim()
    ? `\nTexte vectoriel de la feuille (position en % de la largeur et de la hauteur, puis le texte) :\n${p.textes.slice(0, MAX_TEXTE_PAGE)}`
    : "";
  return `Feuille ${p.repere} (${p.nom.slice(0, 80)}) : ${format}.${texte}`;
}

export function consigneBatiment(pages: PageApercu[]): string {
  return `Tu es métreur en Suisse romande. Les images ci-dessus sont TOUTES les feuilles d'un même jeu de plans (plans d'étage, coupes, élévations, toiture, situation), en résolution réduite, chacune précédée de son repère et, pour un PDF, de son texte vectoriel : les cotes et les inscriptions y sont exactes, même quand l'image est trop petite pour les lire.

Avant que chaque feuille soit métrée une à une, tu dois COMPRENDRE LE BÂTIMENT EN TROIS DIMENSIONS : relier chaque plan d'étage à ses coupes et à ses élévations, de sorte que ce qu'on voit sur une vue se retrouve sur les autres. Une fenêtre vue sur un plan d'étage existe sur une façade ; un angle arrondi en plan (rayon coté « R ») est une partie courbe sur deux élévations ; un balcon en plan a son garde-corps en façade ; une hauteur d'étage lue sur une coupe vaut pour les élévations.

Pour relier une élévation à son côté du plan, compare les dessins (ouvertures, balcons, cage d'escalier, terrain) plutôt que les titres : les titres des élévations ne suivent pas toujours la vraie orientation. Sur une élévation, on regarde le bâtiment depuis l'extérieur.

Décris le bâtiment ainsi, en JSON :
- "ecartees" : les feuilles qui n'ont RIEN à métrer et ne doivent pas être analysées : un plan de situation ou un extrait cadastral (le bâtiment n'y est qu'une emprise parmi les voisins), une page de garde, une légende ou une liste de plans, une photo, un document écrit. Pour chacune : { "feuille": son repère, "raison": en quelques mots, « plan de situation » }. Un plan d'étage, une coupe, une élévation, un plan de toiture se métrent toujours. Liste vide si tout se métre ;
- "resume" : en trois phrases au plus, le bâtiment tel que tu le comprends (forme en plan, niveaux, corps, particularités) ;
- "niveaux" : chaque niveau, de bas en haut : { "nom": "Sous-sol", "altitude": -3.00, "hauteur": 3.00 } (altitude du sol fini et hauteur d'étage en mètres, null si inconnues) ;
- "corps" : chaque corps de bâtiment (principal, annexe, dépôt, garage accolé), le principal en premier : { "nom", "description", "altitude": l'altitude de son sol fini, "sommet": celle du haut de son toit ou de son acrotère } (altitudes en mètres, le rez du bâtiment principal à 0 ; null si inconnues) ;
- "angles" : CHAQUE angle du contour du bâtiment principal en plan : { "position": "sud-ouest", "forme": "vif" | "arrondi" | "pan_coupe", "rayon": 1.935 ou null, "aGaucheDe": la façade (nom employé dans "facades") sur l'élévation de laquelle cet angle apparaît à GAUCHE du dessin, "aDroiteDe": celle où il apparaît à DROITE } ;
- "facades" : chaque façade du bâtiment principal : { "nom": "sud", "feuille": le repère de la feuille de son élévation, "longueur": en mètres si elle est cotée, "hauteur": du terrain au haut du mur, en mètres si elle se lit, "description": en une phrase } ;
- "ouvertures" : les fenêtres, portes-fenêtres et portes de chaque façade, niveau par niveau, en croisant plans d'étage et élévations : { "facade", "niveau", "nombre", "genre": "fenêtre" | "porte-fenêtre" | "porte" | "soupirail", "cotes": « 1.20 × 1.30 » (largeur × hauteur en mètres) ou null, "dansAngle": true si elles sont dans une partie courbe ou en pan coupé } ;
- "balcons" : chaque balcon ou loggia : { "facade", "niveau", "gardeCorps": la longueur de son garde-corps en mètres, retours compris, ou null } ;
- "gardeCorps" : les autres garde-corps extérieurs (terrasse, escalier extérieur, mur bas) : { "ou", "nombre", "longueur" } ;
- "descentes" : les descentes d'eau pluviale visibles : { "ou": la façade ou l'angle, "nombre", "longueur": d'une descente, en mètres, ou null } ;
- "escalier" : la cage d'escalier en une phrase (où elle est en plan, sur combien de niveaux, sa forme), ou null ;
- "toiture" : la toiture en une phrase (forme, acrotère, débord), ou null ;
- "aVerifier" : ce qui ne concorde pas d'une vue à l'autre (« le plan du 2e montre 13 fenêtres, la façade sud n'en dessine que 2 »), une phrase par point, au plus dix.

Règles : ne rien inventer, une valeur qu'aucune feuille ne donne vaut null ; n'utilise jamais le tiret cadratin. Réponds UNIQUEMENT par un objet JSON valide, sans texte autour.
${pages.length ? `\nFeuilles envoyées : ${pages.map((p) => p.repere).join(", ")}.` : ""}`;
}

// ---------------------------------------------------------------- validation

const ETENDUE = { texteCourt: 80, texteLong: 400, liste: 40 };

function texte(v: unknown, max: number): string | null {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const t = sansTiretCadratin(String(v).replace(/\s+/g, " ").trim()).slice(0, max);
  return t || null;
}

function nombre(v: unknown, min: number, max: number): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[\s'’]/g, "").replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 1000) / 1000 : null;
}

function entier(v: unknown, min: number, max: number): number | null {
  const n = nombre(v, min, max);
  return n !== null && Number.isInteger(n) ? n : null;
}

function liste(v: unknown): Record<string, unknown>[] {
  return Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x)).slice(0, ETENDUE.liste) : [];
}

function formeAngle(v: unknown): FormeAngle | null {
  const t = typeof v === "string" ? v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s-]+/g, "_") : "";
  if (t.startsWith("arrondi") || t.includes("courbe") || t.includes("rond")) return "arrondi";
  if (t.includes("pan")) return "pan_coupe";
  if (t.startsWith("vif") || t.includes("droit")) return "vif";
  return null;
}

/**
 * La réponse du modèle, validée. Tolérante : un champ illisible devient null
 * ou disparaît, sans faire échouer le reste. Rend null si rien ne décrit le
 * bâtiment : mieux vaut métrer sans contexte qu'avec un contexte vide.
 */
export function validerBatiment(brut: unknown): BatimentLu | null {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return null;
  const b = brut as Record<string, unknown>;
  const court = (v: unknown) => texte(v, ETENDUE.texteCourt);
  const long = (v: unknown) => texte(v, ETENDUE.texteLong);
  const longueur = (o: Record<string, unknown>): LongueurLue | null => {
    const ou = court(o.ou ?? o.facade);
    const n = entier(o.nombre ?? 1, 0, 500);
    return ou && n !== null ? { ou, nombre: n, longueur: nombre(o.longueur, 0.1, 200) } : null;
  };
  const lu: BatimentLu = {
    ecartees: liste(b.ecartees).flatMap((o) => {
      const feuille = court(o.feuille);
      return feuille ? [{ feuille, raison: court(o.raison) ?? "rien à métrer" }] : [];
    }),
    resume: texte(b.resume, 600),
    niveaux: liste(b.niveaux).flatMap((o) => {
      const nom = court(o.nom);
      return nom ? [{ nom, altitude: nombre(o.altitude, -100, 500), hauteur: nombre(o.hauteur, 1.5, 20) }] : [];
    }),
    corps: liste(b.corps).flatMap((o) => {
      const nom = court(o.nom);
      return nom ? [{ nom, description: long(o.description), altitude: nombre(o.altitude, -100, 500), sommet: nombre(o.sommet, -100, 500) }] : [];
    }),
    angles: liste(b.angles).flatMap((o) => {
      const position = court(o.position);
      const forme = formeAngle(o.forme);
      return position && forme ? [{ position, forme, rayon: forme === "arrondi" ? nombre(o.rayon, 0.1, 50) : null, aGaucheDe: court(o.aGaucheDe), aDroiteDe: court(o.aDroiteDe) }] : [];
    }),
    facades: liste(b.facades).flatMap((o) => {
      const nom = court(o.nom);
      return nom ? [{ nom, feuille: court(o.feuille), longueur: nombre(o.longueur, 0.5, 500), hauteur: nombre(o.hauteur, 1, 300), description: long(o.description) }] : [];
    }),
    ouvertures: liste(b.ouvertures).flatMap((o) => {
      const facade = court(o.facade);
      const n = entier(o.nombre, 0, 500);
      return facade && n !== null ? [{ facade, niveau: court(o.niveau), nombre: n, genre: court(o.genre), cotes: court(o.cotes), dansAngle: o.dansAngle === true }] : [];
    }),
    balcons: liste(b.balcons).map((o) => ({ facade: court(o.facade), niveau: court(o.niveau), gardeCorps: nombre(o.gardeCorps, 0.1, 200) })),
    gardeCorps: liste(b.gardeCorps).flatMap((o) => { const l = longueur(o); return l ? [l] : []; }),
    descentes: liste(b.descentes).flatMap((o) => { const l = longueur(o); return l ? [l] : []; }),
    escalier: long(b.escalier),
    toiture: long(b.toiture),
    aVerifier: (Array.isArray(b.aVerifier) ? b.aVerifier : []).map(long).filter((x): x is string => !!x).slice(0, 10),
  };
  const vide = !lu.resume && !lu.niveaux.length && !lu.angles.length && !lu.facades.length && !lu.ouvertures.length;
  return vide ? null : lu;
}

// ---------------------------------------------------------------- texte remis aux lots

const m = (v: number | null, unite = "m") => (v === null ? null : `${String(v).replace(".", ",")} ${unite}`);
const joindre = (xs: (string | null | false | undefined)[]) => xs.filter(Boolean).join(", ");

/**
 * La lecture d'ensemble, rédigée pour la consigne d'un lot : ce qu'on sait
 * du bâtiment avant de métrer ses feuilles, et la règle de cohérence.
 */
export function texteDuBatiment(b: BatimentLu): string {
  const lignes: string[] = [];
  if (b.resume) lignes.push(`Résumé : ${b.resume}`);
  if (b.niveaux.length) lignes.push(`Niveaux : ${b.niveaux.map((n) => `${n.nom}${n.altitude !== null || n.hauteur !== null ? ` (${joindre([n.altitude !== null && `altitude ${n.altitude}`, n.hauteur !== null && `hauteur d'étage ${m(n.hauteur)}`])})` : ""}`).join(" ; ")}.`);
  if (b.corps.length) {
    const cotes = (c: BatimentLu["corps"][number]) => joindre([c.altitude !== null && `sol à ${c.altitude}`, c.sommet !== null && `haut à ${c.sommet}`]);
    const corps = (c: BatimentLu["corps"][number]) => [c.nom, c.description && `(${c.description})`, cotes(c) && `[${cotes(c)}]`].filter(Boolean).join(" ");
    lignes.push(`Corps : ${b.corps.map(corps).join(" ; ")}.`);
  }
  if (b.angles.length) {
    lignes.push("Angles du bâtiment principal :");
    for (const a of b.angles) {
      const forme = a.forme === "arrondi" ? `arrondi${a.rayon !== null ? `, rayon ${m(a.rayon)}` : ""}` : a.forme === "pan_coupe" ? "en pan coupé" : "vif";
      const vues = joindre([a.aGaucheDe && `à gauche de l'élévation « ${a.aGaucheDe} »`, a.aDroiteDe && `à droite de l'élévation « ${a.aDroiteDe} »`]);
      lignes.push(`- ${a.position} : ${forme}${vues ? ` ; apparaît ${vues}` : ""}.`);
    }
  }
  if (b.facades.length) {
    lignes.push("Façades :");
    for (const f of b.facades) lignes.push(`- ${f.nom}${f.feuille ? ` (élévation ${f.feuille})` : ""} : ${joindre([f.longueur !== null && `longueur ${m(f.longueur)}`, f.hauteur !== null && `hauteur ${m(f.hauteur)}`, f.description])}.`);
  }
  if (b.ouvertures.length) {
    lignes.push("Ouvertures attendues, par façade et par niveau :");
    for (const o of b.ouvertures) lignes.push(`- ${o.facade}${o.niveau ? `, ${o.niveau}` : ""} : ${o.nombre} ${o.genre ?? "ouverture"}${o.nombre > 1 ? "s" : ""}${o.cotes ? ` ${o.cotes}` : ""}${o.dansAngle ? ", dans la partie courbe ou en pan coupé" : ""}.`);
  }
  if (b.balcons.length) lignes.push(`Balcons : ${b.balcons.map((x) => joindre([x.facade && `façade ${x.facade}`, x.niveau, x.gardeCorps !== null && `garde-corps ${m(x.gardeCorps)}`]) || "balcon").join(" ; ")}.`);
  if (b.gardeCorps.length) lignes.push(`Autres garde-corps : ${b.gardeCorps.map((g) => `${g.ou}, ${g.nombre} × ${m(g.longueur) ?? "longueur inconnue"}`).join(" ; ")}.`);
  if (b.descentes.length) lignes.push(`Descentes d'eau pluviale : ${b.descentes.map((g) => `${g.ou}, ${g.nombre}${g.longueur !== null ? ` de ${m(g.longueur)}` : ""}`).join(" ; ")}.`);
  if (b.escalier) lignes.push(`Cage d'escalier : ${b.escalier}`);
  if (b.toiture) lignes.push(`Toiture : ${b.toiture}`);
  if (b.aVerifier.length) lignes.push(`À vérifier : ${b.aVerifier.join(" ")}`);
  return lignes.join("\n");
}
