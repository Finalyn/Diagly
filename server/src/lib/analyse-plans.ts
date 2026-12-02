/**
 * L'analyse d'un plan par l'IA, pour l'outil de métré.
 *
 * Le modèle regarde une page de plan rendue en image, dit ce qu'elle montre
 * (plan d'étage, élévation, coupe…), lit au cartouche le numéro de la feuille
 * et le niveau qu'elle représente, combien d'étages identiques elle vaut, son
 * échelle et une cote de contrôle, puis dessine les zones à métrer : la
 * façade, chacune de ses fenêtres, la toiture, l'emprise, chaque pièce d'un
 * plan d'étage avec son nom. Ces zones arrivent dans l'outil Plan « à valider » : le
 * diagnostiqueur les relit, les corrige, les rattache à un ouvrage, et seules
 * celles qu'il valide comptent dans le métré.
 *
 * Ce module tient la consigne et la validation de la réponse. Un modèle se
 * trompe de façons prévisibles : un point hors de l'image, un contour qui se
 * recoupe, trois sommets alignés, un type inventé, un ouvrage qui n'est pas
 * dans la liste. Rien de cela ne part vers l'écran : la zone est écartée, avec
 * la raison, et l'écran dit combien l'ont été et pourquoi.
 *
 * Les coordonnées sont en pixels de l'image envoyée. L'image doit donc
 * arriver au modèle telle quelle, sans être réduite : au plus 2576 px de grand
 * côté et 3,75 mégapixels (4784 tuiles de 28 px). La route le vérifie avant
 * d'envoyer, sur les dimensions lues dans le fichier lui-même.
 *
 * Module sans base ni réseau, pour être vérifiable par les tests.
 */
import { z } from "zod";
import { sansTiretCadratin } from "./sans-tiret.js";
import { echelleLue } from "./lecture-plans.js";
import {
  CATEGORIES_COMPTEES, DEFINITIONS_POUR_LIA, NOMBRE_MAX, SURFACE_MAX, estUneCategorie, type CategorieComptee,
} from "./comptages.js";

// ---------------------------------------------------------------- vocabulaire

export const TYPES_PAGE = ["plan_etage", "elevation", "coupe", "toiture", "situation", "autre"] as const;
export type TypePage = (typeof TYPES_PAGE)[number];

/**
 * `piece` : un local fermé d'un plan d'étage, avec le nom écrit dedans. C'est
 * la base des surfaces SIA 416, qui demandent l'affectation de chaque local.
 */
/**
 * `garde_corps` et `descente` se tracent en longueur : un garde-corps de balcon
 * ou de terrasse, une descente d'eau pluviale. Ce sont des postes que les pros
 * chiffrent au mètre linéaire.
 */
export const TYPES_ZONE = ["facade", "fenetre", "porte", "toiture", "emprise", "dalle", "mur", "piece", "garde_corps", "descente", "autre"] as const;
export type TypeZone = (typeof TYPES_ZONE)[number];

export const CONFIANCES = ["haute", "moyenne", "basse"] as const;
export type Confiance = (typeof CONFIANCES)[number];

export type Point = [number, number];

/** Une page telle qu'elle est envoyée : son numéro dans le document et l'image. */
export interface PageEnvoyee {
  numero: number;
  largeurImage: number;
  hauteurImage: number;
  /** Taille de la feuille en points PDF ; null pour une image. */
  largeurPt: number | null;
  hauteurPt: number | null;
}

/** Un ouvrage du relevé, proposé au rattachement. */
export interface OuvrageEnvoye {
  id: string;
  cfcCode: string | null;
  libelle: string;
  unite: string | null;
}

export interface PageAnalysee {
  page: number;
  type: TypePage;
  /** Numéro de la feuille lu au cartouche : « A-101 », « 02 ». */
  feuille: string | null;
  titre: string | null;
  /** Le niveau que montre un plan d'étage : « Rez », « 1er », « Sous-sol », « 1er au 3e ». */
  niveau: string | null;
  /** Combien d'étages identiques la feuille représente : 3 pour « Étage type (1er au 3e) ». */
  etagesIdentiques: number | null;
  orientation: string | null;
  echelle: string | null;
  echelleOu: string | null;
  cote: { texte: string; longueurM: number; p1: Point; p2: Point } | null;
  remarque: string | null;
}

export interface ZoneAnalysee {
  page: number;
  type: TypeZone;
  libelle: string;
  orientation: string | null;
  mesure: "surface" | "longueur";
  points: Point[];
  releveId: string | null;
  confiance: Confiance;
  valeurCotee: number | null;
  cotes: string | null;
  /**
   * Facteur qui ramène une surface courbe vue de côté (un angle arrondi sur
   * une élévation) à sa surface réelle : 1,57 pour un quart de cercle. null
   * pour tout ce qui est plan, c'est-à-dire presque tout.
   */
  developpement: number | null;
  remarque: string | null;
}

export interface ZoneEcartee {
  page: number | null;
  libelle: string | null;
  raison: string;
}

/** Un élément compté sur une page : un repère au centre de la porte, de la fenêtre… */
export interface ElementRepere {
  page: number;
  categorie: CategorieComptee;
  point: Point;
  libelle: string | null;
}

/** Le total d'une catégorie sur les pages analysées, étages identiques compris. */
export interface ComptageAnalyse {
  categorie: CategorieComptee;
  nombre: number;
  surface: number | null;
  detail: string | null;
  pages: number[];
  confiance: Confiance;
}

/** Ce que le cartouche dit du bâtiment : de quoi nommer un dossier ouvert depuis un dépôt de plans. */
export interface ProjetLu {
  nom: string | null;
  adresse: string | null;
  npa: string | null;
  localite: string | null;
  canton: string | null;
}

export interface AnalysePlan {
  pages: PageAnalysee[];
  projet: ProjetLu | null;
  zones: ZoneAnalysee[];
  elements: ElementRepere[];
  comptages: ComptageAnalyse[];
  ecartees: ZoneEcartee[];
  remarques: string | null;
}

// ---------------------------------------------------------------- images

