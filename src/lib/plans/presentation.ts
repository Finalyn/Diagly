/**
 * La présentation des métrés : des pages 16:9 tirées du jeu de plans.
 *
 * Ce que le bureau remet au maître d'ouvrage sans rien retaper, rangé comme
 * un dossier de métré de professionnel. Chaque feuille une seule fois, les
 * façades d'abord, la toiture, puis les niveaux du bas vers le haut : le plan
 * avec tous ses repérages, chaque élément dans sa couleur et numéroté, la
 * légende avec les quantités de la feuille, et la liste complète des formes,
 * sur une page de suite plutôt que coupée. Puis le récapitulatif, façade par
 * façade et niveau par niveau comme la feuille de métré des pros, le métré
 * rangé par code CFC comme un devis, et les surfaces SIA 416 en référence.
 * Les photos de l'existant ferment le dossier, quand il y en a.
 *
 * Rien ne se recalcule ici : les quantités sont celles du panneau
 * (quantites.ts), tirées par le même calcul (deriveesPonderees), et seules
 * les formes qui entrent dans ses totaux paraissent. Une proposition de l'IA,
 * un repère déjà compté sur un plan d'étage, une forme posée sur une feuille
 * sans échelle restent hors de la présentation comme hors des totaux ; le
 * tableau dit combien il en a laissé de côté.
 *
 * Un métré n'a pas besoin d'un diagnostic : sans relevé ni photo, la
 * présentation sort entière, seulement sans les diapositives de l'existant.
 *
 * Module pur, sans canevas ni réseau, pour être vérifiable par les tests.
 */
import type { ElementState, PlanAnnotation, PlanPoint, TypePageAnalysee } from '../api-types'
import type { GroupeCfc } from './par-cfc'
import { CATEGORIE, CATEGORIES_COMPTEES, type CategorieComptee } from '../base-cfc/comptages'
import { echelleDePage, longueurPolyligne } from '../plan-quantites'
import { COULEURS_CATEGORIE } from './analyse-ia'
import { enAttente, estPdf, feuilleDe, NOMS_VUES, surLaPage } from './feuilles'
import { boiteDe, pointPourEtiquette, type Boite } from './formes'
import {
  classificationDe, compteAuTotal, deriveesPonderees, quantiteLisible,
  type ClassificationQ, type CleClassification, type InstanceQ, type PanneauQuantites, type PlanPourQuantites, type QuantiteDerivee,
} from './quantites'
import type { UniteRecap } from './recapitulatif'
import {
  CATEGORIES_SIA416, COULEUR_NON_AFFECTEE, COULEURS_SIA416, MENTION_SIA416, NOMS_SIA416, type CategorieSia416, type Sia416,
} from './sia416'

// ---------------------------------------------------------------- format

/** Une diapositive : 1280 × 720, le 16:9 des présentations, soit 13,33 × 7,5 pouces à l'impression. */
export const DIAPO = { largeur: 1280, hauteur: 720 } as const
/** La place du plan sur une diapositive de repérage, à côté de sa légende. */
export const PLACE_DU_PLAN = { largeur: 860, hauteur: 520 } as const
/** Les niveaux d'un tableau sur une diapositive : au-delà, il continue sur la suivante. */
export const LIGNES_PAR_TABLEAU = 6
/** Les éléments du récapitulatif sur une diapositive. */
export const LIGNES_PAR_RECAPITULATIF = 8
/** Les formes nommées dans la légende d'un repérage. */
export const LISTE_MAX = 12
/** Les photos de l'existant d'un élément : de quoi voir, pas un reportage. */
export const PHOTOS_MAX = 6

/** La clé des surfaces SIA 416 parmi les éléments qu'on coche. */
export const CLE_SIA416 = 'sia416'

// ---------------------------------------------------------------- les éléments

/** Un élément métré : une classification du panneau, ou une catégorie d'éléments comptés. */
export type CleElement = CleClassification | `cat:${CategorieComptee}`

/** Une feuille du jeu, telle que la présentation la montre. */
export interface FeuilleMetre {
  /** `planId#page` */
  cle: string
  planId: string
  page: number
  /** « 102 Étage type (1er au 3e) » : le numéro et le titre lus au cartouche. */
  libelle: string
  /** Le niveau, comme le panneau le nomme : « 1er au 3e », « Façade sud ». */
  niveau: string
  multiplicateur: number
  /** Pixels du repère des annotations par mètre ; null sans échelle. */
  echelle: number | null
  /** Le 1:100 du cartouche, quand c'est bien l'échelle posée. */
  echelleImprimee: number | null
  /**
   * Le cadrage du plan : la zone dessinée de la feuille, toutes formes
   * validées comprises, avec une marge, au format de la place du plan. Le
   * cartouche et les marges vides restent dehors, et chaque élément d'une
   * même feuille se montre dans le même cadre.
   */
  cadre: Boite
  /** Rang de la feuille dans le jeu. */
  rang: number
  /** Ce que montre la feuille : une élévation, un plan d'étage… */
  vue: TypePageAnalysee | null
}

export interface FormeReperee {
  id: string
  /** De 1 à n sur tout l'élément, niveau après niveau : le tableau reprend ces numéros. */
  numero: number
  nom: string
  nature: InstanceQ['nature']
  points: PlanPoint[]
  trous: PlanPoint[][]
  /** Mesure de la forme, pour un étage. Un repère vaut 1. */
  valeur: number
  unite: UniteRecap
  couleur: string
  /** Où poser le numéro : au cœur d'une zone, au milieu d'une longueur, sur le repère. */
  ancre: PlanPoint
  /** L'ouvrage du relevé que la forme mesure. */
  itemId: string | null
}

export interface EtageDeLElement {
  feuille: FeuilleMetre
  formes: FormeReperee[]
  /** Pour un seul étage. */
  parEtage: QuantiteDerivee[]
  /** Étages identiques compris. */
  total: QuantiteDerivee[]
  /** Codes CFC des ouvrages rattachés aux formes de la feuille. */
  cfc: string[]
}

