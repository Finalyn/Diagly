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
 * elle se déduit des pièces, élargies d'un demi-mur. Les repères des portes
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
import type { BatimentCompris, PlanAnnotation, PlanPoint } from '../api-types'
import type { CategorieComptee } from '../base-cfc/comptages'
import { aireDeLaForme, echelleDePage, natureDuTrace } from '../plan-quantites'
import { dimensionsDesCotes, nomDuRepere } from './analyse-ia'
import { COMBLES, lireEtages, nomDuNiveau } from './etages'
import { enAttente, estPdf, feuilleDe, multiplicateur } from './feuilles'
import { rangDuNiveau } from './presentation'
import { classificationDe, HAUTEUR_PAR_DEFAUT, nomDEtage, type PlanPourQuantites } from './quantites'
import { affectationParDefaut, type CategorieSia416 } from './sia416'

/** Épaisseur de la dalle, posée au pied de chaque niveau ; les murs partent de son dessus. */
export const DALLE = 0.2
/** Hauteur de l'allège et du linteau, depuis le sol fini. */
export const ALLEGE = 0.9
export const LINTEAU = 2.1
/** Épaisseur prêtée à un mur tracé en longueur, et demi-mur qui élargit les pièces quand il manque l'emprise. */
const MUR_TRACE = 0.2
const DEMI_MUR = 0.15
/** Jusqu'où une ouverture perce, de part et d'autre de son repère : assez pour traverser un mur de façade. */
const PERCEMENT = 0.9
/**
 * Au-delà de ce recouvrement (intersection sur union), deux corps principaux
 * sont dessinés au même endroit de leur page : on garde cette place.
 */
const MEME_PLACE = 0.5

/** La largeur prêtée à chaque ouverture repérée, faute de cotes. */
const LARGEURS: Partial<Record<CategorieComptee, number>> = {
  porte_entree: 1.2, porte_paliere: 0.9, porte_interieure: 0.8, fenetre: 1.2,
}
const PORTES: CategorieComptee[] = ['porte_entree', 'porte_paliere', 'porte_interieure']
/** Ce qui reste de mur entre le haut d'une baie et le plafond, au moins. */
const SOUS_PLAFOND = 0.1
/** Une hauteur au millimètre : les bandes de mur se coupent aux mêmes hauteurs, sans reste de calcul. */
const au = (z: number) => Math.round(z * 1000) / 1000

/** Le genre d'une baie : il dit d'où elle part (le sol, l'allège, le plafond). */
type GenreDeBaie = 'fenetre' | 'porte-fenetre' | 'soupirail' | 'porte'

/** Les cotes d'une baie faute de mieux : une fenêtre de 1,20 m de haut tient pile entre l'allège et le linteau. */
const COTES_PAR_DEFAUT: Record<GenreDeBaie, { largeur: number; hauteur: number }> = {
  fenetre: { largeur: 1.2, hauteur: LINTEAU - ALLEGE },
  'porte-fenetre': { largeur: 1.2, hauteur: 2.2 },
  soupirail: { largeur: 1, hauteur: 0.4 },
  porte: { largeur: 0.9, hauteur: LINTEAU },
}

const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Le genre d'une baie repérée, d'après sa catégorie et son nom (« Soupirail cave 1 », « Porte-fenêtre séjour »). */
function genreDeBaie(categorie: CategorieComptee, nom: string): GenreDeBaie {
  if (PORTES.includes(categorie)) return 'porte'
  const t = sansAccents(nom)
  if (/soupira/.test(t)) return 'soupirail'
  if (/porte[- ]?fenetre/.test(t)) return 'porte-fenetre'
  return 'fenetre'
}

/** Le genre d'une baie de la lecture d'ensemble (« fenêtre », « porte-fenêtre », « soupirail », « porte »). */
function genreLu(genre: string | null): GenreDeBaie | null {
  const t = sansAccents(genre ?? '')
  if (/soupira/.test(t)) return 'soupirail'
  if (/porte[- ]?fenetre/.test(t)) return 'porte-fenetre'
  if (/porte/.test(t)) return 'porte'
  if (/fenetre/.test(t)) return 'fenetre'
  return null
}

/** Les cotes écrites dans un texte, où qu'elles soient : « Soupirail 100×40 », « 1.20 × 1.30 ». */
function cotesDansLeTexte(texte: string | null | undefined): { largeur: number; hauteur: number } | null {
  const m = texte?.match(/\d+(?:[.,]\d+)?\s*[×xX*]\s*\d+(?:[.,]\d+)?\s*(?:cm|m)?/)
  return m ? dimensionsDesCotes(m[0]) : null
}

/** Ce que la lecture d'ensemble dit des niveaux et de leurs baies. */
export type LectureMaquette = Pick<BatimentCompris, 'niveaux' | 'ouvertures'>