/** Grand côté au-delà duquel le modèle réduit l'image (et ses coordonnées ne collent plus). */
export const GRAND_COTE_MAX = 2576;
/** Tuiles de 28 px au plus : 3,75 mégapixels. */
export const TUILES_MAX = 4784;

export function tientDansLeModele(largeur: number, hauteur: number): boolean {
  return largeur > 0 && hauteur > 0 && Math.max(largeur, hauteur) <= GRAND_COTE_MAX
    && Math.ceil(largeur / 28) * Math.ceil(hauteur / 28) <= TUILES_MAX;
}

/**
 * Les dimensions d'une image PNG ou JPEG, lues dans le fichier.
 *
 * On ne croit pas le navigateur sur parole : les coordonnées que rendra le
 * modèle dépendent des vraies dimensions de l'image, et ce sont elles qui
 * servent à valider les points.
 */
export function dimensionsImage(octets: Buffer): { largeur: number; hauteur: number; type: "image/png" | "image/jpeg" } | null {
  // PNG : signature, puis le bloc IHDR et ses deux entiers de 4 octets.
  if (octets.length >= 24 && octets.readUInt32BE(0) === 0x89504e47 && octets.toString("ascii", 12, 16) === "IHDR") {
    return { largeur: octets.readUInt32BE(16), hauteur: octets.readUInt32BE(20), type: "image/png" };
  }
  // JPEG : on parcourt les segments jusqu'à un début d'image (SOF0 à SOF15, hors DHT, JPG et DAC).
  if (octets.length >= 4 && octets[0] === 0xff && octets[1] === 0xd8) {
    let i = 2;
    while (i + 9 < octets.length) {
      if (octets[i] !== 0xff) { i++; continue; }
      const marqueur = octets[i + 1];
      if (marqueur === 0xff) { i++; continue; }
      if (marqueur === 0xd8 || marqueur === 0x01 || (marqueur >= 0xd0 && marqueur <= 0xd7)) { i += 2; continue; }
      const longueur = octets.readUInt16BE(i + 2);
      if (marqueur >= 0xc0 && marqueur <= 0xcf && marqueur !== 0xc4 && marqueur !== 0xc8 && marqueur !== 0xcc) {
        return { hauteur: octets.readUInt16BE(i + 5), largeur: octets.readUInt16BE(i + 7), type: "image/jpeg" };
      }
      i += 2 + longueur;
    }
  }
  return null;
}

// ---------------------------------------------------------------- consigne

/** La présentation d'une page, placée juste avant son image. */
export function presentationDePage(p: PageEnvoyee): string {
  const feuille = p.largeurPt && p.hauteurPt
    ? `PDF vectoriel, feuille de ${Math.round((p.largeurPt * 25.4) / 72)} × ${Math.round((p.hauteurPt * 25.4) / 72)} mm`
    : "image (photo ou scan d'un plan)";
  return `Page ${p.numero} : image de ${p.largeurImage} × ${p.hauteurImage} px ; ${feuille}.`;
}

function ligneOuvrage(o: OuvrageEnvoye): string {
  return `${o.id} | ${o.cfcCode ?? "-"} | ${o.libelle.replace(/\s+/g, " ").slice(0, 120)} | ${o.unite ?? "-"}`;
}

