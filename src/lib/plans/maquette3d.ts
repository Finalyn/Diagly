/**
 * La maquette 3D d'un jeu de plans, pour l'outil Métrés.
 *
 * Rien n'y est deviné par l'IA : la maquette se monte des seules formes
 * validées des plans d'étage, par géométrie. Une feuille donne un ou
 * plusieurs niveaux (un étage type vaut pour chaque étage qu'il représente),
 * à la hauteur réglée sur la feuille, sinon à celle de la fiche du dossier.
 *
 * Les murs sont ce que le plan noircit : l'emprise du bâtiment moins ses
 * pièces, cloisons comprises, plus les murs tracés à la main. Sans emprise,
 * elle se déduit des pièces, élargies d'un demi-mur. Deux pièces tracées bord
 * à bord (des caves séparées par des claires-voies, un hall et sa salle de
 * bains) reçoivent une cloison légère entre elles ; celles des caves se
 * montrent à part. Un « mur » trop épais pour en être un (un palier qu'on
 * n'a pas tracé) ne monte pas en bloc plein : il reste un sol à vérifier,
 * bordé d'un mur mince.
 *
 * Les murs d'une salle de bains, d'un WC ou d'une cuisine portent leur
 * faïence (revetements.ts), à sa hauteur, baies découpées. Les repères des portes
 * et des fenêtres percent les murs à leur place, chacun à sa hauteur : une
 * porte ou une porte-fenêtre depuis le sol, une fenêtre sur son allège, un
 * soupirail sous le plafond. Les cotes viennent du nom du repère
 * (« Soupirail 100×40 »), sinon de la lecture d'ensemble du jeu, qui dit
 * les baies de chaque niveau ; la hauteur des étages aussi. Les murs se
 * montent en bandes, d'une hauteur de baie à la suivante.
 *
 * Les niveaux se calent sur le corps principal du bâtiment, la plus grande
 * emprise de chaque feuille : une annexe (un garage, un dépôt accolé au rez)
 * ne tire pas son niveau de côté, elle reste à sa place à côté du bâtiment.
 * Quand la lecture d'ensemble donne son altitude (un dépôt au niveau de la
 * cour, 86 cm sous le rez) ou celle de son toit, l'annexe se monte à part,
 * à sa hauteur à elle.
 * Des feuilles dessinées au même endroit de leur page (un même jeu, une même
 * échelle) gardent cette place : un sous-sol plus grand que les étages
 * déborde du côté où il déborde. Sinon, chaque corps principal est centré
 * sur celui du rez.
 *
 * Coordonnées en mètres, celles du plan : x vers la droite, y vers le bas de
 * la feuille. Module pur, sans three.js : la vue (components/metres/Maquette3D.tsx)
 * ne fait que dessiner ce qu'il rend.
 */
import polygonClipping, { type Geom, type MultiPolygon, type Polygon } from 'polygon-clipping'
import type { PlanAnnotation, PlanPoint } from '../api-types'
import type { CategorieComptee } from '../base-cfc/comptages'
import { aireDeLaForme, echelleDePage, natureDuTrace } from '../plan-quantites'
import { nomDuRepere } from './analyse-ia'
import { COMBLES, lireEtages, nomDuNiveau } from './etages'
import { enAttente, estPdf, feuilleDe, multiplicateur } from './feuilles'
import { rangDuNiveau } from './niveaux'
import { classificationDe, HAUTEUR_PAR_DEFAUT, nomDEtage, nomDeLAnnexe, type PlanPourQuantites } from './quantites'
import { faienceDeLaPiece, type Faience } from './revetements'
import { affectationParDefaut, type CategorieSia416 } from './sia416'
import {
  ALLEGE, au, baieDuRepere, DALLE, LARGEURS, LINTEAU, PORTES, SOUS_PLAFOND, type LectureMaquette,
} from './baies'

export { ALLEGE, DALLE, LINTEAU, type LectureMaquette }

/** Épaisseur prêtée à un mur tracé en longueur, et demi-mur qui élargit les pièces quand il manque l'emprise. */
const MUR_TRACE = 0.2
const DEMI_MUR = 0.15
/** Jusqu'où une ouverture perce, de part et d'autre de son repère : assez pour traverser un mur de façade. */
const PERCEMENT = 0.9
/** Une cloison légère, posée entre deux pièces tracées bord à bord. */
const CLOISON = 0.08
/** Au-delà de cette épaisseur, un « mur » est un espace sans pièce tracée. */
const MUR_EPAIS = 0.9
/** Le mur qui borde un espace sans pièce tracée. */
const BORD_DU_VIDE = 0.15
/** La peau de faïence, posée contre le mur, au-delà d'une cloison s'il y en a une. */
const FAIENCE = 0.015
/** Deux pièces de séjour tracées bord à bord, sans porte entre elles, sont un même espace ouvert. */
const PIECES_OUVERTES = /\b(cuisines?|kitchenette|sejours?|salons?|salle a manger|coin repas|living)\b/
const CAVE = /\bcaves?\b/

/**
 * Au-delà de ce recouvrement (intersection sur union), deux corps principaux
 * sont dessinés au même endroit de leur page : on garde cette place.
 */
