/**
 * Le carrelage des pièces d'eau et des cuisines, tiré des pièces tracées.
 *
 * Une pièce tracée donne ses murs : le tour de son contour. Son nom dit ce
 * qui s'y carrelle, comme un métreur le compte faute de plan de détail :
 *
 * - une salle de bains ou une douche : la faïence sur tout le tour, jusqu'à
 *   2,10 m ;
 * - un WC : la faïence sur tout le tour, jusqu'à 1,20 m ;
 * - une cuisine : la crédence, 60 cm au-dessus du plan de travail (de 90 cm
 *   à 1,50 m), sur le plus long mur sans baie, 3,60 m au plus (six éléments
 *   de 60 cm) : le plan de travail n'est presque jamais dessiné sur un plan
 *   de rénovation.
 *
 * Les baies dont le repère est posé dans le mur carrelé (une porte, la
 * fenêtre de la salle de bains) en sont retirées, pour la part qui tombe dans
 * la hauteur carrelée. Le sol de ces pièces est carrelé aussi.
 *
 * Coordonnées en mètres. Module pur, sans dépendance aux métrés ni à la 3D :
 * les deux s'en servent.
 */

type Pt = [number, number]

export type PieceCarrelee = 'bains' | 'wc' | 'cuisine'

/** Ce qui se carrelle aux murs de chaque pièce : son nom, et la bande carrelée depuis le sol fini. */
export const REVETEMENTS: Record<PieceCarrelee, { libelle: string; bas: number; haut: number }> = {
  bains: { libelle: 'Faïence', bas: 0, haut: 2.1 },
  wc: { libelle: 'Faïence', bas: 0, haut: 1.2 },
  cuisine: { libelle: 'Crédence', bas: 0.9, haut: 1.5 },
}

/** La crédence d'une cuisine court le long du plan de travail : 3,60 m au plus. */
export const CREDENCE_MAX = 3.6

/** Jusqu'où une baie appartient au mur d'une pièce : son repère est posé dans l'épaisseur du mur. */
const DANS_LE_MUR = 0.5

/** Au-delà de cet écart de direction, deux bords d'une pièce sont deux murs. */
const COIN = (8 * Math.PI) / 180

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[‘’`]/g, "'")

/** Ce que le nom d'une pièce dit de son carrelage ; null pour une pièce qui n'en a pas. */
export function pieceCarrelee(nom: string | null | undefined): PieceCarrelee | null {
  const t = sansAccents(nom ?? '')
  if (/\b(salles? de bains?|salles? d'eau|sdb|bains?|douches?)\b/.test(t)) return 'bains'
  if (/\b(wc|w\.c|toilettes?)\b/.test(t)) return 'wc'
  if (/\b(cuisines?|kitchenette)\b/.test(t)) return 'cuisine'
  return null
}

/** Une baie dans un mur : son centre, sa largeur, son bas et son haut depuis le sol fini. */
export interface BaieDuMur {
  centre: Pt
  largeur: number
  bas: number
  haut: number
}

export interface Faience {
  type: PieceCarrelee
  /** « Faïence » ou « Crédence ». */
  libelle: string
  /** La bande carrelée, depuis le sol fini. */
  bas: number
  haut: number
  /** Les murs carrelés mis bout à bout, en ml. */
  longueur: number
  /** La surface carrelée, baies retirées, en m². */
  surface: number
  /** Ce que les baies en retirent, en m². */
  baies: number
  /** Les tronçons de murs carrelés, pour les dessiner. */
  murs: [Pt, Pt][]
}

const longueur = ([a, b]: [Pt, Pt]) => Math.hypot(b[0] - a[0], b[1] - a[1])

function distanceAuSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

/** Les bords d'un contour, sans les bords nuls. */
function bords(anneau: Pt[]): [Pt, Pt][] {
  return anneau.map((p, i): [Pt, Pt] => [p, anneau[(i + 1) % anneau.length]]).filter((s) => longueur(s) > 1e-6)
}

/**
 * Les murs droits d'un contour : les bords qui se suivent dans la même
 * direction (un contour aimanté coupe souvent un mur en plusieurs bords) ne
 * font qu'un mur, d'un coin à l'autre.
 */
export function mursDroits(anneau: Pt[]): [Pt, Pt][] {
  const b = bords(anneau)
  const n = b.length
  if (n < 3) return b
  const direction = ([p, q]: [Pt, Pt]) => Math.atan2(q[1] - p[1], q[0] - p[0])
  const ecart = (x: number, y: number) => {
    const d = Math.abs(x - y) % (2 * Math.PI)
    return Math.min(d, 2 * Math.PI - d)
  }
  const coins = [...b.keys()].filter((i) => ecart(direction(b[(i - 1 + n) % n]), direction(b[i])) > COIN)
  if (coins.length < 2) return b
  return coins.map((c, k): [Pt, Pt] => [b[c][0], b[coins[(k + 1) % coins.length]][0]])
}

/** Le milieu d'un mur, sur une longueur donnée. */
function milieuDuMur([a, b]: [Pt, Pt], l: number): [Pt, Pt] {
  const L = longueur([a, b])
  if (l >= L) return [a, b]
  const t = (L - l) / 2 / L
  const en = (u: number): Pt => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
  return [en(t), en(1 - t)]
}

/**
 * Le carrelage des murs d'une pièce : sa faïence ou sa crédence. `anneaux` :
 * le contour de la pièce puis ses trous (un poteau, une gaine), en mètres ;
 * `baies` : les portes et les fenêtres de la feuille ; `hauteurLibre` : du sol
 * fini au plafond. null pour une pièce qui ne se carrelle pas.
 */
export function faienceDeLaPiece(anneaux: Pt[][], nom: string, baies: BaieDuMur[], hauteurLibre: number): Faience | null {
  const type = pieceCarrelee(nom)
  if (!type || !anneaux[0] || anneaux[0].length < 3) return null
  const r = REVETEMENTS[type]
  const haut = Math.min(r.haut, hauteurLibre)
  if (haut <= r.bas) return null
  const dansLeMur = (b: BaieDuMur, [p, q]: [Pt, Pt]) => distanceAuSegment(b.centre, p, q) <= DANS_LE_MUR

  let murs: [Pt, Pt][]
  if (type === 'cuisine') {
    const pans = mursDroits(anneaux[0])
    const pleins = pans.filter((m) => !baies.some((b) => dansLeMur(b, m)))
    const choix = (pleins.length ? pleins : pans).reduce((g, m) => (longueur(m) > longueur(g) ? m : g))
    murs = [milieuDuMur(choix, CREDENCE_MAX)]
  } else {
    murs = anneaux.flatMap(bords)
  }

  const l = murs.reduce((s, m) => s + longueur(m), 0)
  const retire = baies
    .filter((b) => murs.some((m) => dansLeMur(b, m)))
    .reduce((s, b) => s + b.largeur * Math.max(0, Math.min(haut, b.haut) - Math.max(r.bas, b.bas)), 0)
  const brute = l * (haut - r.bas)
  return {
    type,
    libelle: r.libelle,
    bas: r.bas,
    haut,
    longueur: l,
    surface: Math.max(0, brute - retire),
    baies: Math.min(retire, brute),
    murs,
  }
}