/** L'orientation écrite dans un texte : « nord-est », « sud-ouest », « nord »… ; null sans orientation. */
function orientationDe(texte: string): string | null {
  const t = sansAccents(texte)
  const m = t.match(/\b(nord|sud)[- ]?(est|ouest)\b/) ?? t.match(/\b(nord|sud|est|ouest)\b/)
  return m ? (m[2] ? `${m[1]}-${m[2]}` : m[1]) : null
}

/** Une pièce d'eau a ses petites fenêtres : salle de bains, douche, WC. */
const PIECE_D_EAU = /\b(salle de bains?|sdb|bains?|douche|wc|toilettes?)\b/

/**
 * Les cotes d'une baie d'après la lecture d'ensemble : celles de son genre
 * à son niveau (hors parties courbes), sur sa façade si son libellé la dit,
 * les plus petites pour une pièce d'eau, sinon les plus fréquentes.
 */
function cotesLues(
  lecture: LectureMaquette | null, rang: number | null, genre: GenreDeBaie, libelle: string,
): { largeur: number; hauteur: number } | null {
  if (!lecture || rang == null) return null
  const candidates = lecture.ouvertures.flatMap((o) => {
    if (o.dansAngle || genreLu(o.genre) !== genre || o.niveau == null || rangDuNiveau(o.niveau) !== rang) return []
    const cotes = cotesDansLeTexte(o.cotes)
    return cotes ? [{ facade: orientationDe(o.facade ?? ''), n: Math.max(1, o.nombre), cotes }] : []
  })
  const facade = orientationDe(libelle)
  const surSaFacade = facade ? candidates.filter((c) => c.facade === facade) : []
  const choix = surSaFacade.length ? surSaFacade : candidates
  if (!choix.length) return null
  if (PIECE_D_EAU.test(sansAccents(libelle))) {
    return choix.reduce((p, q) => (q.cotes.largeur * q.cotes.hauteur < p.cotes.largeur * p.cotes.hauteur ? q : p)).cotes
  }
  const parCotes = new Map<string, { n: number; cotes: { largeur: number; hauteur: number } }>()
  for (const c of choix) {
    const cle = `${c.cotes.largeur}×${c.cotes.hauteur}`
    const x = parCotes.get(cle) ?? { n: 0, cotes: c.cotes }
    x.n += c.n
    parCotes.set(cle, x)
  }
  return [...parCotes.values()].sort((p, q) => q.n - p.n)[0].cotes
}

/** La hauteur d'étage d'un niveau, selon la lecture d'ensemble. */
function hauteurLue(lecture: LectureMaquette | null, rang: number | null): number | null {
  if (!lecture || rang == null) return null
  const n = lecture.niveaux.find((x) => x.hauteur != null && x.hauteur >= 2 && x.hauteur <= 6 && rangDuNiveau(x.nom) === rang)
  return n?.hauteur ?? null
}

/**
 * Où une baie se place dans la hauteur du niveau : une porte ou une
 * porte-fenêtre part du sol ; un soupirail se loge sous le plafond ; une
 * fenêtre pose son haut au linteau (plus haut si elle est grande), sur une
 * allège d'autant plus haute qu'elle est petite.
 */
function hauteursDeBaie(genre: GenreDeBaie, hauteur: number, sol: number): { bas: number; haut: number } {
  const plafond = sol - SOUS_PLAFOND
  if (genre === 'porte' || genre === 'porte-fenetre') return { bas: 0, haut: au(Math.min(hauteur, plafond)) }
  if (genre === 'soupirail') return { bas: au(Math.max(0, plafond - hauteur)), haut: au(plafond) }
  const haut = au(Math.min(Math.max(LINTEAU, ALLEGE + hauteur), plafond))
  return { bas: au(Math.max(0, haut - hauteur)), haut }
}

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