const MEME_PLACE = 0.5

/** La hauteur d'étage d'un niveau, selon la lecture d'ensemble. */
function hauteurLue(lecture: LectureMaquette | null, rang: number | null): number | null {
  if (!lecture || rang == null) return null
  const n = lecture.niveaux.find((x) => x.hauteur != null && x.hauteur >= 2 && x.hauteur <= 6 && rangDuNiveau(x.nom) === rang)
  return n?.hauteur ?? null
}

/** L'altitude du sol fini d'un niveau, selon la lecture d'ensemble ; le rez à 0 faute de mieux. */
function altitudeLue(lecture: LectureMaquette | null, rang: number | null): number | null {
  if (rang == null) return null
  const n = lecture?.niveaux.find((x) => x.altitude != null && rangDuNiveau(x.nom) === rang)
  return n?.altitude ?? (rang === 0 ? 0 : null)
}

const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Une altitude signée écrite dans un texte : « (-0.86) », « +2,56 ». */
const ALTITUDE = /([+\-\u2212])\s?(\d+(?:[.,]\d+)?)/g
const MOTS_DU_HAUT = /\b(toit|toiture|acrotere|couverture|sommet|faite)\b/g
const MOTS_DU_SOL = /\b(sol|niveau|cour|plancher|terrain|rez)\b/g

/**
 * Le sol et le haut d'un corps du bâtiment, en altitudes (le rez à 0) : ceux
 * que la lecture d'ensemble donne, sinon ceux que sa description écrit, une
 * altitude signée prenant le sens du mot qui la précède au plus près
 * (« à toit plat (+2.56) » : le haut ; « au niveau de la cour (-0.86) » : le sol).
 */
export function altitudesDuCorps(corps: { description: string | null; altitude?: number | null; sommet?: number | null }): { sol: number | null; haut: number | null } {
  let sol = corps.altitude ?? null
  let haut = corps.sommet ?? null
  const t = sansAccents(corps.description ?? '')
  for (const m of t.matchAll(ALTITUDE)) {
    const avant = t.slice(Math.max(0, m.index! - 40), m.index!)
    const dernier = (motif: RegExp) => Math.max(-1, ...[...avant.matchAll(motif)].map((x) => x.index!))
    const h = dernier(MOTS_DU_HAUT), s = dernier(MOTS_DU_SOL)
    if (h < 0 && s < 0) continue
    const v = Number(m[2].replace(',', '.')) * (m[1] === '+' ? 1 : -1)
    if (h > s) haut ??= v
    else sol ??= v
  }
  return { sol, haut }
}

/**
 * La place d'une annexe dans la hauteur de son niveau : le décalage de son
 * sol sur celui du niveau, et sa hauteur jusqu'au haut de son toit. null
 * quand la lecture n'en dit rien ou que le niveau n'a pas d'altitude connue.
 */
function placeDeLAnnexe(
  corps: { description: string | null; altitude?: number | null; sommet?: number | null } | undefined,
  altitudeDuNiveau: number | null,
  murDuNiveau: number,
): { dz: number; hauteur: number } | null {
  if (!corps || altitudeDuNiveau == null) return null
  const { sol, haut } = altitudesDuCorps(corps)
  if (sol == null && haut == null) return null
  const dz = au((sol ?? altitudeDuNiveau) - altitudeDuNiveau)
  const h = haut != null ? au(haut - (sol ?? altitudeDuNiveau)) : murDuNiveau
  // Une lecture incohérente (une annexe à 10 m sous son niveau, un toit sous le sol) ne déplace rien.
  if (Math.abs(dz) > 6 || h < 1.8 || h > 12) return null
  return { dz, hauteur: h }
}

/** Un point est-il dans une forme (trous exclus) ? */
function dansLaForme(p: Pt, forme: MultiPolygon): boolean {
  const dansLAnneau = (r: Pt[]) => {
    let dedans = false
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j]
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) dedans = !dedans
    }
    return dedans
  }
  return forme.some((poly) => dansLAnneau(poly[0] as Pt[]) && !poly.slice(1).some((t) => dansLAnneau(t as Pt[])))
}

/** La distance d'un point au bord d'une forme. */
const distanceALaForme = (p: Pt, forme: MultiPolygon) =>
  Math.min(Infinity, ...forme.flat().flatMap((r) => (r as Pt[]).map((a, i) => distanceAuSegment(p, a, r[(i + 1) % r.length] as Pt))))

export type Pt = [number, number]

export interface Piece3D {
  id: string
  nom: string
  contour: Pt[]
  trous: Pt[][]
  /** Surface au sol, en m², trous retirés. */
  surface: number
  sia: CategorieSia416 | null
  /** L'ouvrage du diagnostic que la pièce mesure, s'il y en a un. */
  itemId: string | null
  /** La faïence ou la crédence de ses murs, pour une pièce d'eau ou une cuisine. */
  faience?: Pick<Faience, 'libelle' | 'surface' | 'bas' | 'haut'>
}

export interface Ouverture3D {
  id: string
  nom: string
  categorie: CategorieComptee
  centre: Pt
  /** La direction du mur qu'elle perce, en radians, dans le repère du plan. */
  angle: number
  largeur: number
  porte: boolean
  /** Le bas et le haut de la baie, depuis le sol fini du niveau. */
  bas: number
  haut: number
}

