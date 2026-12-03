/**
 * Les portes et les fenêtres repérées sur les plans d'étage : leur genre,
 * leurs cotes et leur place dans la hauteur du niveau.
 *
 * La maquette 3D s'en sert pour percer les murs, les métrés pour retirer les
 * baies d'une paroi (la faïence d'une salle de bains). Les cotes viennent du
 * nom du repère (« Soupirail 100×40 »), sinon de la lecture d'ensemble du jeu,
 * qui dit les baies de chaque niveau, sinon d'un défaut par genre.
 *
 * Module pur, sans three.js ni dépendance aux métrés.
 */
import type { BatimentCompris } from '../api-types'
import type { CategorieComptee } from '../base-cfc/comptages'
import { dimensionsDesCotes } from './analyse-ia'
import { rangDuNiveau } from './niveaux'

/** Épaisseur de la dalle, posée au pied de chaque niveau ; les murs partent de son dessus. */
export const DALLE = 0.2
/** Hauteur de l'allège et du linteau, depuis le sol fini. */
export const ALLEGE = 0.9
export const LINTEAU = 2.1
/** La largeur prêtée à chaque ouverture repérée, faute de cotes. */
export const LARGEURS: Partial<Record<CategorieComptee, number>> = {
  porte_entree: 1.2, porte_paliere: 0.9, porte_interieure: 0.8, fenetre: 1.2,
}
export const PORTES: CategorieComptee[] = ['porte_entree', 'porte_paliere', 'porte_interieure']
/** Ce qui reste de mur entre le haut d'une baie et le plafond, au moins. */
export const SOUS_PLAFOND = 0.1
/** Une hauteur au millimètre : les bandes de mur se coupent aux mêmes hauteurs, sans reste de calcul. */
export const au = (z: number) => Math.round(z * 1000) / 1000

/** Le genre d'une baie : il dit d'où elle part (le sol, l'allège, le plafond). */
export type GenreDeBaie = 'fenetre' | 'porte-fenetre' | 'soupirail' | 'porte'

/** Les cotes d'une baie faute de mieux : une fenêtre de 1,20 m de haut tient pile entre l'allège et le linteau. */
export const COTES_PAR_DEFAUT: Record<GenreDeBaie, { largeur: number; hauteur: number }> = {
  fenetre: { largeur: 1.2, hauteur: LINTEAU - ALLEGE },
  'porte-fenetre': { largeur: 1.2, hauteur: 2.2 },
  soupirail: { largeur: 1, hauteur: 0.4 },
  porte: { largeur: 0.9, hauteur: LINTEAU },
}

const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Le genre d'une baie repérée, d'après sa catégorie et son nom (« Soupirail cave 1 », « Porte-fenêtre séjour »). */
export function genreDeBaie(categorie: CategorieComptee, nom: string): GenreDeBaie {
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
export function cotesDansLeTexte(texte: string | null | undefined): { largeur: number; hauteur: number } | null {
  const m = texte?.match(/\d+(?:[.,]\d+)?\s*[×xX*]\s*\d+(?:[.,]\d+)?\s*(?:cm|m)?/)
  return m ? dimensionsDesCotes(m[0]) : null
}

/** Ce que la lecture d'ensemble dit des niveaux et de leurs baies, et de ses corps (les annexes). */
export type LectureMaquette = Pick<BatimentCompris, 'niveaux' | 'ouvertures'> & Partial<Pick<BatimentCompris, 'corps'>>

/** L'orientation écrite dans un texte : « nord-est », « sud-ouest », « nord »… ; null sans orientation. */
export function orientationDe(texte: string): string | null {
  const t = sansAccents(texte)
  const m = t.match(/\b(nord|sud)[- ]?(est|ouest)\b/) ?? t.match(/\b(nord|sud|est|ouest)\b/)
  return m ? (m[2] ? `${m[1]}-${m[2]}` : m[1]) : null
}

/** Une pièce d'eau a ses petites fenêtres : salle de bains, douche, WC. */
export const PIECE_D_EAU = /\b(salle de bains?|sdb|bains?|douche|wc|toilettes?)\b/

/**
 * Les cotes d'une baie d'après la lecture d'ensemble : celles de son genre
 * à son niveau (hors parties courbes), sur sa façade si son libellé la dit,
 * les plus petites pour une pièce d'eau, sinon les plus fréquentes.
 */
export function cotesLues(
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

/**
 * Où une baie se place dans la hauteur du niveau : une porte ou une
 * porte-fenêtre part du sol ; un soupirail se loge sous le plafond ; une
 * fenêtre pose son haut au linteau (plus haut si elle est grande), sur une
 * allège d'autant plus haute qu'elle est petite.
 */
export function hauteursDeBaie(genre: GenreDeBaie, hauteur: number, sol: number): { bas: number; haut: number } {
  const plafond = sol - SOUS_PLAFOND
  if (genre === 'porte' || genre === 'porte-fenetre') return { bas: 0, haut: au(Math.min(hauteur, plafond)) }
  if (genre === 'soupirail') return { bas: au(Math.max(0, plafond - hauteur)), haut: au(plafond) }
  const haut = au(Math.min(Math.max(LINTEAU, ALLEGE + hauteur), plafond))
  return { bas: au(Math.max(0, haut - hauteur)), haut }
}

/** Une baie repérée, à sa hauteur : son genre, sa largeur, son bas et son haut depuis le sol fini. */
export interface BaieLue {
  genre: GenreDeBaie
  porte: boolean
  largeur: number
  bas: number
  haut: number
}

/**
 * La baie d'un repère de porte ou de fenêtre : ses cotes (son nom, sinon la
 * lecture d'ensemble, sinon le défaut de son genre) et sa place sous un
 * plafond à `sol` du sol fini. null pour un repère qui n'est pas une baie.
 */
export function baieDuRepere(
  categorie: CategorieComptee, libelle: string, lecture: LectureMaquette | null, rang: number | null, sol: number,
): BaieLue | null {
  if (!LARGEURS[categorie]) return null
  const genre = genreDeBaie(categorie, libelle)
  // Une porte intérieure n'est pas dans la lecture des façades : ses cotes viennent de son nom, sinon du défaut.
  const lues = genre === 'porte' && categorie !== 'porte_entree' ? null : cotesLues(lecture, rang, genre, libelle)
  const cotes = cotesDansLeTexte(libelle) ?? lues
  const largeur = cotes?.largeur ?? (genre === 'porte' ? LARGEURS[categorie]! : COTES_PAR_DEFAUT[genre].largeur)
  const { bas, haut } = hauteursDeBaie(genre, cotes?.hauteur ?? COTES_PAR_DEFAUT[genre].hauteur, sol)
  return { genre, porte: PORTES.includes(categorie), largeur, bas, haut }
}