export interface ElementMetre {
  cle: CleElement
  classification: CleClassification
  categorie: CategorieComptee | null
  titre: string
  /** La couleur de la classification dans le panneau des quantités, celle de la catégorie pour un élément compté. */
  couleur: string
  /** Dans l'ordre des niveaux. */
  etages: EtageDeLElement[]
  /** Les totaux du jeu, étages identiques compris : ceux du panneau. */
  totaux: QuantiteDerivee[]
  /** Les ouvrages rattachés aux formes, dans l'ordre où elles paraissent. */
  ouvrages: string[]
  /** Formes validées sur une feuille sans échelle : hors total. */
  sansEchelle: number
  /** Repères validés déjà comptés sur un plan d'étage : hors total. */
  dejaComptes: number
}

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Le rang d'un niveau, pour ranger les tableaux du bas vers le haut :
 * « 2e sous-sol » avant « Sous-sol », puis « Rez », « 1er », « 1er au 3e »,
 * les combles et la toiture. null quand le nom ne dit pas de niveau (une
 * façade, une coupe) : ces feuilles suivent, dans l'ordre du jeu.
 */
export function rangDuNiveau(nom: string): number | null {
  const t = sansAccents(nom)
  const sousSol = t.match(/(\d+)\s*(?:er|re|e|eme)?\s*sous[- ]?sols?/)
  if (sousSol) return -Number(sousSol[1])
  if (/sous[- ]?sols?|\bss\b|\bcaves?\b|souterrain/.test(t)) return -1
  const negatif = t.match(/(?:^|\s)-\s?(\d+)\b/)
  if (negatif) return -Number(negatif[1])
  if (/rez[- ]?inferieur/.test(t)) return -0.5
  if (/rez[- ]?superieur/.test(t)) return 0.5
  if (/\brez\b|\brdc\b/.test(t)) return 0
  const etage = t.match(/\b(\d+)\s*(?:er|re|e|eme)\b/) ?? t.match(/\b(?:etages?|niveau)\s+(\d+)\b/)
  if (etage) return Number(etage[1])
  if (/combles?|attique|galetas|sous[- ]toit/.test(t)) return 50
  if (/toiture|\btoit\b/.test(t)) return 60
  return null
}

/** Les niveaux connus d'abord, du plus bas au plus haut ; les autres feuilles ensuite, dans l'ordre du jeu. */
export function ordonnerParNiveau<T>(xs: T[], nom: (x: T) => string, rang: (x: T) => number): T[] {
  return xs
    .map((x) => ({ x, niveau: rangDuNiveau(nom(x)), rang: rang(x) }))
    .sort((a, b) => {
      if (a.niveau != null && b.niveau != null) return a.niveau - b.niveau || a.rang - b.rang
      if (a.niveau != null) return -1
      if (b.niveau != null) return 1
      return a.rang - b.rang
    })
    .map((y) => y.x)
}

/**
 * Le cadre d'une feuille autour de ses formes : leur boîte, une marge, une
 * taille minimale (un seul repère ne se montre pas à bout portant), puis le
 * format voulu, centré.
 */
export function cadrer(b: Boite, ratio: number): Boite {
  const marge = Math.max(b.largeur, b.hauteur) * 0.06 + 24
  let largeur = Math.max(b.largeur + 2 * marge, 480)
  let hauteur = Math.max(b.hauteur + 2 * marge, 480 / ratio)
  if (largeur / hauteur < ratio) largeur = hauteur * ratio
  else hauteur = largeur / ratio
  const cx = b.x + b.largeur / 2
  const cy = b.y + b.hauteur / 2
  return { x: cx - largeur / 2, y: cy - hauteur / 2, largeur, hauteur }
}

/** Le point à mi-longueur d'un tracé. */
export function milieuDuTrace(pts: PlanPoint[]): PlanPoint {
  if (pts.length < 2) return pts[0] ?? { x: 0, y: 0 }
  let reste = longueurPolyligne(pts) / 2
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l >= reste && l > 0) return { x: a.x + ((b.x - a.x) * reste) / l, y: a.y + ((b.y - a.y) * reste) / l }
    reste -= l
  }
  return pts[pts.length - 1]
}

/** « 102 Étage type (1er au 3e) », sinon le type de vue, sinon le document et sa page. */
function libelleDeFeuille(numero: string | null | undefined, titre: string | null | undefined, repli: string): string {
  return [numero?.trim(), titre?.trim()].filter(Boolean).join(' ') || repli
}

/**
 * Les éléments métrés du jeu et leurs feuilles, dans l'ordre du panneau : les
 * classifications, et à la place des éléments comptés, chacune de leurs
 * catégories. Un élément sans forme dans les totaux n'y est pas.
 *
 * Les ouvrages du relevé, quand le dossier en a, donnent les codes CFC des
 * formes qui leur sont rattachées.
 */
export function elementsMetres(
  panneau: PanneauQuantites, jeu: PlanPourQuantites[], ouvrages: Pick<OuvragePresentation, 'id' | 'cfcCode'>[] = [],
): ElementMetre[] {
  const formes = new Map(jeu.map((x) => [x.plan.id, new Map((x.plan.annotations ?? []).map((a) => [a.id, a]))]))
  const feuilles = feuillesDuJeu(panneau, jeu)
  const codes = new Map(ouvrages.map((o) => [o.id, o.cfcCode]))
  const out: ElementMetre[] = []
  // Les formes dessinées, classification par classification ; puis les repères, catégorie par catégorie.
  for (const c of panneau.classifications) {
    const e = elementDe(c, null, feuilles, formes, codes)
    if (e) out.push(e)
  }
  for (const def of CATEGORIES_COMPTEES) {
    for (const c of panneau.classifications) {
      const e = elementDe(c, def.cle, feuilles, formes, codes)
      if (e) out.push(e)
    }
  }
  return out
}

function feuillesDuJeu(panneau: PanneauQuantites, jeu: PlanPourQuantites[]): Map<string, FeuilleMetre> {
  const parPlan = new Map(jeu.map((x) => [x.plan.id, x]))
  const out = new Map<string, FeuilleMetre>()
  for (const c of panneau.classifications) {
    for (const e of c.etages) {
      if (out.has(e.cle)) continue
      const x = parPlan.get(e.planId)
      if (!x) continue
      const pdf = estPdf(x.plan)
      const f = feuilleDe(x.feuilles, e.page)
      const repli = f.type ? NOMS_VUES[f.type] : pdf ? `${x.plan.name}, page ${e.page}` : x.plan.name
      const echelle = echelleDePage(x.plan, pdf ? e.page : 1)
      // Le 1:100 du cartouche ne se dit que s'il correspond à l'échelle posée :
      // un plan réétalonné à la main n'est peut-être plus à l'échelle imprimée.
      const imprimee = f.echelle?.imprimee ?? null
      const memeEchelle = !!imprimee && echelle != null && imprimee.pxParM > 0 && Math.abs(echelle - imprimee.pxParM) / imprimee.pxParM < 0.001
      // Le cadre suit tout ce qui est validé sur la feuille, toutes classifications confondues.
      const points = (x.plan.annotations ?? [])
        .filter((a) => surLaPage(a, e.page, pdf) && !enAttente(a) && classificationDe(a) != null)
        .flatMap((a) => a.points)
      out.set(e.cle, {
        cle: e.cle,
        planId: e.planId,
        page: e.page,
        libelle: libelleDeFeuille(f.numero, f.titre, repli),
        niveau: e.nom,
        multiplicateur: e.multiplicateur,
        echelle,
        echelleImprimee: memeEchelle ? imprimee!.denominateur : null,
        cadre: cadrer(boiteDe(points), PLACE_DU_PLAN.largeur / PLACE_DU_PLAN.hauteur),
        rang: e.rang,
        vue: f.type ?? null,
      })
    }
  }
  return out
}