/** Une tranche de murs, entre deux hauteurs comptées depuis le sol fini du niveau. */
export interface Bande3D {
  bas: number
  haut: number
  forme: MultiPolygon
}

/** La faïence (ou la crédence) d'une pièce, posée contre ses murs. */
export interface Faience3D {
  pieceId: string
  /** Le nom de la pièce. */
  nom: string
  /** « Faïence » ou « Crédence ». */
  libelle: string
  bas: number
  haut: number
  surface: number
  bandes: Bande3D[]
}

/** Un espace sans pièce tracée : un sol, bordé d'un mur mince, à vérifier sur le plan. */
export interface Vide3D {
  forme: MultiPolygon
  surface: number
}

/** Ce qu'un corps du bâtiment monte, en plus de sa dalle, ses murs, ses pièces et ses baies. */
interface Garnitures {
  /** Les cloisons de caves, en claire-voie ou en planches, montrées à part. */
  cloisons?: Bande3D[]
  vides?: Vide3D[]
  faiences?: Faience3D[]
}

/**
 * Une annexe montée à part, à sa propre hauteur : un dépôt au niveau de la
 * cour, plus bas que le rez qu'il jouxte. Ses murs, ses pièces et ses baies
 * comptent depuis son sol fini à elle.
 */
export interface Annexe3D extends Garnitures {
  nom: string
  /** Le décalage de son sol sur celui du niveau, en mètres : -0,86 pour un dépôt 86 cm plus bas. */
  dz: number
  /** De son sol fini au haut de ses murs. */
  hauteur: number
  dalle: MultiPolygon
  murs: Bande3D[]
  pieces: Piece3D[]
  ouvertures: Ouverture3D[]
}

/** Ce qu'une feuille donne à monter : la même pour chaque étage qu'elle représente. */
export interface Feuille3D extends Garnitures {
  /** `planId#page` */
  cle: string
  nom: string
  hauteur: number
  dalle: MultiPolygon
  murs: Bande3D[]
  pieces: Piece3D[]
  ouvertures: Ouverture3D[]
  /** Les annexes de la feuille montées à part ; absentes, elles font partie du niveau. */
  annexes?: Annexe3D[]
}

export interface Niveau3D {
  rang: number
  nom: string
  /** Le pied de la dalle du niveau, en mètres, le rez à 0. */
  z: number
  feuille: Feuille3D
}

export interface Maquette3D {
  niveaux: Niveau3D[]
  /** Les feuilles d'étage qu'on n'a pas pu monter, et pourquoi. */
  ecartees: { nom: string; raison: string }[]
  /** L'encombrement de la maquette : x et y du plan, z en hauteur. */
  boite: { x0: number; y0: number; x1: number; y1: number; z0: number; z1: number }
}

export interface OptionsMaquette {
  /** Hauteur d'étage de la fiche du dossier ; HAUTEUR_PAR_DEFAUT sans elle. */
  hauteurDuDossier?: number | null
  /** La lecture d'ensemble du jeu ; sans elle, celle que portent les feuilles. */
  lecture?: LectureMaquette | null
}

/** Un rectangle tourné : `largeur` le long de `angle`, `profondeur` en travers. */
function rectangle(c: Pt, angle: number, largeur: number, profondeur: number): Polygon {
  const ux = Math.cos(angle), uy = Math.sin(angle)
  const nx = -uy, ny = ux
  const l = largeur / 2, p = profondeur / 2
  return [[
    [c[0] - ux * l - nx * p, c[1] - uy * l - ny * p],
    [c[0] + ux * l - nx * p, c[1] + uy * l - ny * p],
    [c[0] + ux * l + nx * p, c[1] + uy * l + ny * p],
    [c[0] - ux * l + nx * p, c[1] - uy * l + ny * p],
  ]]
}

/** Au micron : deux coins presque confondus (0,26 et 0,2599999999999998) font échouer les unions. */
const auMicron = (v: number) => Math.round(v * 1e6) / 1e6

/** Un segment épaissi, prolongé d'une demi-épaisseur à chaque bout pour que deux segments se rejoignent. */
function segmentEpais(a: Pt, b: Pt, epaisseur: number): Polygon | null {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (l < 1e-6) return null
  const r = rectangle([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Math.atan2(b[1] - a[1], b[0] - a[0]), l + epaisseur, epaisseur)
  return r.map((anneau) => anneau.map(([x, y]) => [auMicron(x), auMicron(y)] as Pt))
}

/** Le résultat d'un calcul de forme, ou `sinon` quand la forme est illisible. */
function sur<T>(calcul: () => T, sinon: T): T {
  try {
    return calcul()
  } catch {
    return sinon
  }
}

/** Le polygone élargi de `d` de chaque côté de ses bords, angles carrés. */
function elargir(contour: Pt[], d: number): Geom {
  const bords = contour.map((p, i) => segmentEpais(p, contour[(i + 1) % contour.length], 2 * d)).filter((x): x is Polygon => !!x)
  return polygonClipping.union([contour], ...bords)
}

function aire(anneau: Pt[]): number {
  let s = 0
  for (let i = 0; i < anneau.length; i++) {
    const p = anneau[i], q = anneau[(i + 1) % anneau.length]
    s += p[0] * q[1] - q[0] * p[1]
  }
  return Math.abs(s) / 2
}

function distanceAuSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

/** La direction du bord le plus proche d'un point : celle du mur qu'une ouverture perce. */
function directionLaPlusProche(p: Pt, anneaux: Pt[][]): number {
  let meilleure = Infinity
  let angle = 0
  for (const r of anneaux) {
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length]
      const d = distanceAuSegment(p, a, b)
      if (d < meilleure) { meilleure = d; angle = Math.atan2(b[1] - a[1], b[0] - a[0]) }
    }
  }
  return angle
}