/** Ce que le modèle reçoit après les images des pages. */
export function consigneAnalyse(pages: PageEnvoyee[], ouvrages: OuvrageEnvoye[], batiment: string | null = null): string {
  const exemple = pages[0] ?? { numero: 1, largeurImage: 2296, hauteurImage: 1623 };
  const liste = ouvrages.length
    ? ouvrages.slice(0, 400).map(ligneOuvrage).join("\n")
    : "(le relevé ne contient encore aucun ouvrage : mets \"releveId\": null partout)";
  return `Tu es métreur en Suisse romande. Les images ci-dessus sont des pages de plans d'architecte, chacune précédée de son numéro de page et de sa taille en pixels. Tu prépares le métré : dire ce que montre chaque page, lire son échelle, et dessiner les zones à mesurer, que le diagnostiqueur validera une à une avant qu'elles comptent.

COORDONNÉES
Tous les points sont en pixels de l'image de leur page, sous la forme [x, y] : origine en haut à gauche, x vers la droite, y vers le bas. Une image de ${exemple.largeurImage} × ${exemple.hauteurImage} px va de [0, 0] à [${exemple.largeurImage}, ${exemple.hauteurImage}]. Vise le pixel exact : chaque point sera ensuite accroché au trait du dessin le plus proche, à une dizaine de pixels près, il doit donc tomber sur l'angle réellement dessiné et non à côté.

POUR CHAQUE PAGE
- "type" : "plan_etage", "elevation" (une façade), "coupe", "toiture" (plan de toiture), "situation" ou "autre" ;
- "feuille" : le numéro de la feuille tel qu'il est écrit au cartouche (« A-101 », « 102 », « 03 »), sans le mot « Plan n° », ou null s'il n'y en a pas ;
- "titre" : tel qu'il est écrit (« Façade sud », « Rez-de-chaussée »), ou null ;
- "niveau" : pour un plan d'étage, le niveau qu'il montre, dit court : « Sous-sol », « Rez », « 1er », « 2e », « Attique », « Combles » ; pour un étage type, le premier et le dernier niveau : « 1er au 3e ». null pour une autre vue ;
- "etagesIdentiques" : le nombre de niveaux que la feuille représente à elle seule, d'après son titre ou ses notes : 3 pour « Étage type (1er au 3e) », 1 pour un plan d'un seul niveau. null pour une vue qui n'est pas un plan d'étage ;
- "orientation" : pour une élévation, l'orientation de la façade (« sud », « nord-est ») si le titre ou le plan la donne, sinon null ;
- "echelle" : l'échelle imprimée, sous la forme « 1:100 », lue au cartouche ou sous le titre du dessin ; null si aucune n'est écrite. N'en déduis jamais une d'après le dessin. "echelleOu" : où tu l'as lue (« cartouche », « sous le titre »), ou null ;
- "cote" : UNE cote de contrôle, imprimée et bien lisible, de préférence la plus longue cote totale du dessin principal, horizontale ou verticale : { "texte": "12.40", "longueurM": 12.40, "p1": [x, y], "p2": [x, y] }. p1 et p2 sont les deux extrémités de la ligne de cote, là où elle croise ses lignes d'attache (au centre des traits obliques ou des pointes de flèches). Convertis en mètres : « 1240 » en centimètres vaut 12.40. null si aucune cote n'est lisible ;
- "zones" : les zones à métrer de la page (voir ci-dessous) ;
- "remarque" : ce qui gêne la lecture de la page, en une phrase, ou null.

CHAQUE ZONE
- "type" : "facade", "fenetre", "porte", "toiture", "emprise", "dalle", "mur", "piece", "garde_corps", "descente" ou "autre" ;
- "libelle" : court et précis, pour la retrouver : « Façade sud », « Fenêtre 1er étage, 2e depuis la gauche », « Emprise du rez » ; pour une pièce, son nom tel qu'il est écrit dans le local (« Séjour », « Chambre », « Bain », « Cage d'escalier »), précédé du logement s'il est indiqué (« Logement A, Chambre ») ;
- "orientation" : pour une façade et ses ouvertures, sinon null ;
- "mesure" : "surface" (au moins 3 points, le contour fermé dans l'ordre, sans répéter le premier point à la fin) ou "longueur" (exactement 2 points, les deux extrémités d'un segment droit) ;
- "points" : la liste des sommets [x, y] ;
- "releveId" : l'ouvrage du relevé que cette zone quantifie, par son id dans la liste ci-dessous, avec une unité compatible (m² pour une surface, ml ou m pour une longueur) ; null si aucun ne convient vraiment ;
- "confiance" : "haute", "moyenne" ou "basse" ;
- "valeurCotee" : la surface en m² ou la longueur en m que donnent les cotes imprimées, si elles suffisent à la calculer (1.20 × 1.40 = 1.68), sinon null ; pour une pièce, la surface imprimée dans le local si elle y figure (« 18.45 m² » donne 18.45) ; "cotes" : les cotes employées (« 1.20 × 1.40 », « surface imprimée »), sinon null ;
- "developpement" : pour une partie courbe vue de côté sur une élévation (angle arrondi, et ses fenêtres), le facteur qui ramène la surface vue à la surface réelle : 1.57 pour un quart de cercle ; null partout ailleurs ;
- "remarque" : ce qui est douteux, en une phrase, ou null.

CE QU'IL FAUT COMPTER
Pointe aussi, sur chaque page, les éléments du bâtiment : un repère par élément, posé au centre de l'élément, dans "elements" de la page. Les catégories :
${CATEGORIES_COMPTEES.map((c) => `- ${DEFINITIONS_POUR_LIA[c]} ;`).join("\n")}
Sur un plan d'étage, une porte se reconnaît à son arc d'ouverture (un quart de cercle) : le repère se pose au milieu de l'ouverture, entre ses deux montants. Une porte palière est la porte d'un logement qui donne sur la cage d'escalier ; la porte d'entrée d'immeuble est la porte extérieure de la cage. Une fenêtre en plan : au milieu de l'ouverture dans le mur ; en élévation : au centre de son cadre.
Puis, au niveau de la réponse, "comptages" : une entrée par catégorie présente sur les pages, avec le nombre d'éléments du BÂTIMENT. Un plan d'« étage type » vaut pour chaque étage qu'il représente (son titre le dit : « Étage type (2e au 5e) » vaut 4 étages) : multiplie, et écris la multiplication dans "detail" (« 2 par palier × 4 étages (étage type, 2e au 5e) = 8 »). Une fenêtre vue sur une élévation et sur un plan d'étage ne se compte qu'une fois. "surface" (fenêtres seulement) : la somme de leurs surfaces en m², si les cotes la donnent, sinon null. "pages" : les numéros des pages où l'on a compté. Une catégorie que les pages ne montrent pas ne figure pas dans "comptages" : n'invente rien.

CE QU'IL FAUT DESSINER
- Un diagnostic mesure l'EXISTANT. Sur un plan qui distingue l'existant du projet (légende « Existant / Nouveau / À démolir », traits de couleur), dessine les contours de l'existant : ignore l'isolation extérieure projetée, les surépaisseurs et les ajouts dessinés en « nouveau ».
- Sur une élévation : la façade, zone "facade" : le contour extérieur brut du mur, du terrain fini (ou du haut du socle s'il est distinct) jusqu'au haut de l'acrotère ou à l'égout du toit, sans découper les ouvertures. Puis CHAQUE fenêtre et CHAQUE porte comme zone à part, au contour extérieur du cadre (le vide de maçonnerie), pour que la façade moins ses ouvertures se calcule. Une ouverture cotée garde ses cotes dans "cotes" sous la forme « 1.20 × 1.30 », largeur puis hauteur, en mètres (« 120×130 » en centimètres s'écrit « 1.20 × 1.30 »), et leur produit dans "valeurCotee". La toiture visible en élévation seulement si elle fait partie de la façade dessinée.
- ANGLES ARRONDIS. Un angle arrondi (ou en pan coupé) se voit sur les deux élévations voisines : dessiné sur les deux, il compterait deux fois. Sur chaque élévation, procède ainsi :
  1. Repère, aux deux bouts du dessin, les parties courbes : une bande de fenêtres d'angle, des montants serrés, un trait vertical qui marque la naissance de la courbe.
  2. La zone "facade" de la façade plane s'arrête à la naissance de chaque courbe, à gauche comme à droite : elle ne contient JAMAIS de partie courbe.
  3. La partie courbe à GAUCHE du dessin devient sa propre zone "facade", libellée « Angle arrondi, à gauche de la façade sud » (avec le nom de la façade), du terrain au haut du mur, avec "developpement": 1.57. Chacune de ses fenêtres et portes est une zone à part, avec "developpement": 1.57 elle aussi.
  4. La partie courbe à DROITE du dessin ne se dessine pas, ni elle ni ses fenêtres : elle sera dessinée sur l'élévation voisine, où elle apparaît à gauche.
  Partout ailleurs, "developpement" vaut null.
- Sur un plan d'étage : l'emprise, zone "emprise" : le contour extérieur des murs de façade, au nu extérieur ; une emprise par corps de bâtiment dessiné sur la feuille (une annexe, un dépôt ou un garage accolé ont la leur : « Emprise du dépôt »). La dalle (surface intérieure brute, au nu intérieur des murs de façade) si elle se lit clairement. Puis CHAQUE local fermé, zone "piece" : le contour au nu intérieur de ses murs et cloisons, en suivant les décrochements, une baie de porte se fermant dans l'alignement du mur. Une pièce dont le nom n'est pas écrit garde un libellé descriptif (« Local sans nom, au nord »). Un séjour ouvert sur la cuisine sans cloison entre eux est une seule pièce, au nom des deux (« Séjour, cuisine »).
- La cage d'escalier est TOUJOURS une zone "piece", même sans nom écrit et même ouverte sur le palier : libellé « Cage d'escalier », contour au nu intérieur des murs de la cage, volées, paliers intermédiaires et jour compris. Si le palier d'étage est écrit à part sur le plan (« Palier »), dessine-le à part et arrête la cage à sa limite : les deux zones se touchent sans se recouvrir. Une gaine d'ascenseur est une zone "piece" « Ascenseur ».
- Les garde-corps extérieurs, zone "garde_corps", mesure "longueur" : sur le plan d'étage, le long du bord du balcon, de la loggia ou de la terrasse, un segment par tronçon droit (le front et chaque retour) ; pas en élévation, où ils se compteraient une seconde fois. Libellé : « Garde-corps du balcon, 1er, front ». Comptent aussi, sur le plan du niveau où ils se trouvent, ceux d'une terrasse, d'une cour anglaise, d'un escalier extérieur ou d'un mur bas, même hors de l'emprise du bâtiment (« Garde-corps de la terrasse, sous-sol, côté rue »).
- Les descentes d'eau pluviale, zone "descente", mesure "longueur" : sur l'élévation, de la naissance sous la toiture jusqu'au pied, une zone par descente. Une descente à l'angle de deux façades se trace sur l'élévation où elle est à gauche.
- Sur un plan de toiture : chaque pan de toiture.
- Sur une coupe : rien, sauf une surface évidente et utile au métré.
- Sur un plan de situation (ou un extrait cadastral, une page de garde, une légende) : RIEN, ni zone ni repère, et pas de cote de contrôle : la feuille sera écartée du métré. Donne-lui son type et dis dans sa remarque pourquoi elle est écartée.

RÈGLES
1. Ne rien inventer : une zone qui n'est pas dessinée ne se propose pas, une cote illisible ne se devine pas.
2. Préférer les cotes imprimées : quand elles existent, place les points en accord avec elles et remplis "valeurCotee".
3. Rien hors du dessin : le cartouche, la légende, les cotes, les textes et le cadre de la feuille ne sont pas des zones.
4. Confiance basse dès que le contour est douteux (trait peu lisible, photo de travers, élément caché ou coupé), haute seulement quand le contour est net et que les cotes le confirment.
5. Au plus 200 zones en tout, et au plus 400 repères.
6. N'utilise jamais le tiret cadratin.
7. Un angle arrondi ne se dessine qu'à GAUCHE de son élévation, en zone "facade" à part avec "developpement": 1.57 ; à droite, ni lui ni ses fenêtres (voir ANGLES ARRONDIS).

OUVRAGES DU RELEVÉ (id | CFC | libellé | unité)
${liste}
${batiment ? `
LE BÂTIMENT, LU SUR TOUT LE JEU DE PLANS
Avant ce lot, toutes les feuilles du dossier ont été lues ensemble pour comprendre le bâtiment en trois dimensions. Voici ce qui en est ressorti :
${batiment}

Métre les feuilles de ce lot EN COHÉRENCE avec cette lecture : un élément vu sur une vue existe sur les autres, il se dessine une fois. Les angles arrondis listés se dessinent sur l'élévation où ils apparaissent à gauche, et nulle part ailleurs ; les ouvertures attendues sur une façade doivent s'y retrouver, une à une ; les garde-corps des balcons listés se tracent sur leur plan d'étage. Si une feuille contredit cette lecture, suis ce que la feuille dessine et dis-le dans sa remarque.
` : ""}
LE BÂTIMENT AU CARTOUCHE
Au niveau de la réponse, "projet" : ce que le cartouche dit du bâtiment, { "nom", "adresse" (rue et numéro), "npa", "localite", "canton" (deux lettres) }, chaque champ à null s'il n'est pas écrit. Ne le complète jamais de mémoire.

Réponds UNIQUEMENT par un objet JSON valide, sans texte autour :
{
 "projet": { "nom": "Immeuble Les Tilleuls", "adresse": "Chemin des Tilleuls 4", "npa": "1004", "localite": "Lausanne", "canton": "VD" },
 "pages": [
  {
   "page": ${exemple.numero}, "type": "elevation", "feuille": "A-201", "titre": "Façade sud", "niveau": null, "etagesIdentiques": null, "orientation": "sud",
   "echelle": "1:100", "echelleOu": "cartouche",
   "cote": { "texte": "12.40", "longueurM": 12.40, "p1": [412, 1236], "p2": [1102, 1236] },
   "zones": [
    { "type": "facade", "libelle": "Façade sud", "orientation": "sud", "mesure": "surface", "points": [[412, 1110], [1102, 1110], [1102, 676], [412, 676]], "releveId": null, "confiance": "haute", "valeurCotee": 96.72, "cotes": "12.40 × 7.80", "developpement": null, "remarque": null },
    { "type": "facade", "libelle": "Angle arrondi, à gauche de la façade sud", "orientation": "sud", "mesure": "surface", "points": [[352, 1110], [412, 1110], [412, 676], [352, 676]], "releveId": null, "confiance": "moyenne", "valeurCotee": null, "cotes": null, "developpement": 1.57, "remarque": "Partie courbe vue de côté." }
   ],
   "elements": [
    { "categorie": "fenetre", "point": [${Math.round(exemple.largeurImage * 0.3)}, ${Math.round(exemple.hauteurImage * 0.5)}], "libelle": "Fenêtre 1er étage, à gauche" }
   ],
   "remarque": null
  }
 ],
 "comptages": [
  { "categorie": "fenetre", "nombre": 14, "surface": 23.52, "detail": "4 au rez + 5 par étage × 2 étages = 14", "pages": [${exemple.numero}], "confiance": "haute" }
 ],
 "remarques": "ce qu'il faut vérifier, en deux phrases au plus, ou null"
}`;
}