function elementDe(
  c: ClassificationQ,
  categorie: CategorieComptee | null,
  feuilles: Map<string, FeuilleMetre>,
  formes: Map<string, Map<string, PlanAnnotation>>,
  codes: Map<string, string | null>,
): ElementMetre | null {
  const sienne = (i: InstanceQ) => !i.brouillon && (categorie == null ? !i.categorie : i.categorie === categorie)
  const bruts = c.etages
    .map((e) => ({ e, retenues: e.instances.filter((i) => sienne(i) && compteAuTotal(i)) }))
    .filter((x) => x.retenues.length > 0 && feuilles.has(x.e.cle))
  if (!bruts.length) return null

  const couleur = categorie ? COULEURS_CATEGORIE[categorie] : c.couleur
  // Une catégorie de repères ne donne que son nombre. Quand la classification
  // compte ses baies par leurs repères, ses formes dessinées n'en donnent pas :
  // le nombre est celui de la catégorie, pas une seconde fois ici.
  const parReperes = c.etages.some((e) => e.instances.some((i) => i.nature === 'comptage' && compteAuTotal(i)))
  const quantites = (xs: { i: InstanceQ; mult: number }[]): QuantiteDerivee[] => (categorie
    ? [{ cle: 'nombre', libelle: 'Nombre', valeur: xs.reduce((s, x) => s + x.mult, 0), unite: 'pce' }]
    : deriveesPonderees(c.cle, xs, { parReperes }).filter((x) => !(parReperes && x.cle === 'nombre')))
  const ouvrages: string[] = []
  let numero = 0
  const etages = ordonnerParNiveau(bruts, (x) => x.e.nom, (x) => x.e.rang).map(({ e, retenues }) => {
    // Les repères gardent l'ordre de leurs numéros sur la feuille.
    const triees = categorie ? [...retenues].sort((a, b) => numeroDuRepere(formes, a) - numeroDuRepere(formes, b)) : retenues
    const cfc = new Set<string>()
    const formesE: FormeReperee[] = triees.flatMap((i) => {
      const a = formes.get(i.planId)?.get(i.id)
      if (!a) return []
      numero += 1
      if (a.itemId && !ouvrages.includes(a.itemId)) ouvrages.push(a.itemId)
      const code = a.itemId ? codes.get(a.itemId) : null
      if (code) cfc.add(code)
      return [{
        id: i.id,
        numero,
        nom: i.nom,
        nature: i.nature,
        points: a.points,
        trous: a.trous ?? [],
        valeur: i.valeur ?? 0,
        unite: i.unite,
        couleur,
        ancre: i.nature === 'comptage' ? a.points[0] : i.nature === 'surface' ? pointPourEtiquette(a.points) : milieuDuTrace(a.points),
        itemId: a.itemId ?? null,
      }]
    })
    return {
      feuille: feuilles.get(e.cle)!,
      formes: formesE,
      parEtage: quantites(retenues.map((i) => ({ i, mult: 1 }))),
      total: quantites(retenues.map((i) => ({ i, mult: e.multiplicateur }))),
      cfc: [...cfc].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })),
    }
  })
  const validees = c.etages.flatMap((e) => e.instances.filter((i) => sienne(i) && !i.aValider))
  return {
    cle: categorie ? `cat:${categorie}` : c.cle,
    classification: c.cle,
    categorie,
    titre: categorie ? CATEGORIE[categorie].libelle : c.titre,
    couleur,
    etages,
    totaux: quantites(bruts.flatMap(({ e, retenues }) => retenues.map((i) => ({ i, mult: e.multiplicateur })))),
    ouvrages,
    sansEchelle: validees.filter((i) => i.valeur == null).length,
    dejaComptes: validees.filter((i) => i.valeur != null && !!i.horsTotal).length,
  }
}

function numeroDuRepere(formes: Map<string, Map<string, PlanAnnotation>>, i: InstanceQ): number {
  return formes.get(i.planId)?.get(i.id)?.repere?.numero ?? 0
}

// ---------------------------------------------------------------- l'existant

/** Un ouvrage du relevé, ce que la présentation en montre. */
export interface OuvragePresentation {
  id: string
  cfcCode: string | null
  libelle: string
  etat: ElementState | null
  photos: string[]
  /** La catégorie comptée de l'ouvrage (comptages.ts, categorieDuReleve), pour les éléments comptés. */
  categorie?: CategorieComptee | null
}

export interface PhotoExistant {
  src: string
  /** « 221.2 · Fenêtres bois » */
  legende: string
  etat: ElementState | null
}

/**
 * Les photos de l'existant d'un élément : celles des ouvrages rattachés à ses
 * zones, et pour un élément compté, celles des relevés de sa catégorie (la
 * même règle que la répartition des comptages). Une photo par ouvrage
 * d'abord, puis les suivantes, jusqu'à six.
 */
export function photosDeLElement(e: ElementMetre, ouvrages: OuvragePresentation[]): PhotoExistant[] {
  const parId = new Map(ouvrages.map((o) => [o.id, o]))
  const ids = [...e.ouvrages]
  if (e.categorie) for (const o of ouvrages) if (o.categorie === e.categorie && !ids.includes(o.id)) ids.push(o.id)
  const avec = ids.map((id) => parId.get(id)).filter((o): o is OuvragePresentation => !!o && o.photos.length > 0)
  const out: PhotoExistant[] = []
  for (let rang = 0; out.length < PHOTOS_MAX && avec.some((o) => o.photos.length > rang); rang++) {
    for (const o of avec) {
      if (out.length >= PHOTOS_MAX) break
      const src = o.photos[rang]
      if (src) out.push({ src, legende: [o.cfcCode, o.libelle].filter(Boolean).join(' · '), etat: o.etat })
    }
  }
  return out
}