const deplacer = (m: MultiPolygon, dx: number, dy: number): MultiPolygon =>
  m.map((poly) => poly.map((anneau) => anneau.map(([x, y]) => [x + dx, y + dy] as Pt)))

/** Une feuille montée, déplacée tout entière : dalle, murs, pièces et ouvertures. */
function deplacerFeuille(f: Feuille3D, dx: number, dy: number): Feuille3D {
  const ici = ([x, y]: Pt): Pt => [x + dx, y + dy]
  const bandes = (bs: Bande3D[]) => bs.map((b) => ({ ...b, forme: deplacer(b.forme, dx, dy) }))
  const corps = <C extends Pick<Feuille3D, 'dalle' | 'murs' | 'pieces' | 'ouvertures'> & Garnitures>(c: C): C => ({
    ...c,
    dalle: deplacer(c.dalle, dx, dy),
    murs: bandes(c.murs),
    pieces: c.pieces.map((p) => ({ ...p, contour: p.contour.map(ici), trous: p.trous.map((t) => t.map(ici)) })),
    ouvertures: c.ouvertures.map((o) => ({ ...o, centre: ici(o.centre) })),
    ...(c.cloisons ? { cloisons: bandes(c.cloisons) } : {}),
    ...(c.vides ? { vides: c.vides.map((v) => ({ ...v, forme: deplacer(v.forme, dx, dy) })) } : {}),
    ...(c.faiences ? { faiences: c.faiences.map((f) => ({ ...f, bandes: bandes(f.bandes) })) } : {}),
  })
  const g = corps(f)
  return f.annexes ? { ...g, annexes: f.annexes.map(corps) } : g
}

/**
 * Les murs en bandes, d'une hauteur de baie à la suivante, de `depuis` à
 * `sol` : chaque bande retire les baies qui la traversent.
 */
function bandesDeMurs(murs: MultiPolygon, ouvertures: Ouverture3D[], sol: number, depuis = 0): Bande3D[] {
  if (!murs.length) return []
  const percement = (o: Ouverture3D) => rectangle(o.centre, o.angle, o.largeur, PERCEMENT * 2)
  const coupes = [...new Set([depuis, sol, ...ouvertures.flatMap((o) => [o.bas, o.haut])])]
    .filter((z) => z >= depuis && z <= sol)
    .sort((p, q) => p - q)
  const bandes: Bande3D[] = []
  for (let k = 0; k + 1 < coupes.length; k++) {
    const bas = coupes[k], haut = coupes[k + 1]
    const traversent = ouvertures.filter((o) => o.bas <= bas + 1e-6 && o.haut >= haut - 1e-6).map(percement)
    bandes.push({ bas, haut, forme: traversent.length ? polygonClipping.difference(murs, ...traversent) : murs })
  }
  return bandes
}

/** Les bords d'une forme, épaissis de `r` de chaque côté. */
function bordsEpaissis(m: MultiPolygon, r: number): Polygon[] {
  return m.flat().flatMap((anneau) => (anneau as Pt[]).map((p, i, a) => segmentEpais(p, a[(i + 1) % a.length], 2 * r))).filter((x): x is Polygon => !!x)
}

/** La forme rognée de `r` sur tous ses bords. */
function rogner(m: MultiPolygon, r: number): MultiPolygon {
  const b = bordsEpaissis(m, r)
  return b.length ? polygonClipping.difference(m, ...b) : m
}

/**
 * Les espaces sans pièce tracée, dans la masse des murs : ce qui y est plus
 * épais que MUR_EPAIS (un palier, un sas qu'on n'a pas tracés), sur 1 m² au
 * moins. Ouverture morphologique : la masse rognée de la demi-épaisseur, puis
 * regonflée d'autant.
 */
function espacesSansPiece(murs: MultiPolygon): MultiPolygon {
  try {
    const r = MUR_EPAIS / 2
    const noyau = rogner(murs, r)
    if (surfaceDe(noyau) < 1e-3) return []
    const b = bordsEpaissis(noyau, r)
    const regonfle = polygonClipping.intersection(b.length ? polygonClipping.union(noyau, ...b) : noyau, murs)
    return regonfle.filter((poly) => surfaceDe([poly]) >= 1)
  } catch {
    return []
  }
}