// ---------------------------------------------------------------- validation

const texte = (max: number) =>
  z.union([z.string(), z.number()]).transform((s) => sansTiretCadratin(String(s).trim()).slice(0, max) || null)
    .nullable().optional().catch(null);

const zoneBrute = z.object({
  page: z.unknown().optional(),
  type: z.unknown().optional(),
  libelle: texte(120),
  orientation: texte(30),
  mesure: z.unknown().optional(),
  points: z.unknown().optional(),
  releveId: z.unknown().optional(),
  confiance: z.unknown().optional(),
  valeurCotee: z.unknown().optional(),
  cotes: texte(80),
  developpement: z.unknown().optional(),
  remarque: texte(300),
}).passthrough();

const pageBrute = z.object({
  page: z.unknown().optional(),
  type: z.unknown().optional(),
  feuille: texte(30),
  titre: texte(120),
  niveau: texte(40),
  etagesIdentiques: z.unknown().optional(),
  orientation: texte(30),
  echelle: z.unknown().optional(),
  echelleOu: texte(60),
  cote: z.unknown().optional(),
  zones: z.array(z.unknown()).optional().catch([]),
  elements: z.array(z.unknown()).optional().catch([]),
  remarque: texte(300),
}).passthrough();

const projetBrut = z.object({
  nom: texte(200), adresse: texte(200), npa: texte(10), localite: texte(120), canton: texte(10),
}).passthrough();