// ---------------------------------------------------------------- les diapositives

export interface ResumeElement { cle: CleElement; titre: string; couleur: string }

export interface DiapoTitre {
  type: 'titre'
  cle: string
  titre: string
  batiment: string
  adresse: string
  date: string
  /** La photo de garde du dossier, sinon le premier plan et ses formes. */
  image: { genre: 'photo'; src: string } | { genre: 'plan'; feuille: FeuilleMetre; formes: FormeReperee[] } | null
  /** Ce que la présentation contient, dans son ordre. */
  sommaire: { cle: string; titre: string; couleur: string }[]
}

export interface LigneListe { numero: number; nom: string; quantite: string }

export interface DiapoReperage {
  type: 'reperage'
  cle: string
  titre: string
  sousTitre: string | null
  element: ResumeElement
  feuille: FeuilleMetre
  formes: FormeReperee[]
  /** « 6 pce », sur cette feuille, pour un étage. */
  quantite: string
  /** « × 3 étages identiques = 18 pce » */
  etages: string | null
  /** Les autres quantités de la feuille, pour un étage : « Surface 23,52 m² », « Plinthes 168,20 ml ». */
  detail: string[]
  /** Les formes nommées, pour une surface ou une longueur. */
  liste: LigneListe[]
  /** Les formes que la liste n'a pas pu nommer. */
  autres: number
}

export interface ColonneTableau { cle: string; libelle: string; unite: UniteRecap }

export interface CelluleTableau {
  /** Étages identiques compris. */
  total: string
  /** « 6 pce par étage », quand la feuille vaut plusieurs étages. */
  parEtage: string | null
}

export interface LigneDeTableau {
  cle: string
  niveau: string
  feuille: string
  /** « 1 à 3 » : les numéros du plan de repérage. */
  numeros: string
  multiplicateur: number
  cellules: CelluleTableau[]
  cfc: string
}

/** La part d'un niveau dans le total de l'élément, pour sa barre. */
export interface BarreNiveau {
  cle: string
  niveau: string
  multiplicateur: number
  /** La cellule du tableau, étages identiques compris. */
  valeur: string
  /** De 0 à 1 : la part du niveau dans le total général. */
  part: number
}

/** La carte du total général, à côté ou sous le tableau. */
export interface SyntheseTableau {
  /** « 6 pce », « 659,68 m² » : la première cellule du total général. */
  total: string
  /** « Nombre », « Sol » : ce que le total compte. */
  libelle: string
  /** Les autres colonnes du total : « Plinthes 568,08 ml ». */
  autres: string[]
  /** Chaque niveau, dans l'ordre du tableau. */
  barres: BarreNiveau[]
}

export interface DiapoTableau {
  type: 'tableau'
  cle: string
  titre: string
  element: ResumeElement
  colonnes: ColonneTableau[]
  avecCfc: boolean
  lignes: LigneDeTableau[]
  /** Le total général, sur la dernière diapositive du tableau. */
  total: string[] | null
  /** Le total général en grand et la part de chaque niveau, avec lui. */
  synthese: SyntheseTableau | null
  partie: { n: number; sur: number } | null
  notes: string[]
}

export interface FormeSia416 extends FormeReperee { categorie: CategorieSia416 | null }

export interface LegendeSia416 { cle: CategorieSia416 | 'non'; nom: string; couleur: string; surface: string }

export interface DiapoSiaPlan {
  type: 'sia-plan'
  cle: string
  titre: string
  sousTitre: string | null
  feuille: FeuilleMetre
  formes: FormeSia416[]
  legende: LegendeSia416[]
  mention: string
}

export interface DiapoSiaTableau {
  type: 'sia-tableau'
  cle: string
  titre: string
  colonnes: { cle: string; libelle: string; couleur: string | null }[]
  lignes: { cle: string; niveau: string; multiplicateur: number; cellules: CelluleTableau[] }[]
  total: string[]
  /** Les totaux en grand, et la SN partagée entre ses catégories. */
  synthese: {
    sp: string
    sn: string
    sc: string
    parts: { cle: string; libelle: string; couleur: string; valeur: string; part: number }[]
  }
  mention: string
  alertes: string[]
}

export interface DiapoExistant {
  type: 'existant'
  cle: string
  titre: string
  element: ResumeElement
  photos: PhotoExistant[]
}

export interface DiapoRecapitulatif {
  type: 'recapitulatif'
  cle: string
  titre: string
  lignes: { cle: string; titre: string; couleur: string; principal: string; autres: string[] }[]
  partie: { n: number; sur: number } | null
}

/** Ce qu'un élément montre sur une feuille, dans la légende. */
export interface LegendeFeuille {
  cle: CleElement
  titre: string
  couleur: string
  /** « 1 à 14 » : ses numéros sur le plan. */
  numeros: string
  /** La quantité principale, pour un étage : « 140,46 m² ». */
  quantite: string
  /** Les autres quantités de l'élément sur la feuille : « Plinthes 170,04 ml ». */
  detail: string[]
}

/** La liste numérotée des formes d'un élément sur une feuille, complète. */
export interface ListeElement {
  cle: CleElement
  titre: string
  couleur: string
  lignes: LigneListe[]
  /** La liste reprend sur cette page, après une précédente. */
  suite: boolean
}

/**
 * Une feuille du jeu, une seule fois : le plan avec tous ses repérages, la
 * légende de ses éléments et leurs listes. Une liste trop longue continue sur
 * une page de suite, sans plan : rien n'est coupé.
 */
export interface DiapoFeuille {
  type: 'feuille'
  cle: string
  titre: string
  sousTitre: string | null
  feuille: FeuilleMetre
  formes: FormeReperee[]
  /** Vide sur une page de suite. */
  legende: LegendeFeuille[]
  listes: ListeElement[]
  /** Une page de suite : la liste seule, sur toute la largeur. */
  suite: boolean
  /** Des lignes de liste resserrées : il ne manquait que peu de place pour tout garder à côté du plan. */
  serree: boolean
}

/** Une ligne du récapitulatif : une quantité d'un élément, feuille par feuille. */
export interface LigneRecap {
  cle: string
  element: ResumeElement
  /** Vrai sur la première ligne d'un élément : son nom s'y écrit. */
  premiere: boolean
  libelle: string
  /** Une cellule par colonne, étages identiques compris ; null si l'élément n'y est pas. */
  valeurs: (string | null)[]
  total: string
}