/** Les cloisons entre pièces tracées bord à bord ; `cave` pour celles qui ferment une cave. */
function cloisonsEntrePieces(pieces: { nom: string; poly: Polygon }[], portes: Pt[]): { forme: MultiPolygon; cave: boolean }[] {
  const boites = pieces.map(({ poly }) => {
    const xs = poly[0].map((q) => q[0]), ys = poly[0].map((q) => q[1])
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
  })
  const elargies = pieces.map(({ poly }) => sur<Geom | null>(() => elargir(poly[0] as Pt[], CLOISON / 2), null))
  const r: { forme: MultiPolygon; cave: boolean }[] = []
  for (let i = 0; i < pieces.length; i++) {
    for (let j = i + 1; j < pieces.length; j++) {
      const a = boites[i], b = boites[j]
      if (a.x0 > b.x1 + CLOISON || b.x0 > a.x1 + CLOISON || a.y0 > b.y1 + CLOISON || b.y0 > a.y1 + CLOISON) continue
      const ei = elargies[i], ej = elargies[j]
      if (!ei || !ej) continue
      try {
        const zone = polygonClipping.intersection(ei, ej)
        // Un contact d'au moins 25 cm ; deux pièces qui se recouvrent sont une erreur de tracé, pas une cloison.
        if (surfaceDe(zone) < 0.25 * CLOISON) continue
        if (surfaceDe(polygonClipping.intersection([pieces[i].poly[0]], [pieces[j].poly[0]])) > 0.5) continue
        const ni = sansAccents(pieces[i].nom), nj = sansAccents(pieces[j].nom)
        const ouvert = PIECES_OUVERTES.test(ni) && PIECES_OUVERTES.test(nj)
        if (ouvert && !portes.some((p) => distanceALaForme(p, zone) < PERCEMENT || dansLaForme(p, zone))) continue
        r.push({ forme: zone, cave: CAVE.test(ni) || CAVE.test(nj) })
      } catch {
        // Une forme illisible : pas de cloison plutôt qu'une maquette cassée.
      }
    }
  }
  return r
}

/**
 * La faïence d'une pièce en volumes : une peau contre ses murs carrelés (au-delà
 * d'une cloison s'il y en a une), de sa hauteur, baies découpées.
 */
function peauDeFaience(piece: Polygon, f: Faience, cloisons: MultiPolygon | null, ouvertures: Ouverture3D[]): Bande3D[] {
  try {
    const bords = f.murs.map(([a, b]) => segmentEpais(a, b, 2 * (CLOISON / 2 + FAIENCE))).filter((x): x is Polygon => !!x)
    if (!bords.length) return []
    let peau = polygonClipping.intersection([piece[0]], polygonClipping.union(bords[0], ...bords.slice(1)))
    if (cloisons?.length) peau = polygonClipping.difference(peau, cloisons)
    // Sans cloison, la peau prend toute l'épaisseur gardée ; contre le mur, seule sa face se voit.
    return bandesDeMurs(peau, ouvertures, f.haut, f.bas)
  } catch {
    return []
  }
}

/** Le milieu de l'encombrement d'une forme. */
function milieu(m: MultiPolygon): Pt {
  const pts = m.flat(2)
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
}

/** Intersection sur union : 1 quand deux formes se superposent exactement, 0 quand elles ne se touchent pas. */
function recouvrement(a: MultiPolygon, b: MultiPolygon): number {
  const union = surfaceDe(polygonClipping.union(a, b))
  return union > 0 ? surfaceDe(polygonClipping.intersection(a, b)) / union : 0
}

/** Une feuille d'étage lue, dans les coordonnées de sa page, avant d'être calée et rangée parmi les niveaux. */
interface FeuilleLue {
  feuille: Feuille3D
  /** Le corps principal : la plus grande emprise de la feuille, sur laquelle les niveaux se calent. */
  principal: MultiPolygon
  rangs: number[] | null
  multiplicateur: number
}

/**
 * Ce qu'une feuille d'étage donne à monter, ou la raison pour laquelle elle
 * ne donne rien. null : la feuille n'est pas un plan d'étage, ou ne porte ni
 * pièce ni emprise validée.
 */