const analyseBrute = z.object({
  projet: z.unknown().optional(),
  pages: z.array(z.unknown()).optional().catch([]),
  zones: z.array(z.unknown()).optional().catch([]),
  elements: z.array(z.unknown()).optional().catch([]),
  comptages: z.unknown().optional(),
  remarques: texte(600),
}).passthrough();

const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Au-delà, la réponse ne décrit plus un plan mais un inventaire : le reste est écarté. */
export const MAX_ZONES = 200;
/** Un contour de plus de sommets n'est pas une zone de métré. */
const MAX_SOMMETS = 200;
/** Au-delà, les repères ne se lisent plus sur la page : le reste est écarté. */
export const MAX_REPERES = 400;
/** Deux repères de la même catégorie à moins de ce nombre de pixels désignent le même élément. */
const DOUBLON_PX = 8;

function typeDePage(v: unknown): TypePage {
  if (typeof v !== "string") return "autre";
  const t = sansAccents(v).replace(/[\s'-]+/g, "_");
  if ((TYPES_PAGE as readonly string[]).includes(t)) return t as TypePage;
  if (t.includes("etage") || t.includes("plan_du") || t === "plan" || t.includes("niveau")) return "plan_etage";
  if (t.includes("elevation") || t.includes("facade")) return "elevation";
  if (t.includes("coupe")) return "coupe";
  if (t.includes("toit")) return "toiture";
  if (t.includes("situation")) return "situation";
  return "autre";
}

/** Une catégorie comptée écrite par le modèle, ramenée à sa clé ; null si elle n'en est pas une. */
function categorieLue(v: unknown): CategorieComptee | null {
  if (typeof v !== "string") return null;
  const t = sansAccents(v).replace(/[\s'-]+/g, "_");
  return estUneCategorie(t) ? t : null;
}

function confianceLue(v: unknown): Confiance {
  if (typeof v !== "string") return "basse";
  const t = sansAccents(v);
  const anglais: Record<string, Confiance> = { high: "haute", medium: "moyenne", low: "basse" };
  return (CONFIANCES as readonly string[]).includes(t) ? (t as Confiance) : anglais[t] ?? "basse";
}

function nombre(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const t = v.replace(/[\s'’]/g, "").replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
  }
  return null;
}

function entier(v: unknown): number | null {
  const n = nombre(v);
  return n !== null && Number.isInteger(n) ? n : null;
}

/**
 * Un point dans l'image, ou la raison de son refus.
 *
 * Un point qui dépasse le bord d'un demi pour cent est ramené sur le bord :
 * le modèle vise un angle du dessin collé au cadre, l'écart ne dit rien. Au-delà,
 * le point est faux, et la zone avec lui.
 */
function pointLu(v: unknown, l: number, h: number): Point | string {
  let x: number | null = null, y: number | null = null;
  if (Array.isArray(v) && v.length === 2) { x = nombre(v[0]); y = nombre(v[1]); }
  else if (v && typeof v === "object" && "x" in v && "y" in v) { x = nombre((v as { x: unknown }).x); y = nombre((v as { y: unknown }).y); }
  if (x === null || y === null) return "un point n'est pas une paire de nombres";
  const tx = l * 0.005, ty = h * 0.005;
  if (x < -tx || y < -ty || x > l + tx || y > h + ty) return `un point tombe hors de l'image (${Math.round(x)}, ${Math.round(y)})`;
  return [Math.min(l, Math.max(0, x)), Math.min(h, Math.max(0, y))];
}

function aire(pts: Point[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    s += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return Math.abs(s) / 2;
}

function seCroisent(a: Point, b: Point, c: Point, d: Point): boolean {
  const o = (p: Point, q: Point, r: Point) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/** Un contour qui se recoupe (en huit, en nœud) n'a pas de surface qui veuille dire quelque chose. */
export function seRecoupe(pts: Point[]): boolean {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      // Côtés voisins : ils partagent un sommet, ce n'est pas un croisement.
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (seCroisent(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return true;
    }
  }
  return false;
}

/** Retire les sommets répétés : deux points à moins d'un pixel, et le premier recopié à la fin. */
function sansDoublons(pts: Point[]): Point[] {
  const r: Point[] = [];
  for (const p of pts) {
    const d = r[r.length - 1];
    if (!d || Math.hypot(p[0] - d[0], p[1] - d[1]) >= 1) r.push(p);
  }
  if (r.length > 2 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 1) r.pop();
  return r;
}

const LIBELLES_PAR_DEFAUT: Record<TypeZone, string> = {
  facade: "Façade", fenetre: "Fenêtre", porte: "Porte", toiture: "Toiture",
  emprise: "Emprise", dalle: "Dalle", mur: "Mur", piece: "Pièce", garde_corps: "Garde-corps", descente: "Descente d'eau pluviale", autre: "Zone",
};

/** Les zones qu'une partie courbe peut concerner : la façade et ses ouvertures. */
const TYPES_DEVELOPPES: readonly TypeZone[] = ["facade", "fenetre", "porte"];
/** Un quart de cercle vu sur l'une de ses faces : π/2. Au-delà, ce n'est plus une courbe d'angle. */
const DEVELOPPEMENT_MAX = 1.6;

/**
 * Le facteur de développement d'une zone, s'il a un sens.
 *
 * Il ne vaut que pour une façade ou une ouverture, entre 1 et π/2 ; 1 ne dit
 * rien et redevient null. Ailleurs, ou hors de ces bornes, il est écarté :
 * multiplier une surface par un facteur inventé la fausserait sans bruit.
 */
function developpementLu(v: unknown, type: TypeZone): number | null | "ecarte" {
  const n = nombre(v);
  if (n === null) return null;
  if (!TYPES_DEVELOPPES.includes(type) || n < 1 || n > DEVELOPPEMENT_MAX) return "ecarte";
  return n === 1 ? null : Math.round(n * 1000) / 1000;
}

/** Au-delà, une feuille ne représente plus des étages identiques mais une erreur de lecture. */
const ETAGES_IDENTIQUES_MAX = 60;

/**
 * Le nombre d'étages identiques d'une page.
 *
 * Seul un plan d'étage en représente plusieurs : une façade ou une coupe vaut
 * pour elle-même. Un nombre absurde (zéro, un demi, quatre-vingts) est
 * écarté plutôt que ramené : multiplier tout un étage par une valeur
 * inventée fausserait le métré entier, et l'utilisateur peut la corriger.
 */
function etagesIdentiquesLus(v: unknown, type: TypePage): number | null {
  if (type !== "plan_etage") return null;
  const n = entier(v);
  return n !== null && n >= 1 && n <= ETAGES_IDENTIQUES_MAX ? n : null;
}

/** Le cartouche lu, ou null s'il ne dit rien du bâtiment. */
function projetLu(v: unknown): ProjetLu | null {
  const p = projetBrut.safeParse(v);
  if (!p.success) return null;
  const d = p.data;
  const projet: ProjetLu = {
    nom: d.nom ?? null,
    adresse: d.adresse ?? null,
    npa: d.npa && /^\d{4}$/.test(d.npa) ? d.npa : null,
    localite: d.localite ?? null,
    canton: d.canton && /^[A-Za-z]{2}$/.test(d.canton) ? d.canton.toUpperCase() : null,
  };
  return Object.values(projet).some((x) => x !== null) ? projet : null;
}

/**
 * La réponse brute du modèle, validée.
 *
 * `pages` dit ce qui a été envoyé (numéros et tailles d'image), `releveIds`
 * les ouvrages qui pouvaient être suggérés. Rend null si la réponse n'a pas
 * la forme d'une analyse.
 */
export function validerAnalyse(brut: unknown, pages: PageEnvoyee[], releveIds: string[]): AnalysePlan | null {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return null;
  const lu = analyseBrute.safeParse(brut);
  if (!lu.success) return null;

  const envoyees = new Map(pages.map((p) => [p.numero, p]));
  const ouvrages = new Set(releveIds);
  const ecartees: ZoneEcartee[] = [];
  const zones: ZoneAnalysee[] = [];
  const pagesLues: PageAnalysee[] = [];
  const vues = new Set<number>();

  // Les zones peuvent arriver dans leur page (la forme demandée) ou à plat,
  // avec leur numéro de page : les deux se lisent.
  const aPlat: { brut: unknown; page: unknown }[] = (lu.data.zones ?? []).map((z) => ({
    brut: z, page: z && typeof z === "object" ? (z as { page?: unknown }).page : undefined,
  }));
  // Même tolérance pour les repères : dans leur page, ou à plat avec leur numéro.
  const reperesAPlat: { brut: unknown; page: unknown }[] = (lu.data.elements ?? []).map((e) => ({
    brut: e, page: e && typeof e === "object" ? (e as { page?: unknown }).page : undefined,
  }));

  for (const pb of lu.data.pages ?? []) {
    const p = pageBrute.safeParse(pb);
    if (!p.success) continue;
    // Une seule page envoyée : un numéro absent ou faux ne peut désigner qu'elle.
    let numero = entier(p.data.page);
    if ((numero === null || !envoyees.has(numero)) && pages.length === 1) numero = pages[0].numero;
    const envoyee = numero !== null ? envoyees.get(numero) : undefined;
    if (!envoyee || numero === null) {
      const n = (p.data.zones ?? []).length;
      if (n > 0) ecartees.push({ page: numero, libelle: null, raison: `${n} zone${n > 1 ? "s" : ""} sur une page qui n'a pas été envoyée` });
      continue;
    }
    for (const z of p.data.zones ?? []) aPlat.push({ brut: z, page: numero });
    for (const e of p.data.elements ?? []) reperesAPlat.push({ brut: e, page: numero });
    if (vues.has(numero)) continue;
    vues.add(numero);

    let cote: PageAnalysee["cote"] = null;
    let remarque = p.data.remarque ?? null;
    if (p.data.cote && typeof p.data.cote === "object") {
      const c = p.data.cote as Record<string, unknown>;
      const longueurM = nombre(c.longueurM);
      const p1 = pointLu(c.p1, envoyee.largeurImage, envoyee.hauteurImage);
      const p2 = pointLu(c.p2, envoyee.largeurImage, envoyee.hauteurImage);
      const raison = longueurM === null || longueurM < 0.1 || longueurM > 2000 ? "longueur invalide"
        : typeof p1 === "string" ? p1 : typeof p2 === "string" ? p2
        : Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) < 20 ? "extrémités trop proches pour contrôler l'échelle"
        : null;
      if (raison) remarque = [remarque, `Cote de contrôle écartée : ${raison}.`].filter(Boolean).join(" ");
      else cote = { texte: (texte(40).parse(c.texte) ?? String(longueurM)), longueurM: longueurM!, p1: p1 as Point, p2: p2 as Point };
    }

    const type = typeDePage(p.data.type);
    pagesLues.push({
      page: numero,
      type,
      feuille: p.data.feuille ?? null,
      titre: p.data.titre ?? null,
      niveau: type === "plan_etage" ? p.data.niveau ?? null : null,
      etagesIdentiques: etagesIdentiquesLus(p.data.etagesIdentiques, type),
      orientation: p.data.orientation ? p.data.orientation.toLowerCase() : null,
      echelle: echelleLue(p.data.echelle),
      echelleOu: p.data.echelleOu ?? null,
      cote,
      remarque,
    });
  }

  for (const { brut: zb, page } of aPlat) {
    const z = zoneBrute.safeParse(zb);
    if (!z.success) { ecartees.push({ page: null, libelle: null, raison: "zone illisible" }); continue; }
    const d = z.data;
    let numero = entier(page ?? d.page);
    if ((numero === null || !envoyees.has(numero)) && pages.length === 1) numero = pages[0].numero;
    const envoyee = numero !== null ? envoyees.get(numero) : undefined;
    const libelleBrut = d.libelle ?? null;
    const ecarter = (raison: string) => ecartees.push({ page: numero, libelle: libelleBrut, raison });

    if (!envoyee || numero === null) { ecarter("page qui n'a pas été envoyée"); continue; }
    if (zones.length >= MAX_ZONES) { ecarter(`au-delà de ${MAX_ZONES} zones`); continue; }

    const typeTexte = typeof d.type === "string" ? sansAccents(d.type).replace(/[\s-]+/g, "_") : "";
    if (!(TYPES_ZONE as readonly string[]).includes(typeTexte)) {
      ecarter(`type inconnu${typeTexte ? ` « ${String(d.type).slice(0, 30)} »` : ""}`);
      continue;
    }
    const type = typeTexte as TypeZone;

    if (!Array.isArray(d.points)) { ecarter("points absents"); continue; }
    if (d.points.length > MAX_SOMMETS) { ecarter(`plus de ${MAX_SOMMETS} sommets`); continue; }
    const lus = d.points.map((v) => pointLu(v, envoyee.largeurImage, envoyee.hauteurImage));
    const refus = lus.find((p): p is string => typeof p === "string");
    if (refus) { ecarter(refus); continue; }
    const points = sansDoublons(lus as Point[]);

    let mesure: "surface" | "longueur";
    if (d.mesure === undefined || d.mesure === null) mesure = points.length >= 3 ? "surface" : "longueur";
    else if (d.mesure === "surface" || d.mesure === "longueur") mesure = d.mesure;
    else { ecarter(`mesure inconnue « ${String(d.mesure).slice(0, 20)} »`); continue; }

    if (mesure === "surface") {
      if (points.length < 3) { ecarter("une surface demande au moins trois sommets distincts"); continue; }
      if (seRecoupe(points)) { ecarter("contour qui se recoupe"); continue; }
      // Une surface plus petite qu'un carré de quatre pixels, ou que le cent-millième de l'image, est un trait aplati.
      if (aire(points) < Math.max(16, envoyee.largeurImage * envoyee.hauteurImage * 1e-5)) { ecarter("contour aplati, sans surface"); continue; }
    } else {
      if (points.length !== 2) { ecarter("une longueur se donne par ses deux extrémités"); continue; }
      if (Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1]) < 4) { ecarter("longueur nulle"); continue; }
    }

    let remarque = d.remarque ?? null;
    let releveId: string | null = null;
    if (typeof d.releveId === "string" && d.releveId.trim()) {
      if (ouvrages.has(d.releveId.trim())) releveId = d.releveId.trim();
      else remarque = [remarque, "Ouvrage suggéré inconnu du relevé : rattachement retiré."].filter(Boolean).join(" ");
    }
    const valeur = nombre(d.valeurCotee);
    const developpement = developpementLu(d.developpement, type);
    if (developpement === "ecarte") remarque = [remarque, "Facteur de développement invraisemblable : ignoré."].filter(Boolean).join(" ");

    zones.push({
      page: numero,
      type,
      libelle: libelleBrut || LIBELLES_PAR_DEFAUT[type],
      orientation: d.orientation ? d.orientation.toLowerCase() : null,
      mesure,
      points,
      releveId,
      confiance: confianceLue(d.confiance),
      valeurCotee: valeur !== null && valeur > 0 && valeur < 1_000_000 ? valeur : null,
      cotes: d.cotes ?? null,
      developpement: developpement === "ecarte" ? null : developpement,
      remarque,
    });
  }

  // Un plan de situation n'a rien à métrer : ce que le modèle y aurait posé
  // part dans les écartées, en une ligne, et ne compte nulle part.
  const situations = new Set(pagesLues.filter((p) => p.type === "situation").map((p) => p.page));
  if (situations.size) {
    const avant = zones.length;
    const gardees = zones.filter((z) => !situations.has(z.page));
    if (gardees.length < avant) {
      ecartees.push({ page: null, libelle: null, raison: `${avant - gardees.length} zone${avant - gardees.length > 1 ? "s" : ""} sur un plan de situation, qui n'a rien à métrer` });
      zones.splice(0, zones.length, ...gardees);
    }
    for (const p of pagesLues) if (situations.has(p.page)) p.cote = null;
  }
  const elements = reperesValides(reperesAPlat.filter((r) => !situations.has(Number(r.page))), envoyees, pages, ecartees);
  const comptages = comptagesValides(lu.data.comptages, elements, envoyees, ecartees);

  pagesLues.sort((a, b) => a.page - b.page);
  return { pages: pagesLues, projet: projetLu(lu.data.projet), zones, elements, comptages, ecartees, remarques: lu.data.remarques ?? null };
}

/**
 * Les repères des éléments comptés, validés.
 *
 * Un repère est un point : il doit tomber dans l'image de sa page et
 * désigner une catégorie connue. Deux repères de la même catégorie presque
 * au même endroit désignent le même élément : le second est écarté, sans
 * quoi une porte vue deux fois serait comptée deux fois sur le plan.
 */
function reperesValides(
  aPlat: { brut: unknown; page: unknown }[],
  envoyees: Map<number, PageEnvoyee>,
  pages: PageEnvoyee[],
  ecartees: ZoneEcartee[],
): ElementRepere[] {
  const reperes: ElementRepere[] = [];
  let auDela = 0;
  for (const { brut, page } of aPlat) {
    if (!brut || typeof brut !== "object" || Array.isArray(brut)) { ecartees.push({ page: null, libelle: null, raison: "repère illisible" }); continue; }
    const r = brut as Record<string, unknown>;
    let numero = entier(page ?? r.page);
    if ((numero === null || !envoyees.has(numero)) && pages.length === 1) numero = pages[0].numero;
    const envoyee = numero !== null ? envoyees.get(numero) : undefined;
    const libelle = texte(80).parse(r.libelle);
    const ecarter = (raison: string) => ecartees.push({ page: numero, libelle: libelle ?? null, raison: `repère : ${raison}` });
    if (!envoyee || numero === null) { ecarter("page qui n'a pas été envoyée"); continue; }
    const categorie = categorieLue(r.categorie);
    if (!categorie) { ecarter(`catégorie inconnue${typeof r.categorie === "string" ? ` « ${r.categorie.slice(0, 30)} »` : ""}`); continue; }
    const point = pointLu(r.point ?? (r.x !== undefined ? { x: r.x, y: r.y } : undefined), envoyee.largeurImage, envoyee.hauteurImage);
    if (typeof point === "string") { ecarter(point); continue; }
    if (reperes.some((x) => x.page === numero && x.categorie === categorie && Math.hypot(x.point[0] - point[0], x.point[1] - point[1]) < DOUBLON_PX)) {
      ecarter("en double, au même endroit qu'un autre repère");
      continue;
    }
    if (reperes.length >= MAX_REPERES) { auDela++; continue; }
    reperes.push({ page: numero, categorie, point, libelle: libelle ?? null });
  }
  // Un seul motif pour tout ce qui dépasse le plafond : quatre cents lignes
  // identiques n'apprendraient rien de plus.
  if (auDela > 0) ecartees.push({ page: null, libelle: null, raison: `${auDela} repère${auDela > 1 ? "s" : ""} au-delà de ${MAX_REPERES}` });
  return reperes;
}

/**
 * Les totaux par catégorie, validés.
 *
 * Un total est un entier entre zéro et cinq mille ; ce qui n'en est pas un
 * est écarté avec ce qui a été lu. Les pages citées doivent avoir été
 * envoyées. Une catégorie donnée deux fois garde son premier total.
 *
 * Sans totaux dans la réponse mais avec des repères, on compte les repères :
 * c'est un minimum (un étage type n'y est pas multiplié), d'où la confiance
 * basse et la phrase qui le dit.
 */
function comptagesValides(
  brut: unknown,
  reperes: ElementRepere[],
  envoyees: Map<number, PageEnvoyee>,
  ecartees: ZoneEcartee[],
): ComptageAnalyse[] {
  const entrees: [unknown, unknown][] = Array.isArray(brut)
    ? brut.map((c) => [c && typeof c === "object" ? (c as { categorie?: unknown }).categorie : undefined, c])
    : brut && typeof brut === "object" ? Object.entries(brut as Record<string, unknown>) : [];
  const sortie: ComptageAnalyse[] = [];
  for (const [cle, c] of entrees.slice(0, 50)) {
    const categorie = categorieLue(cle);
    const ecarter = (raison: string) => ecartees.push({ page: null, libelle: typeof cle === "string" ? cle.slice(0, 40) : null, raison: `comptage : ${raison}` });
    if (!categorie) { ecarter("catégorie inconnue"); continue; }
    if (sortie.some((x) => x.categorie === categorie)) { ecarter("catégorie donnée deux fois"); continue; }
    const o = c && typeof c === "object" && !Array.isArray(c) ? (c as Record<string, unknown>) : { nombre: c };
    const n = nombre(o.nombre);
    if (n === null) { ecarter("nombre illisible"); continue; }
    if (n < 0) { ecarter(`nombre négatif (${n})`); continue; }
    if (!Number.isInteger(n)) { ecarter(`nombre non entier (${String(n).replace(".", ",")})`); continue; }
    if (n > NOMBRE_MAX) { ecarter(`nombre au-delà de ${NOMBRE_MAX} (${n})`); continue; }
    const sf = categorie === "fenetre" ? nombre(o.surface) : null;
    const pages = (Array.isArray(o.pages) ? o.pages : o.pages !== undefined ? [o.pages] : [])
      .map(entier).filter((p): p is number => p !== null && envoyees.has(p));
    sortie.push({
      categorie,
      nombre: n,
      surface: sf !== null && sf > 0 && sf <= SURFACE_MAX ? Math.round(sf * 100) / 100 : null,
      detail: texte(300).parse(o.detail) ?? null,
      pages: [...new Set(pages)].sort((a, b) => a - b),
      confiance: confianceLue(o.confiance),
    });
  }
  if (sortie.length === 0 && reperes.length > 0) {
    for (const categorie of CATEGORIES_COMPTEES) {
      const siens = reperes.filter((r) => r.categorie === categorie);
      if (siens.length === 0) continue;
      const pages = [...new Set(siens.map((r) => r.page))].sort((a, b) => a - b);
      sortie.push({
        categorie,
        nombre: siens.length,
        surface: null,
        detail: `${siens.length} repère${siens.length > 1 ? "s" : ""} sur ${pages.length > 1 ? "les pages" : "la page"} ${pages.join(", ")}, sans multiplication par des étages identiques`,
        pages,
        confiance: "basse",
      });
    }
  }
  return sortie.sort((a, b) => CATEGORIES_COMPTEES.indexOf(a.categorie) - CATEGORIES_COMPTEES.indexOf(b.categorie));
}