/** Ce qu'une feuille donne à monter : la même pour chaque étage qu'elle représente. */
export interface Feuille3D {
  /** `planId#page` */
  cle: string
  nom: string
  hauteur: number
  dalle: MultiPolygon
  murs: Bande3D[]
  pieces: Piece3D[]
  ouvertures: Ouverture3D[]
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

/** Un segment épaissi, prolongé d'une demi-épaisseur à chaque bout pour que deux segments se rejoignent. */
function segmentEpais(a: Pt, b: Pt, epaisseur: number): Polygon | null {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (l < 1e-6) return null
  return rectangle([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Math.atan2(b[1] - a[1], b[0] - a[0]), l + epaisseur, epaisseur)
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
  return {
    ...f,
    dalle: deplacer(f.dalle, dx, dy),
    murs: f.murs.map((b) => ({ ...b, forme: deplacer(b.forme, dx, dy) })),
    pieces: f.pieces.map((p) => ({ ...p, contour: p.contour.map(ici), trous: p.trous.map((t) => t.map(ici)) })),
    ouvertures: f.ouvertures.map((o) => ({ ...o, centre: ici(o.centre) })),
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
    const murs = traces.length
      ? polygonClipping.union(polygonClipping.difference(emprise, lesPieces), ...traces)
      : polygonClipping.difference(emprise, lesPieces)

    // Le niveau, et sa hauteur : celle réglée sur la feuille, sinon celle des coupes (lecture d'ensemble), sinon celle du dossier.
    const rangs = lireEtages(x.niveau) ?? (() => {
      const r = rangDuNiveau(nom)
      return r != null && r !== 60 ? [r] : null
    })()
    const rang = rangs?.[0] ?? null
    const hauteur = x.hauteurEtage != null && x.hauteurEtage > 0 ? x.hauteurEtage : hauteurLue(lecture, rang) ?? hauteurDefaut
    const sol = au(Math.max(LINTEAU + SOUS_PLAFOND, hauteur - DALLE))

    // Les ouvertures, dans la direction du bord le plus proche, chacune à sa hauteur.
    const bords: Pt[][] = [...emprise.flat(), ...lesPieces.flat()]
    const ouvertures: Ouverture3D[] = []
    for (const a of validees) {
      const categorie = a.type === 'repere' ? a.repere?.categorie : undefined
      if (!categorie || !LARGEURS[categorie] || !a.points[0]) continue
      const centre = m(a.points[0])
      const nomBaie = nomDuRepere(a)
      const libelle = a.text ?? ''
      const genre = genreDeBaie(categorie, libelle)
      // Une porte intérieure n'est pas dans la lecture des façades : ses cotes viennent de son nom, sinon du défaut.
      const lues = genre === 'porte' && categorie !== 'porte_entree' ? null : cotesLues(lecture, rang, genre, libelle)
      const cotes = cotesDansLeTexte(libelle) ?? lues
      const largeur = cotes?.largeur ?? (genre === 'porte' ? LARGEURS[categorie]! : COTES_PAR_DEFAUT[genre].largeur)
      const { bas, haut } = hauteursDeBaie(genre, cotes?.hauteur ?? COTES_PAR_DEFAUT[genre].hauteur, sol)
      ouvertures.push({
        id: a.id, nom: nomBaie, categorie, centre, angle: directionLaPlusProche(centre, bords), largeur,
        porte: PORTES.includes(categorie), bas, haut,
      })
    }

    // Les murs en bandes, d'une hauteur de baie à la suivante : chaque bande retire les baies qui la traversent.
    const percement = (o: Ouverture3D) => rectangle(o.centre, o.angle, o.largeur, PERCEMENT * 2)
    const coupes = [...new Set([0, sol, ...ouvertures.flatMap((o) => [o.bas, o.haut])])]
      .filter((z) => z >= 0 && z <= sol)
      .sort((p, q) => p - q)
    const bandes: Bande3D[] = []
    for (let k = 0; k + 1 < coupes.length; k++) {
      const bas = coupes[k], haut = coupes[k + 1]
      const traversent = ouvertures.filter((o) => o.bas <= bas + 1e-6 && o.haut >= haut - 1e-6).map(percement)
      bandes.push({ bas, haut, forme: traversent.length ? polygonClipping.difference(murs, ...traversent) : murs })
    }

    // Le corps principal : la plus grande emprise tracée, sans les annexes ; sans emprise, tout le niveau.
    const principale = emprises
      .map((a) => anneau(a.points))
      .reduce<Pt[] | null>((g, r) => (!g || aire(r) > aire(g) ? r : g), null)
    const principal: MultiPolygon = principale ? [[principale]] : emprise

    const feuille: Feuille3D = {
      cle: `${plan.id}#${page}`,
      nom,
      hauteur,
      dalle: emprise,
      murs: bandes,
      pieces: pieces.map((a, i) => {
        const [contour, ...trous] = polysPieces[i]
        const nomPiece = (a.proposition?.libelle ?? a.text ?? '').trim() || `Pièce ${i + 1}`
        return {
          id: a.id,
          nom: nomPiece,
          contour,
          trous,
          surface: aireDeLaForme(a) / (echelle * echelle),
          sia: a.sia416 ?? affectationParDefaut(nomPiece),
          itemId: a.itemId ?? null,
        }
      }),
      ouvertures,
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

  const points = niveaux.flatMap((n) => n.feuille.dalle.flat(2))
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1])
  const boite = points.length
    ? { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), z0: bas, z1: haut }
    : { x0: 0, y0: 0, x1: 0, y1: 0, z0: 0, z1: 0 }
  return { niveaux, ecartees, boite }
}

/** La surface d'une forme de la maquette, en m² : pour les tests et les infobulles. */
export function surfaceDe(m: MultiPolygon): number {
  return m.reduce((s, poly) => s + aire(poly[0] as Pt[]) - poly.slice(1).reduce((t, r) => t + aire(r as Pt[]), 0), 0)
}