function lireFeuille(
  { plan, feuilles }: PlanPourQuantites,
  page: number,
  annotations: PlanAnnotation[],
  hauteurDefaut: number,
  lecture: LectureMaquette | null,
): FeuilleLue | { raison: string; nom: string } | null {
  const x = feuilleDe(feuilles, page)
  if (x.type && x.type !== 'plan_etage') return null
  const nom = nomDEtage(feuilles, page, plan.name, estPdf(plan))
  const validees = annotations.filter((a) => !enAttente(a))
  const pieces = validees.filter((a) => classificationDe(a) === 'pieces' && natureDuTrace(a) === 'surface')
  const emprises = validees.filter((a) => a.typeZone === 'emprise' && natureDuTrace(a) === 'surface')
  if (!pieces.length && !emprises.length) return null
  const echelle = echelleDePage(plan, page)
  if (!echelle) return { nom, raison: 'sans échelle' }

  const m = (p: PlanPoint): Pt => [p.x / echelle, p.y / echelle]
  const anneau = (pts: PlanPoint[]) => pts.map(m)

  try {
    const polysPieces: Polygon[] = pieces.map((a) => [anneau(a.points), ...(a.trous ?? []).map(anneau)])
    const lesPieces = polysPieces.length ? polygonClipping.union(polysPieces[0], ...polysPieces.slice(1)) : []

    // Les murs tracés à la main : un trait en longueur prend l'épaisseur d'un mur, une surface reste ce qu'elle est.
    const traces: Polygon[] = []
    for (const a of validees.filter((v) => classificationDe(v) === 'murs')) {
      const pts = anneau(a.points)
      if (natureDuTrace(a) === 'surface') traces.push([pts])
      else for (let i = 0; i + 1 < pts.length; i++) {
        const s = segmentEpais(pts[i], pts[i + 1], MUR_TRACE)
        if (s) traces.push(s)
      }
    }

    // L'emprise : celle du plan, sinon les pièces élargies d'un demi-mur ; les murs tracés en font partie.
    const bases: Geom[] = emprises.length
      ? emprises.map((a) => [anneau(a.points)] as Polygon)
      : polysPieces.map((p) => elargir(p[0], DEMI_MUR))
    const emprise = polygonClipping.union(bases[0], ...bases.slice(1), ...traces)
    const mursBruts = traces.length
      ? polygonClipping.union(polygonClipping.difference(emprise, lesPieces), ...traces)
      : polygonClipping.difference(emprise, lesPieces)

    // Les espaces sans pièce tracée : un sol à vérifier, bordé d'un mur mince, plutôt qu'un bloc plein.
    // Les cloisons entre pièces tracées bord à bord ; celles des caves à part, les autres avec les murs.
    // Une forme illisible ici ne casse pas la feuille : elle se monte comme avant, sans ces garnitures.
    const portes = validees.flatMap((a) => (a.type === 'repere' && a.repere && PORTES.includes(a.repere.categorie) && a.points[0] ? [m(a.points[0])] : []))
    const { murs, vides, desCaves, toutesCloisons } = sur(() => {
      const espaces = espacesSansPiece(mursBruts)
      const vides = espaces.length ? rogner(espaces, BORD_DU_VIDE) : []
      const cloisons = cloisonsEntrePieces(pieces.map((a, i) => ({ nom: (a.proposition?.libelle ?? a.text ?? '').trim(), poly: polysPieces[i] })), portes)
      const unir = (xs: MultiPolygon[]): MultiPolygon | null => (xs.length ? polygonClipping.union(xs[0], ...xs.slice(1)) : null)
      const desCaves = unir(cloisons.filter((c) => c.cave).map((c) => c.forme))
      const legeres = cloisons.filter((c) => !c.cave).map((c) => c.forme)
      let murs = vides.length ? polygonClipping.difference(mursBruts, vides) : mursBruts
      if (legeres.length) murs = polygonClipping.union(murs, ...legeres)
      if (desCaves) murs = polygonClipping.difference(murs, desCaves)
      return { murs, vides, desCaves, toutesCloisons: unir(cloisons.map((c) => c.forme)) }
    }, { murs: mursBruts, vides: [] as MultiPolygon, desCaves: null as MultiPolygon | null, toutesCloisons: null as MultiPolygon | null })

    // Le niveau, et sa hauteur : celle réglée sur la feuille, sinon celle des coupes (lecture d'ensemble), sinon celle du dossier.
    const rangs = lireEtages(x.niveau) ?? (() => {
      const r = rangDuNiveau(nom)
      return r != null && r !== 60 ? [r] : null
    })()
    const rang = rangs?.[0] ?? null
    const hauteur = x.hauteurEtage != null && x.hauteurEtage > 0 ? x.hauteurEtage : hauteurLue(lecture, rang) ?? hauteurDefaut
    const sol = au(Math.max(LINTEAU + SOUS_PLAFOND, hauteur - DALLE))

    // Le corps principal : la plus grande emprise tracée, sans les annexes ; sans emprise, tout le niveau.
    const anneaux = emprises.map((a) => ({ a, r: anneau(a.points) }))
    const principale = anneaux.reduce<(typeof anneaux)[number] | null>((g, e) => (!g || aire(e.r) > aire(g.r) ? e : g), null)
    const principal: MultiPolygon = principale ? [[principale.r]] : emprise

    // Les annexes dont la lecture d'ensemble dit l'altitude se montent à part :
    // ce qui de leur emprise déborde du corps principal, à leur propre hauteur.
    const corpsLus = (lecture?.corps ?? []).slice(1)
    const altitudeDuNiveau = altitudeLue(lecture, rang)
    const separees = anneaux.filter((e) => e !== principale).flatMap((e) => {
      const nomAnnexe = nomDeLAnnexe((e.a.proposition?.libelle ?? e.a.text ?? '').trim(), corpsLus.map((c) => c.nom.trim()))
      const place = placeDeLAnnexe(corpsLus.find((c) => c.nom.trim() === nomAnnexe), altitudeDuNiveau, sol)
      if (!place) return []
      const seule = polygonClipping.difference([e.r], principal)
      return surfaceDe(seule) > 0.5 ? [{ nom: nomAnnexe, seule, ...place }] : []
    })
    const horsDuNiveau = separees.length ? polygonClipping.union(separees[0].seule, ...separees.slice(1).map((s) => s.seule)) : null
    const dalleDuNiveau = horsDuNiveau ? polygonClipping.difference(emprise, horsDuNiveau) : emprise

    // Chaque pièce et chaque baie à son corps : l'annexe où elle tombe (une baie de sa façade, un peu dehors, aussi), sinon le niveau.
    const annexeDeLaPiece = polysPieces.map((p) => separees.findIndex((s) => {
      const a = surfaceDe([p])
      return a > 0 && surfaceDe(polygonClipping.intersection([p], s.seule)) > a / 2
    }))
    const annexeDuPoint = (c: Pt) => {
      const k = separees.findIndex((s) => dansLaForme(c, s.seule))
      if (k >= 0 || !separees.length || dansLaForme(c, dalleDuNiveau)) return k
      const d = separees.map((s) => distanceALaForme(c, s.seule))
      const j = d.indexOf(Math.min(...d))
      return d[j] < PERCEMENT && d[j] < distanceALaForme(c, dalleDuNiveau) ? j : -1
    }

    // Les ouvertures, dans la direction du bord le plus proche, chacune à sa hauteur. Les bords de
    // chaque pièce, pas de leur union : entre deux caves tracées bord à bord, le bord commun disparaîtrait.
    const bords: Pt[][] = [...emprise.flat(), ...polysPieces.flat()]
    const ouvertures: Ouverture3D[] = []
    const ouverturesDesAnnexes: Ouverture3D[][] = separees.map(() => [])
    for (const a of validees) {
      const categorie = a.type === 'repere' ? a.repere?.categorie : undefined
      if (!categorie || !LARGEURS[categorie] || !a.points[0]) continue
      const centre = m(a.points[0])
      const k = annexeDuPoint(centre)
      const baie = baieDuRepere(categorie, a.text ?? '', lecture, rang, k >= 0 ? separees[k].hauteur : sol)
      if (!baie) continue
      ;(k >= 0 ? ouverturesDesAnnexes[k] : ouvertures).push({
        id: a.id, nom: nomDuRepere(a), categorie, centre, angle: directionLaPlusProche(centre, bords), largeur: baie.largeur,
        porte: baie.porte, bas: baie.bas, haut: baie.haut,
      })
    }

    // Les pièces, et la faïence de celles qui en ont, contre leurs murs, baies de leur corps découpées.
    const faiences: Faience3D[][] = [[], ...separees.map(() => [])]
    const pieces3d: Piece3D[] = pieces.map((a, i) => {
      const [contour, ...trous] = polysPieces[i]
      const nomPiece = (a.proposition?.libelle ?? a.text ?? '').trim() || `Pièce ${i + 1}`
      const k = annexeDeLaPiece[i]
      const baies = k >= 0 ? ouverturesDesAnnexes[k] : ouvertures
      const f = faienceDeLaPiece(polysPieces[i] as Pt[][], nomPiece, baies, k >= 0 ? separees[k].hauteur : sol)
      if (f) {
        faiences[k + 1].push({
          pieceId: a.id, nom: nomPiece, libelle: f.libelle, bas: f.bas, haut: f.haut, surface: f.surface,
          bandes: peauDeFaience(polysPieces[i], f, toutesCloisons, baies),
        })
      }
      return {
        id: a.id,
        nom: nomPiece,
        contour,
        trous,
        surface: aireDeLaForme(a) / (echelle * echelle),
        sia: a.sia416 ?? affectationParDefaut(nomPiece),
        itemId: a.itemId ?? null,
        ...(f ? { faience: { libelle: f.libelle, surface: f.surface, bas: f.bas, haut: f.haut } } : {}),
      }
    })

    // Les garnitures d'un corps : ses cloisons de caves, ses espaces sans pièce, ses faïences.
    const garnitures = (dans: (x: MultiPolygon) => MultiPolygon, baies: Ouverture3D[], solDuCorps: number, fs: Faience3D[]): Garnitures => {
      const caves = desCaves ? sur(() => dans(desCaves), []) : []
      const sesVides = (vides.length ? sur(() => dans(vides), []) : []).map((poly) => ({ forme: [poly], surface: surfaceDe([poly]) })).filter((v) => v.surface >= 0.5)
      return {
        ...(caves.length ? { cloisons: sur(() => bandesDeMurs(caves, baies, solDuCorps), []) } : {}),
        ...(sesVides.length ? { vides: sesVides } : {}),
        ...(fs.length ? { faiences: fs } : {}),
      }
    }
    const horsAnnexes = (x: MultiPolygon) => (horsDuNiveau ? polygonClipping.difference(x, horsDuNiveau) : x)

    const feuille: Feuille3D = {
      cle: `${plan.id}#${page}`,
      nom,
      hauteur,
      dalle: dalleDuNiveau,
      murs: bandesDeMurs(horsAnnexes(murs), ouvertures, sol),
      pieces: pieces3d.filter((_, i) => annexeDeLaPiece[i] < 0),
      ouvertures,
      ...garnitures(horsAnnexes, ouvertures, sol, faiences[0]),
      ...(separees.length ? {
        annexes: separees.map((s, k) => ({
          nom: s.nom,
          dz: s.dz,
          hauteur: s.hauteur,
          dalle: s.seule,
          murs: bandesDeMurs(polygonClipping.intersection(murs, s.seule), ouverturesDesAnnexes[k], s.hauteur),
          pieces: pieces3d.filter((_, i) => annexeDeLaPiece[i] === k),
          ouvertures: ouverturesDesAnnexes[k],
          ...garnitures((x) => polygonClipping.intersection(x, s.seule), ouverturesDesAnnexes[k], s.hauteur, faiences[k + 1]),
        })),
      } : {}),
    }
    return { feuille, principal, rangs, multiplicateur: multiplicateur(x) }
  } catch {
    // Une forme qui se recoupe elle-même : la feuille reste à plat plutôt que de casser la maquette.
    return { nom, raison: 'formes illisibles' }
  }
}