/** Le récapitulatif, comme la feuille de métré des pros : une colonne par façade, ou par niveau. */
export interface DiapoRecap {
  type: 'recap'
  cle: string
  titre: string
  sousTitre: string | null
  colonnes: { cle: string; libelle: string; multiplicateur: number }[]
  lignes: LigneRecap[]
  partie: { n: number; sur: number } | null
}

/** Le métré rangé par code CFC, comme un devis. */
export interface DiapoCfc {
  type: 'cfc'
  cle: string
  titre: string
  lignes: { cle: string; groupe: string | null; code: string; libelle: string; quantite: string; source: string }[]
  partie: { n: number; sur: number } | null
}

export type Diapositive =
  | DiapoTitre | DiapoFeuille | DiapoRecap | DiapoCfc
  | DiapoReperage | DiapoTableau | DiapoSiaPlan | DiapoSiaTableau | DiapoExistant | DiapoRecapitulatif

export interface OptionsPresentation {
  /** Les éléments écartés, par leur clé ; CLE_SIA416 écarte les surfaces SIA 416. */
  exclus: string[]
  titre: boolean
  photos: boolean
  recapitulatif: boolean
  /** Le dessin en retrait sous les formes. Il ne change que le rendu du plan. */
  attenue: boolean
}

export const OPTIONS_PRESENTATION: OptionsPresentation = { exclus: [], titre: true, photos: true, recapitulatif: true, attenue: true }

export interface ContextePresentation {
  batiment: string
  adresse: string
  date: Date
  ouvrages: OuvragePresentation[]
  /** La photo de garde du dossier, choisie dans Photos ou la première venue. */
  photoDeGarde: string | null
  /** Le métré rangé par code CFC (par-cfc.ts), pour sa page. */
  cfc?: GroupeCfc[]
}

const DATE_LONGUE = new Intl.DateTimeFormat('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' })

/** Les quantités qui méritent une colonne : la principale, et les autres quand elles ne sont pas nulles. */
export function colonnesDe(totaux: QuantiteDerivee[]): ColonneTableau[] {
  return totaux.filter((d, i) => i === 0 || d.valeur !== 0).map((d) => ({ cle: d.cle, libelle: d.libelle, unite: d.unite }))
}