/** La maquette du jeu de plans : chaque feuille d'étage montée à son niveau. */
export function maquetteDuJeu(jeu: PlanPourQuantites[], options: OptionsMaquette = {}): Maquette3D {
  const hauteurDefaut = options.hauteurDuDossier && options.hauteurDuDossier > 0 ? options.hauteurDuDossier : HAUTEUR_PAR_DEFAUT
  const lecture = options.lecture ?? jeu.find((x) => x.feuilles.batiment)?.feuilles.batiment?.donnees ?? null
  const lues: FeuilleLue[] = []
  const ecartees: Maquette3D['ecartees'] = []

  for (const x of jeu) {
    const pdf = estPdf(x.plan)
    const parPage = new Map<number, PlanAnnotation[]>()
    for (const a of x.plan.annotations ?? []) {
      const page = pdf ? a.page ?? 1 : 1
      parPage.set(page, [...(parPage.get(page) ?? []), a])
    }
    for (const page of [...parPage.keys()].sort((p, q) => p - q)) {
      const r = lireFeuille(x, page, parPage.get(page)!, hauteurDefaut, lecture)
      if (!r) continue
      if ('raison' in r) ecartees.push(r)
      else lues.push(r)
    }
  }

  // Les feuilles se calent sur le corps principal du rez (sinon de la première
  // feuille) : à la même place si elles y sont dessinées, sinon centrées sur lui.
  const reference = lues.find((l) => l.rangs?.includes(0)) ?? lues[0]
  if (reference) {
    const origine = milieu(reference.principal)
    for (const l of lues) {
      const c = l === reference || recouvrement(l.principal, reference.principal) >= MEME_PLACE ? origine : milieu(l.principal)
      l.feuille = deplacerFeuille(l.feuille, -c[0], -c[1])
    }
  }

  // Chaque étage reçoit sa feuille : celles qui disent leurs étages d'abord,
  // les autres ensuite, au-dessus, autant d'étages que leur multiplicateur.
  const parRang = new Map<number, Feuille3D>()
  for (const l of lues.filter((y) => y.rangs)) {
    for (const r of l.rangs!) {
      if (!parRang.has(r)) parRang.set(r, l.feuille)
    }
  }
  let suivant = Math.max(-1, ...[...parRang.keys()].filter((r) => r < COMBLES)) + 1
  for (const l of lues.filter((y) => !y.rangs)) {
    for (let k = 0; k < l.multiplicateur; k++) {
      while (parRang.has(suivant)) suivant++
      parRang.set(suivant, l.feuille)
    }
  }

  // Les niveaux s'empilent dans l'ordre de leurs rangs : le rez à 0, les sous-sols dessous.
  const rangs = [...parRang.keys()].sort((p, q) => p - q)
  const niveaux: Niveau3D[] = []
  let haut = 0
  for (const r of rangs.filter((v) => v >= 0)) {
    const feuille = parRang.get(r)!
    niveaux.push({ rang: r, nom: Number.isInteger(r) ? nomDuNiveau(r) : feuille.nom, z: haut, feuille })
    haut += feuille.hauteur
  }
  let bas = 0
  for (const r of rangs.filter((v) => v < 0).reverse()) {
    const feuille = parRang.get(r)!
    bas -= feuille.hauteur
    niveaux.unshift({ rang: r, nom: Number.isInteger(r) ? nomDuNiveau(r) : feuille.nom, z: bas, feuille })
  }

  const points = niveaux.flatMap((n) => [n.feuille.dalle, ...(n.feuille.annexes ?? []).map((a) => a.dalle)].flatMap((d) => d.flat(2)))
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1])
  const annexes = niveaux.flatMap((n) => (n.feuille.annexes ?? []).map((a) => ({ bas: n.z + a.dz, haut: n.z + a.dz + DALLE + a.hauteur })))
  const boite = points.length
    ? {
        x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys),
        z0: Math.min(bas, ...annexes.map((a) => a.bas)), z1: Math.max(haut, ...annexes.map((a) => a.haut)),
      }
    : { x0: 0, y0: 0, x1: 0, y1: 0, z0: 0, z1: 0 }
  return { niveaux, ecartees, boite }
}

/** La surface d'une forme de la maquette, en m² : pour les tests et les infobulles. */
export function surfaceDe(m: MultiPolygon): number {
  return m.reduce((s, poly) => s + aire(poly[0] as Pt[]) - poly.slice(1).reduce((t, r) => t + aire(r as Pt[]), 0), 0)
}