const valeurDe = (ds: QuantiteDerivee[], cle: string) => ds.find((d) => d.cle === cle)?.valeur ?? 0
const resume = (e: ElementMetre): ResumeElement => ({ cle: e.cle, titre: e.titre, couleur: e.couleur })
const pluriel = (n: number, mot: string, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`

function decouper<T>(xs: T[], n: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n))
  return out.length ? out : [[]]
}

/** « 1 à 3 », ou le seul numéro. */
function plage(formes: FormeReperee[]): string {
  if (!formes.length) return ''
  const a = formes[0].numero, b = formes[formes.length - 1].numero
  return a === b ? String(a) : `${a} à ${b}`
}

/** Le niveau dit sous le titre d'un repérage, quand le libellé de la feuille ne le dit pas déjà. */
function sousTitreDe(f: FeuilleMetre): string | null {
  const parts = [
    sansAccents(f.libelle).includes(sansAccents(f.niveau)) ? null : f.niveau,
    f.multiplicateur > 1 ? `${f.multiplicateur} étages identiques` : null,
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

function diaposSia416(sia: Sia416, pieces: ElementMetre | undefined): Diapositive[] {
  const out: Diapositive[] = []
  const parFeuille = new Map((pieces?.etages ?? []).map((x) => [x.feuille.cle, x]))
  for (const e of sia.etages) {
    const x = parFeuille.get(e.cle)
    if (!x || !e.pieces.length) continue
    const categorie = new Map(e.pieces.map((p) => [p.id, p.categorie]))
    const formes: FormeSia416[] = x.formes.map((f) => {
      const c = categorie.get(f.id) ?? null
      return { ...f, categorie: c, couleur: c ? COULEURS_SIA416[c] : COULEUR_NON_AFFECTEE }
    })
    const legende: LegendeSia416[] = [
      ...CATEGORIES_SIA416.filter((c) => e.categories[c] > 0)
        .map((c) => ({ cle: c, nom: NOMS_SIA416[c], couleur: COULEURS_SIA416[c], surface: quantiteLisible(e.categories[c], 'm²') })),
      ...(e.nonAffectee > 0 ? [{ cle: 'non' as const, nom: 'Pièces sans affectation', couleur: COULEUR_NON_AFFECTEE, surface: quantiteLisible(e.nonAffectee, 'm²') }] : []),
    ]
    out.push({
      type: 'sia-plan',
      cle: `sia-plan-${e.cle}`,
      titre: `Surfaces SIA 416 · ${x.feuille.libelle}`,
      sousTitre: sousTitreDe(x.feuille),
      feuille: x.feuille,
      formes,
      legende,
      mention: MENTION_SIA416,
    })
  }
  const t = sia.total
  const avecNonAffectee = t.nonAffectee > 0
  const colonnes = [
    { cle: 'SP', libelle: 'SP', couleur: null },
    { cle: 'SN', libelle: 'SN', couleur: null },
    { cle: 'SC', libelle: 'SC', couleur: null },
    ...CATEGORIES_SIA416.map((c) => ({ cle: c, libelle: c, couleur: COULEURS_SIA416[c] })),
    ...(avecNonAffectee ? [{ cle: 'NA', libelle: 'Non aff.', couleur: COULEUR_NON_AFFECTEE }] : []),
  ]
  const nc = (v: number | null) => (v == null ? 'n.c.' : quantiteLisible(v, 'm²'))
  const valeurs = (e: { sp: number | null; sn: number; sc: number | null; categories: Record<CategorieSia416, number>; nonAffectee: number }) => [
    e.sp, e.sn, e.sc, ...CATEGORIES_SIA416.map((c) => e.categories[c]), ...(avecNonAffectee ? [e.nonAffectee] : []),
  ]
  const etages = ordonnerParNiveau(sia.etages, (e) => e.nom, (e) => sia.etages.indexOf(e))
  out.push({
    type: 'sia-tableau',
    cle: 'sia-tableau',
    titre: 'Surfaces SIA 416',
    colonnes,
    lignes: etages.map((e) => ({
      cle: e.cle,
      niveau: e.nom,
      multiplicateur: e.multiplicateur,
      cellules: valeurs(e).map((v) => ({
        total: nc(v == null ? null : v * e.multiplicateur),
        parEtage: e.multiplicateur > 1 && v ? `${quantiteLisible(v, 'm²')} par étage` : null,
      })),
    })),
    total: valeurs(t).map(nc),
    synthese: {
      sp: nc(t.sp),
      sn: nc(t.sn),
      sc: nc(t.sc),
      parts: [
        ...CATEGORIES_SIA416.map((c) => ({ cle: c as string, libelle: c as string, couleur: COULEURS_SIA416[c], v: t.categories[c] })),
        { cle: 'NA', libelle: 'Non affectée', couleur: COULEUR_NON_AFFECTEE, v: t.nonAffectee },
      ].filter((x) => x.v > 0).map(({ v, ...x }) => ({ ...x, valeur: quantiteLisible(v, 'm²'), part: t.sn > 0 ? v / t.sn : 0 })),
    },
    mention: MENTION_SIA416,
    alertes: sia.alertes.slice(0, 3),
  })
  return out
}

/**
 * La place de la colonne à côté du plan, en pixels de page, et ce que prend
 * chaque chose : de quoi savoir d'avance ce qui tient, et poser le reste sur
 * une page de suite plutôt que de le couper. Les hauteurs sont celles du
 * rendu (PresentationMetres.tsx), arrondies vers le haut.
 */
const COLONNE = { hauteur: 540, entete: 24, legende: 26, ligneDeDetail: 15, marge: 14, titreDeListe: 22, ligne: 18, entreListes: 10 } as const
/** Caractères d'une ligne de détail de la légende, avant qu'elle ne passe à la ligne. */
const DETAIL_PAR_LIGNE = 44
/** Caractères du nom d'une forme dans une liste, avant qu'il ne passe à la ligne. */
const NOM_PAR_LIGNE = 40
/** Les lignes que prend le nom d'une forme : un nom long passe à la ligne, et la place se compte. */
const lignesDuNom = (nom: string) => Math.max(1, Math.ceil(nom.length / NOM_PAR_LIGNE))
/** La hauteur d'une ligne de liste resserrée (PresentationMetres.tsx). */
const LIGNE_SERREE = 15

/**
 * Répartit les listes d'une feuille : la page du plan d'abord, tant que la
 * place le permet, puis des pages de suite, sans jamais couper une ligne.
 * `place` et `titre` se comptent en lignes de liste.
 */
function paginerListes(listes: { e: ElementMetre; lignes: ListeElement['lignes'] }[], place: number, titre: number): ListeElement[][] {
  const pages: ListeElement[][] = [[]]
  for (const { e, lignes } of listes) {
    let reste = lignes
    let suite = false
    while (reste.length) {
      // Pas de titre seul en bas de page : au moins une ligne doit le suivre.
      if (place < titre + lignesDuNom(reste[0].nom)) { pages.push([]); place = LIGNES_PAR_SUITE }
      // Autant de lignes que la place en tient, un nom sur deux lignes comptant pour deux.
      let k = 0
      let prises = titre
      while (k < reste.length && prises + lignesDuNom(reste[k].nom) <= place) prises += lignesDuNom(reste[k++].nom)
      if (!k) prises += lignesDuNom(reste[k++].nom)
      pages[pages.length - 1].push({ cle: e.cle, titre: e.titre, couleur: e.couleur, lignes: reste.slice(0, k), suite })
      place -= prises
      reste = reste.slice(k)
      suite = true
    }
  }
  return pages
}
/** Lignes de liste sur une page de suite : trois colonnes sur toute la largeur. */
const LIGNES_PAR_SUITE = 3 * 25
/** Lignes d'un récapitulatif sur une page. */
const LIGNES_PAR_RECAP = 16
/** La hauteur du tableau CFC sur une page, et ce que prend chaque ligne (PresentationMetres.tsx). */
const CFC_HAUTEUR = 500
const CFC_LIGNE = 29
const CFC_LIGNE_DE_SOURCE = 16
/** Caractères d'une source avant qu'elle ne passe à la ligne. */
const CFC_SOURCE_PAR_LIGNE = 105

/** « 27 Aménagements intérieurs 1 » : le groupe d'un code CFC, pour le redire en haut d'une page de suite. */
function groupeDe(code: string, groupes: GroupeCfc[]): string {
  const g = groupes.find((x) => x.code === code.slice(0, 2))
  return g ? `${g.code} ${g.titre}` : `CFC ${code.slice(0, 2)}`
}

/** Le rang d'une feuille dans le dossier : les façades, la toiture, puis les niveaux du bas vers le haut. */
function rangDeFeuille(f: FeuilleMetre): [number, number] {
  const groupe = f.vue === 'elevation' ? 0 : f.vue === 'toiture' ? 1 : f.vue === 'plan_etage' ? 2 : 3
  const niveau = f.vue === 'plan_etage' ? rangDuNiveau(f.niveau) ?? 50 : 0
  return [groupe, niveau * 100_000 + f.rang]
}

/** Les éléments d'une feuille, dans l'ordre des éléments, avec leurs formes. */
function feuillesDuDossier(retenus: ElementMetre[]): { feuille: FeuilleMetre; items: { e: ElementMetre; x: EtageDeLElement }[] }[] {
  const parFeuille = new Map<string, { feuille: FeuilleMetre; items: { e: ElementMetre; x: EtageDeLElement }[] }>()
  for (const e of retenus) {
    for (const x of e.etages) {
      const g = parFeuille.get(x.feuille.cle) ?? { feuille: x.feuille, items: [] }
      g.items.push({ e, x })
      parFeuille.set(x.feuille.cle, g)
    }
  }
  return [...parFeuille.values()].sort((a, b) => {
    const [ga, ra] = rangDeFeuille(a.feuille), [gb, rb] = rangDeFeuille(b.feuille)
    return ga - gb || ra - rb
  })
}

/** Le titre d'une feuille : son niveau, ou ce qu'elle montre ; le libellé du cartouche en dessous. */
function titreDeFeuille(f: FeuilleMetre): { titre: string; sousTitre: string | null } {
  const sous = [
    f.libelle,
    f.echelleImprimee ? `1:${f.echelleImprimee}` : null,
    f.multiplicateur > 1 ? `vaut ${f.multiplicateur} étages identiques` : null,
  ].filter(Boolean).join(' · ')
  return { titre: f.niveau, sousTitre: sous || null }
}

/**
 * Les pages d'une feuille : la première avec le plan, puis des pages de suite
 * tant que les listes continuent. Sur la feuille, chaque forme mesurée prend
 * un numéro, de 1 à n, et un seul : la liste le reprend. Un élément compté
 * (portes, fenêtres vues en plan) se pointe sans numéro, sa couleur suffit et
 * son nombre est dans la légende.
 */
function diaposDeFeuille(feuille: FeuilleMetre, items: { e: ElementMetre; x: EtageDeLElement }[]): DiapoFeuille[] {
  const { titre, sousTitre } = titreDeFeuille(feuille)
  let n = 0
  const renumerotees = items.map(({ e, x }) => ({
    e, x,
    formes: x.formes.map((f) => ({ ...f, numero: e.categorie ? 0 : ++n })),
  }))
  const legende: LegendeFeuille[] = renumerotees.map(({ e, x, formes }) => {
    const [principal, ...autres] = x.parEtage
    return {
      cle: e.cle,
      titre: e.titre,
      couleur: e.couleur,
      numeros: e.categorie ? '' : plage(formes),
      quantite: principal ? quantiteLisible(principal.valeur, principal.unite) : '',
      detail: autres.filter((d) => d.valeur !== 0).map((d) => `${d.libelle} ${quantiteLisible(d.valeur, d.unite)}`),
    }
  })
  // Les listes : les surfaces et les longueurs, nommées. Un élément compté se
  // lit dans la légende, comme un élément d'une seule forme : sa quantité y est déjà.
  const listes = renumerotees
    .filter(({ e, formes }) => !e.categorie && formes.length > 1)
    .map(({ e, formes }) => ({ e, lignes: formes.map((f) => ({ numero: f.numero, nom: f.nom, quantite: quantiteLisible(f.valeur, f.unite) })) }))
  // La place à côté du plan, une fois la légende posée, comptée en lignes de liste.
  const hauteurLegende = legende.reduce<number>((h, x) => {
    const detail = [x.numeros ? `N° ${x.numeros}` : '', ...x.detail].filter(Boolean).join(' · ')
    return h + COLONNE.legende + Math.ceil(detail.length / DETAIL_PAR_LIGNE) * COLONNE.ligneDeDetail
  }, COLONNE.entete)
  const placeEnPx = COLONNE.hauteur - hauteurLegende - COLONNE.marge
  // La place et le titre d'une liste (avec l'espace qui le précède), en lignes de la hauteur donnée.
  const paginer = (ligne: number) => paginerListes(listes, Math.floor(placeEnPx / ligne), Math.ceil((COLONNE.titreDeListe + COLONNE.entreListes) / ligne))
  let pages = paginer(COLONNE.ligne)
  // S'il ne manque que quelques lignes, des lignes resserrées gardent tout à
  // côté du plan, plutôt qu'une page de suite presque vide.
  let serree = false
  if (pages.length > 1) {
    const resserrees = paginer(LIGNE_SERREE)
    if (resserrees.length === 1) { pages = resserrees; serree = true }
  }
  return pages.map((ls, k) => ({
    type: 'feuille' as const,
    cle: `feuille-${feuille.cle}${k ? `-suite-${k}` : ''}`,
    titre: k ? `${titre} (suite)` : titre,
    sousTitre,
    feuille,
    formes: k ? [] : renumerotees.flatMap(({ formes }) => formes),
    legende: k ? [] : legende,
    listes: ls,
    suite: k > 0,
    serree,
  }))
}

/**
 * Le récapitulatif d'un groupe de feuilles (les façades, ou les niveaux) :
 * une colonne par feuille, une ligne par quantité de chaque élément, et le
 * total, étages identiques compris. Comme la feuille de métré des pros.
 */
function diaposRecap(titre: string, sousTitre: string, feuilles: { feuille: FeuilleMetre; items: { e: ElementMetre; x: EtageDeLElement }[] }[]): DiapoRecap[] {
  if (!feuilles.length) return []
  const colonnes = feuilles.map(({ feuille }) => ({ cle: feuille.cle, libelle: feuille.niveau, multiplicateur: feuille.multiplicateur }))
  const elements: ElementMetre[] = []
  for (const { items } of feuilles) for (const { e } of items) if (!elements.includes(e)) elements.push(e)
  const lignes: LigneRecap[] = []
  for (const e of elements) {
    const cles = e.totaux.filter((d, i) => i === 0 || d.valeur !== 0)
    cles.forEach((d, i) => {
      let somme = 0
      const valeurs = feuilles.map(({ feuille }) => {
        const x = e.etages.find((y) => y.feuille.cle === feuille.cle)
        if (!x) return null
        const v = valeurDe(x.total, d.cle)
        somme += v
        return quantiteLisible(v, d.unite)
      })
      lignes.push({ cle: `${e.cle}-${d.cle}`, element: resume(e), premiere: i === 0, libelle: d.libelle, valeurs, total: quantiteLisible(somme, d.unite) })
    })
  }
  const parties = decouper(lignes, LIGNES_PAR_RECAP)
  return parties.map((ls, k) => ({
    type: 'recap',
    cle: `recap-${sansAccents(titre).replace(/[^a-z]+/g, '-')}-${k + 1}`,
    titre: k ? `${titre} (suite)` : titre,
    sousTitre,
    colonnes,
    lignes: ls.map((l, j) => (j === 0 && !l.premiere ? { ...l, premiere: true } : l)),
    partie: parties.length > 1 ? { n: k + 1, sur: parties.length } : null,
  }))
}

function diaposCfc(groupes: GroupeCfc[]): DiapoCfc[] {
  const lignes = groupes.flatMap((g) => g.lignes.map((l, i) => ({
    cle: `${l.code}-${l.libelle}`,
    groupe: i === 0 ? `${g.code} ${g.titre}` : null,
    code: l.code,
    libelle: l.libelle,
    quantite: quantiteLisible(l.quantite, l.unite),
    source: l.detail ? `${l.source} : ${l.detail}` : l.source,
  })))
  if (!lignes.length) return []
  // Des pages remplies à la hauteur : un titre de groupe et une source sur deux lignes comptent.
  const parties: (typeof lignes)[] = [[]]
  let reste = CFC_HAUTEUR
  for (const l of lignes) {
    const h = CFC_LIGNE + (l.groupe ? CFC_LIGNE : 0) + (Math.ceil(l.source.length / CFC_SOURCE_PAR_LIGNE) - 1) * CFC_LIGNE_DE_SOURCE
    if (h > reste && parties[parties.length - 1].length) { parties.push([]); reste = CFC_HAUTEUR }
    // Une page qui commence au milieu d'un groupe en redit le titre.
    const ligne = !l.groupe && parties[parties.length - 1].length === 0 && parties.length > 1
      ? { ...l, groupe: `${groupeDe(l.code, groupes)} (suite)` }
      : l
    parties[parties.length - 1].push(ligne)
    reste -= h + (ligne.groupe && !l.groupe ? CFC_LIGNE : 0)
  }
  return parties.map((ls, k) => ({
    type: 'cfc',
    cle: `cfc-${k + 1}`,
    titre: k ? 'Métré par code CFC (suite)' : 'Métré par code CFC',
    lignes: ls,
    partie: parties.length > 1 ? { n: k + 1, sur: parties.length } : null,
  }))
}

/**
 * Les pages, dans l'ordre d'un dossier de métré : la page de titre ; chaque
 * feuille une fois, façades, toiture puis niveaux ; le récapitulatif par
 * façade et par niveau ; le métré par code CFC ; les surfaces SIA 416 en
 * référence ; les photos de l'existant. Rien de validé : aucune page.
 */
export function composerPresentation(
  elements: ElementMetre[], sia: Sia416, ctx: ContextePresentation, options: OptionsPresentation,
): Diapositive[] {
  if (!elements.length) return []
  const exclus = new Set(options.exclus)
  const retenus = elements.filter((e) => !exclus.has(e.cle))
  const avecSia = !exclus.has(CLE_SIA416) && sia.etages.some((e) => e.pieces.length > 0)
  const feuilles = feuillesDuDossier(retenus)
  const facades = feuilles.filter((f) => f.feuille.vue === 'elevation' || f.feuille.vue === 'toiture')
  const niveaux = feuilles.filter((f) => !facades.includes(f))
  const cfc = options.recapitulatif ? diaposCfc(ctx.cfc ?? []) : []
  const out: Diapositive[] = []

  if (options.titre) {
    const premiere = feuilles[0]
    const image: DiapoTitre['image'] = ctx.photoDeGarde
      ? { genre: 'photo', src: ctx.photoDeGarde }
      : premiere ? { genre: 'plan', feuille: premiere.feuille, formes: premiere.items.flatMap(({ x }) => x.formes) } : null
    const sommaire = [
      { cle: 'feuilles', titre: `Plans de repérage, ${pluriel(feuilles.length, 'feuille')}`, couleur: '' },
      ...(options.recapitulatif && retenus.length ? [{ cle: 'recap', titre: 'Récapitulatif par façade et par niveau', couleur: '' }] : []),
      ...(cfc.length ? [{ cle: 'cfc', titre: 'Métré par code CFC', couleur: '' }] : []),
      ...(avecSia ? [{ cle: CLE_SIA416, titre: 'Surfaces SIA 416', couleur: '' }] : []),
    ]
    out.push({
      type: 'titre',
      cle: 'titre',
      titre: 'Plans de repérage et métré',
      batiment: ctx.batiment,
      adresse: ctx.adresse,
      date: DATE_LONGUE.format(ctx.date),
      image,
      sommaire,
    })
  }

  for (const { feuille, items } of feuilles) out.push(...diaposDeFeuille(feuille, items))
  if (options.recapitulatif && retenus.length) {
    out.push(...diaposRecap('Récapitulatif par façade', 'Étages identiques compris, total à droite', facades))
    out.push(...diaposRecap('Récapitulatif par niveau', 'Étages identiques compris, total à droite', niveaux))
  }
  out.push(...cfc)
  if (avecSia) out.push(...diaposSia416(sia, undefined).filter((d) => d.type === 'sia-tableau'))
  if (options.photos) {
    for (const e of retenus) {
      const photos = photosDeLElement(e, ctx.ouvrages)
      if (photos.length) out.push({ type: 'existant', cle: `existant-${e.cle}`, titre: `Existant · ${e.titre}`, element: resume(e), photos })
    }
  }
  return out
}

/**
 * Les feuilles à rendre pour ces diapositives, une fois chacune : le cadre est
 * le même pour tous les éléments d'une feuille. La page de titre montre son
 * plan tel quel ; les repérages, en retrait quand on le demande.
 */
export function feuillesARendre(diapositives: Diapositive[], attenue: boolean): { feuille: FeuilleMetre; attenue: boolean }[] {
  const out = new Map<string, { feuille: FeuilleMetre; attenue: boolean }>()
  const ajouter = (feuille: FeuilleMetre, enRetrait: boolean) => {
    const k = `${feuille.cle}@${enRetrait ? 'a' : 'c'}`
    if (!out.has(k)) out.set(k, { feuille, attenue: enRetrait })
  }
  for (const d of diapositives) {
    if (d.type === 'titre' && d.image?.genre === 'plan') ajouter(d.image.feuille, false)
    if (d.type === 'reperage' || d.type === 'sia-plan' || (d.type === 'feuille' && !d.suite)) ajouter(d.feuille, attenue)
  }
  return [...out.values()]
}

/**
 * L'échelle graphique d'un plan : la longueur ronde (1, 2, 5, 10 m…) dont la
 * barre approche le plus 140 px de diapositive, sans dépasser 220.
 * `reperesParPixel` dit combien d'unités du repère des annotations tient un
 * pixel de la diapositive, une fois le cadre posé dans sa place.
 */
export function echelleGraphique(pxParM: number, reperesParPixel: number): { metres: number; longueur: number } | null {
  if (!(pxParM > 0) || !(reperesParPixel > 0)) return null
  const parMetre = pxParM / reperesParPixel
  const ronds = [0.5, 1, 2, 5, 10, 20, 50, 100, 200].filter((m) => m * parMetre <= 220)
  if (!ronds.length) return null
  const choix = ronds.reduce((a, b) => (Math.abs(b * parMetre - 140) < Math.abs(a * parMetre - 140) ? b : a))
  const longueur = choix * parMetre
  return longueur >= 30 ? { metres: choix, longueur } : null
}

/** « Métrés Immeuble Les Essais 18.10.2026 » : le nom du PDF, sans les caractères qu'un système de fichiers refuse. */
export function nomDuPdf(batiment: string, date = new Date()): string {
  const jj = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const propre = batiment.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'bâtiment'
  return `Métrés ${propre} ${jj}.${mm}.${date.getFullYear()}`
}
