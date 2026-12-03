/**
 * Le panneau des quantités de l'outil Métrés : ce qui est mesuré sur tout le
 * jeu de plans, rangé comme un métreur le range.
 *
 * Trois niveaux, comme chez les logiciels de métré : la classification
 * (pièces, façades, fenêtres, murs…), puis l'étage (une feuille du jeu), puis
 * chaque forme posée sur le plan. Chaque niveau porte ses totaux, et chaque
 * forme ce qu'on en tire : une pièce donne son sol et le périmètre de ses
 * plinthes, une façade sa surface brute, ses ouvertures et sa surface nette,
 * un mur tracé en longueur la surface d'une face à la hauteur de l'étage.
 *
 * Les règles de phase 1 tiennent toujours : une proposition de l'IA est
 * listée, marquée « à valider », et n'entre dans aucun total ; un étage type
 * vaut pour chaque étage qu'il représente ; une forme posée sur une feuille
 * sans échelle n'a pas de mesure. La forme en cours de tracé, elle, compte
 * déjà : c'est celle qu'on est en train de mesurer, et le total la suit.
 *
 * Chaque forme garde son plan, sa page et son identifiant : c'est par là que
 * le panneau relie chaque chiffre à sa forme, dans les deux sens.
 *
 * Ce qu'on tire de chaque forme suit ce que les pros chiffrent : les parois
 * d'une pièce (peinture, cage d'escalier), la faïence d'une salle de bains
 * ou d'un WC et la crédence d'une cuisine (revetements.ts), la largeur d'une
 * fenêtre (sa tablette), le périmètre d'une emprise (pied de façade,
 * échafaudage) et le bord d'une toiture (acrotère, couvertine, ligne de vie).
 *
 * Module pur, sans canevas ni réseau, pour être vérifiable par les tests.
 */
import type { ApiPlan, ConfianceZone, FeuillesPlan, PlanAnnotation, PlanPoint, TypeZoneIA } from '../api-types'
import { CATEGORIE, type CategorieComptee } from '../base-cfc/comptages'
import { aireDeLaForme, airePolygone, echelleDePage, facteurDeDeveloppement, longueurPolyligne, natureDuTrace } from '../plan-quantites'
import { COULEURS_CATEGORIE, COULEURS_PAR_TYPE, NOMS_TYPES_ZONE, nomDuRepere } from './analyse-ia'
import { enAttente, estPdf, feuilleDe, multiplicateur, NOMS_VUES } from './feuilles'
import { au, baieDuRepere, DALLE, LINTEAU, SOUS_PLAFOND, type LectureMaquette } from './baies'
import { centreDeSurface, pointDansPolygone } from './formes'
import { rangDuNiveau } from './niveaux'
import { faienceDeLaPiece, type BaieDuMur } from './revetements'
import type { UniteRecap } from './recapitulatif'
import type { CategorieSia416, EntreeEtageSia416 } from './sia416'

/** Hauteur d'étage par défaut, sans fiche du dossier ni réglage de la feuille. */
export const HAUTEUR_PAR_DEFAUT = 2.7

export type CleClassification =
  | 'pieces' | 'facades' | 'fenetres' | 'portes' | 'toiture' | 'dalles' | 'murs' | 'gardeCorps' | 'descentes'
  | 'balcons' | 'portesInterieures' | 'equipements' | 'libres'

/**
 * Les blocs du panneau, comme sur la feuille de métré des pros : l'extérieur
 * (façades et ce qui s'y trouve, toiture), puis l'intérieur niveau par niveau.
 */
export type GroupeClassification = 'exterieur' | 'interieur' | 'autres'

export const TITRES_GROUPES: Record<GroupeClassification, string> = {
  exterieur: 'Extérieur',
  interieur: 'Intérieur, par niveau',
  autres: 'Autres mesures',
}

export interface DefinitionClassification {
  cle: CleClassification
  titre: string
  groupe: GroupeClassification
  couleur: string
  /** L'outil qui dessine dans cette classification. */
  outil: 'surface' | 'longueur' | 'comptage'
  /** Le type que prend une forme dessinée dedans ; null pour les mesures libres et les comptages. */
  typeZone: TypeZoneIA | null
  /** Les catégories de repères qui s'y rangent ; la première est celle qu'on pose en y dessinant. */
  categories?: readonly CategorieComptee[]
}

/**
 * Les classifications, élément par élément comme une nomenclature de métré :
 * un repère compté sur un plan se range avec ce qu'il est (une fenêtre avec
 * les fenêtres, la porte d'entrée avec les portes en façade, une porte
 * palière avec les portes), pas dans un fourre-tout des « comptés ».
 */
export const CLASSIFICATIONS: readonly DefinitionClassification[] = [
  { cle: 'facades', titre: 'Façades', groupe: 'exterieur', couleur: COULEURS_PAR_TYPE.facade, outil: 'surface', typeZone: 'facade' },
  { cle: 'fenetres', titre: 'Fenêtres en façade', groupe: 'exterieur', couleur: COULEURS_PAR_TYPE.fenetre, outil: 'surface', typeZone: 'fenetre', categories: ['fenetre'] },
  { cle: 'portes', titre: 'Portes en façade', groupe: 'exterieur', couleur: '#d97706', outil: 'surface', typeZone: 'porte', categories: ['porte_entree'] },
  { cle: 'gardeCorps', titre: 'Garde-corps', groupe: 'exterieur', couleur: COULEURS_PAR_TYPE.garde_corps, outil: 'longueur', typeZone: 'garde_corps' },
  { cle: 'balcons', titre: 'Balcons', groupe: 'exterieur', couleur: COULEURS_CATEGORIE.balcon, outil: 'comptage', typeZone: null, categories: ['balcon'] },
  { cle: 'descentes', titre: 'Descentes EP', groupe: 'exterieur', couleur: COULEURS_PAR_TYPE.descente, outil: 'longueur', typeZone: 'descente' },
  { cle: 'toiture', titre: 'Toiture', groupe: 'exterieur', couleur: COULEURS_PAR_TYPE.toiture, outil: 'surface', typeZone: 'toiture', categories: ['fenetre_toit'] },
  { cle: 'pieces', titre: 'Pièces', groupe: 'interieur', couleur: COULEURS_PAR_TYPE.piece, outil: 'surface', typeZone: 'piece' },
  // Une forme dessinée ici est une emprise : c'est elle qui donne la SP d'un étage, au nu extérieur.
  { cle: 'dalles', titre: 'Emprise', groupe: 'interieur', couleur: COULEURS_PAR_TYPE.emprise, outil: 'surface', typeZone: 'emprise' },
  { cle: 'murs', titre: 'Murs', groupe: 'interieur', couleur: COULEURS_PAR_TYPE.mur, outil: 'longueur', typeZone: 'mur' },
  { cle: 'portesInterieures', titre: 'Portes', groupe: 'interieur', couleur: COULEURS_CATEGORIE.porte_interieure, outil: 'comptage', typeZone: null, categories: ['porte_interieure', 'porte_paliere'] },
  { cle: 'equipements', titre: 'Cuisines et sanitaires', groupe: 'interieur', couleur: COULEURS_CATEGORIE.cuisine, outil: 'comptage', typeZone: null, categories: ['cuisine', 'appareil_sanitaire'] },
  { cle: 'libres', titre: 'Mesures libres', groupe: 'autres', couleur: '#111827', outil: 'surface', typeZone: null },
]

/** La classification de chaque catégorie de repère : celle qui la déclare. */
export const CLASSIFICATION_DE_CATEGORIE = Object.fromEntries(
  CLASSIFICATIONS.flatMap((c) => (c.categories ?? []).map((k) => [k, c.cle])),
) as Record<CategorieComptee, CleClassification>

export const CLASSIFICATION: Record<CleClassification, DefinitionClassification> = Object.fromEntries(
  CLASSIFICATIONS.map((c) => [c.cle, c]),
) as Record<CleClassification, DefinitionClassification>

const PAR_TYPE: Record<TypeZoneIA, CleClassification> = {
  piece: 'pieces', facade: 'facades', fenetre: 'fenetres', porte: 'portes', toiture: 'toiture',
  emprise: 'dalles', dalle: 'dalles', mur: 'murs', garde_corps: 'gardeCorps', descente: 'descentes', autre: 'libres',
}

/** La classification d'une forme ; null pour ce qui ne se métré pas (note, flèche, croquis, calque). */
export function classificationDe(a: Pick<PlanAnnotation, 'type' | 'points' | 'repere' | 'proposition' | 'typeZone'>): CleClassification | null {
  if (a.type === 'repere') return a.repere ? CLASSIFICATION_DE_CATEGORIE[a.repere.categorie] ?? null : null
  if (natureDuTrace(a) === 'aucune') return null
  const t = a.proposition?.type ?? a.typeZone ?? null
  return t ? PAR_TYPE[t] : 'libres'
}

export interface QuantiteDerivee {
  cle: string
  libelle: string
  valeur: number
  unite: UniteRecap
}

export interface InstanceQ {
  id: string
  planId: string
  page: number
  nom: string
  nature: 'surface' | 'longueur' | 'comptage'
  /** Mesure de la forme, pour un seul étage ; null sans échelle. Un comptage vaut 1. */
  valeur: number | null
  unite: UniteRecap
  /** Ce qu'on tire de la forme : plinthes, ouvertures, face de mur. */
  derivees: QuantiteDerivee[]
  aValider: boolean
  /** Hors des totaux pour une autre raison que la validation : un repère déjà compté sur un plan d'étage. */
  horsTotal: string | null
  confiance: ConfianceZone | null
  couleur: string
  categorie?: CategorieComptee
  typeZone: TypeZoneIA | null
  /** Catégorie SIA 416 choisie à la main, pour une pièce. */
  sia416?: CategorieSia416
  /**
   * Pièce dont le centre tombe hors de toutes les emprises validées de sa
   * feuille : une annexe dont l'emprise n'est pas tracée. Elle reste dans les
   * pièces, mais pas dans la SN, puisque sa surface n'est pas dans la SP.
   */
  horsEmprise?: boolean
  /** La forme en cours de tracé, pas encore posée. */
  brouillon?: boolean
  /** L'annexe à laquelle la forme appartient (« Dépôt », « Garage ») ; absent : le bâtiment principal. */
  corps?: string
}

export interface EtageQ {
  /** `planId#page` */
  cle: string
  planId: string
  page: number
  /** Rang de la feuille dans le jeu : l'ordre des documents, puis des pages. */
  rang: number
  nom: string
  multiplicateur: number
  /** Hauteur d'étage retenue pour les murs, en mètres. */
  hauteur: number
  /** La hauteur vient du réglage de la feuille. */
  hauteurReglee: boolean
  instances: InstanceQ[]
  /** Étages identiques compris ; la première est la quantité principale. */
  derivees: QuantiteDerivee[]
  aValider: number
}

export interface ClassificationQ extends DefinitionClassification {
  etages: EtageQ[]
  /** Étages identiques compris ; la première est la quantité principale. */
  derivees: QuantiteDerivee[]
  aValider: number
  /** Formes validées posées sur une feuille sans échelle : sans mesure. */
  sansEchelle: number
  /** Toutes les formes listées, à valider comprises. */
  nombre: number
  /**
   * Les mêmes totaux, le bâtiment et chacune de ses annexes à part (corps
   * null : le bâtiment). Seulement quand la classification touche une annexe.
   */
  parCorps?: { corps: string | null; derivees: QuantiteDerivee[] }[]
}

export interface PanneauQuantites {
  classifications: ClassificationQ[]
  aValider: number
  sansEchelle: number
}

/** Un plan du jeu, ses feuilles, et ses annotations les plus récentes (celles de l'éditeur ouvert, s'il l'est). */
export interface PlanPourQuantites {
  plan: Pick<ApiPlan, 'id' | 'name' | 'mimeType' | 'scalePxPerM' | 'annotations'>
  feuilles: FeuillesPlan
}

/** La forme en cours de tracé dans l'éditeur ouvert. */
export interface Brouillon {
  planId: string
  page: number
  nature: 'surface' | 'longueur'
  points: PlanPoint[]
  typeZone: TypeZoneIA | null
}

export interface OptionsQuantites {
  /** Hauteur d'étage de la fiche du dossier ; HAUTEUR_PAR_DEFAUT sans elle. */
  hauteurDuDossier?: number | null
  brouillon?: Brouillon | null
}

/** Le nom d'une feuille dans le panneau : son niveau, sinon son titre, sinon sa page. */
export function nomDEtage(f: FeuillesPlan, page: number, nomPlan: string, pdf: boolean): string {
  const x = feuilleDe(f, page)
  const nom = x.niveau?.trim() || x.titre?.trim() || (x.type ? NOMS_VUES[x.type] : null)
  if (nom) return nom
  return pdf ? `${nomPlan}, page ${page}` : nomPlan
}

/** Le nom d'une forme : son libellé, sinon son type et son rang. */
function nomDe(a: PlanAnnotation, rang: number, cle: CleClassification): string {
  if (a.type === 'repere') return nomDuRepere(a)
  const t = (a.proposition?.libelle ?? a.text ?? '').trim()
  if (t) return t
  const type = a.typeZone ?? null
  if (type && type !== 'autre') return `${NOMS_TYPES_ZONE[type]} ${rang}`
  return cle === 'libres' && natureDuTrace(a) === 'longueur' ? `Longueur ${rang}` : `Surface ${rang}`
}

const d = (cle: string, libelle: string, valeur: number, unite: UniteRecap): QuantiteDerivee => ({ cle, libelle, valeur, unite })

/** Une porte-fenêtre se range avec les fenêtres, mais n'a pas de tablette : son nom le dit. */
const estPorteFenetre = (a: PlanAnnotation): boolean => /porte/i.test(a.proposition?.libelle ?? a.text ?? '')

/** Le type d'une forme : celui de sa proposition, sinon celui qu'elle a gardé une fois validée. */
const typeDe = (a: PlanAnnotation): TypeZoneIA | null => a.proposition?.type ?? a.typeZone ?? null

interface Brute {
  a: PlanAnnotation
  planId: string
  page: number
  cle: CleClassification
  nature: 'surface' | 'longueur' | 'comptage'
  valeur: number | null
  echelle: number | null
  aValider: boolean
  brouillon?: boolean
}

export function panneauDesQuantites(jeu: PlanPourQuantites[], options: OptionsQuantites = {}): PanneauQuantites {
  const hauteurDefaut = options.hauteurDuDossier && options.hauteurDuDossier > 0 ? options.hauteurDuDossier : HAUTEUR_PAR_DEFAUT
  const etagesConnus = new Map<string, { planId: string; page: number; nom: string; mult: number; hauteur: number; reglee: boolean; ordre: number; vue: string | null }>()
  const brutes: Brute[] = []

  for (const [rangPlan, { plan, feuilles }] of jeu.entries()) {
    const pdf = estPdf(plan)
    const etage = (page: number) => {
      const cle = `${plan.id}#${page}`
      let e = etagesConnus.get(cle)
      if (!e) {
        const x = feuilleDe(feuilles, page)
        const reglee = x.hauteurEtage != null && x.hauteurEtage > 0
        e = {
          planId: plan.id, page, nom: nomDEtage(feuilles, page, plan.name, pdf), mult: multiplicateur(x),
          hauteur: reglee ? x.hauteurEtage! : hauteurDefaut, reglee, ordre: rangPlan * 100_000 + page, vue: x.type ?? null,
        }
        etagesConnus.set(cle, e)
      }
      return e
    }
    const annotations = [...(plan.annotations ?? [])]
    const b = options.brouillon
    if (b && b.planId === plan.id && b.points.length >= (b.nature === 'surface' ? 3 : 2)) {
      annotations.push({ id: '__brouillon', type: b.nature === 'surface' ? 'hatch' : 'measure', points: b.points, page: b.page, typeZone: b.typeZone ?? undefined, text: 'En cours de tracé' })
    }
    for (const a of annotations) {
      const cle = classificationDe(a)
      if (!cle) continue
      const page = pdf ? a.page ?? 1 : 1
      etage(page)
      const echelle = echelleDePage(plan, page)
      const nature = a.type === 'repere' ? 'comptage' : natureDuTrace(a) === 'surface' ? 'surface' : 'longueur'
      const valeur = nature === 'comptage'
        ? 1
        : !echelle ? null
          : nature === 'surface' ? aireDeLaForme(a) / (echelle * echelle) : longueurPolyligne(a.points) / echelle
      brutes.push({ a, planId: plan.id, page, cle, nature, valeur, echelle, aValider: enAttente(a), brouillon: a.id === '__brouillon' })
    }
  }

  // Une même fenêtre se voit sur le plan d'étage et sur l'élévation : quand
  // une catégorie est pointée sur des plans d'étage, ce sont eux qui font foi
  // (même règle que le récapitulatif de phase 1).
  const vueDe = (x: Brute) => etagesConnus.get(`${x.planId}#${x.page}`)?.vue ?? null
  const categoriesEnPlan = new Set<CategorieComptee>()
  for (const x of brutes) {
    if (x.nature === 'comptage' && !x.aValider && vueDe(x) === 'plan_etage') categoriesEnPlan.add(x.a.repere!.categorie)
  }

  // Les emprises validées de chaque feuille : une pièce dont le centre n'est
  // dans aucune n'appartient pas au bâtiment dont on mesure la SP.
  const emprises = new Map<string, PlanPoint[][]>()
  for (const x of brutes) {
    if (x.cle !== 'dalles' || x.aValider || x.nature !== 'surface' || typeDe(x.a) !== 'emprise') continue
    const k = `${x.planId}#${x.page}`
    emprises.set(k, [...(emprises.get(k) ?? []), x.a.points])
  }
  const horsEmprise = (x: Brute): boolean => {
    const siennes = emprises.get(`${x.planId}#${x.page}`)
    if (!siennes?.length) return false
    const c = centreDeSurface(x.a.points)
    return !siennes.some((e) => pointDansPolygone(c, e))
  }

  const corpsDe = rattachementAuxAnnexes(jeu, brutes, vueDe)

  // Les portes et les fenêtres validées de chaque feuille, en mètres : la
  // faïence d'une pièce en retire celles posées dans ses murs.
  const lecture: LectureMaquette | null = jeu.find((x) => x.feuilles.batiment)?.feuilles.batiment?.donnees ?? null
  const baiesParFeuille = new Map<string, BaieDuMur[]>()
  const baiesDe = (x: Brute, hauteur: number): BaieDuMur[] => {
    const k = `${x.planId}#${x.page}`
    let liste = baiesParFeuille.get(k)
    if (!liste) {
      const sol = au(Math.max(LINTEAU + SOUS_PLAFOND, hauteur - DALLE))
      const rang = rangDuNiveau(etagesConnus.get(k)?.nom ?? '')
      liste = brutes.flatMap((o) => {
        const categorie = o.a.repere?.categorie
        if (o.planId !== x.planId || o.page !== x.page || o.aValider || o.nature !== 'comptage' || !categorie || !o.echelle || !o.a.points[0]) return []
        const baie = baieDuRepere(categorie, o.a.text ?? '', lecture, rang, sol)
        return baie ? [{ centre: [o.a.points[0].x / o.echelle, o.a.points[0].y / o.echelle] as [number, number], largeur: baie.largeur, bas: baie.bas, haut: baie.haut }] : []
      })
      baiesParFeuille.set(k, liste)
    }
    return liste
  }

  // Les ouvertures validées de chaque façade : celles dont le centre tombe dedans, sur la même feuille.
  const ouverturesDe = (f: Brute): number => {
    let s = 0
    for (const o of brutes) {
      if (o.planId !== f.planId || o.page !== f.page || o.aValider || o.valeur == null || o.nature !== 'surface') continue
      if (o.cle !== 'fenetres' && o.cle !== 'portes') continue
      if (pointDansPolygone(centreDeSurface(o.a.points), f.a.points)) s += o.valeur
    }
    return s
  }

  const rangs = new Map<string, number>()
  const instanceDe = (x: Brute, hauteur: number): InstanceQ => {
    const cleRang = `${x.planId}#${x.page}#${x.cle}`
    const rang = (rangs.get(cleRang) ?? 0) + 1
    rangs.set(cleRang, rang)
    const a = x.a
    const derivees: QuantiteDerivee[] = []
    if (x.valeur != null) {
      if (x.cle === 'pieces' && x.nature === 'surface' && x.echelle) {
        // Les plinthes font aussi le tour d'un poteau découpé dans la pièce.
        const tour = [a.points, ...(a.trous ?? [])].reduce((s, c) => s + longueurPolyligne([...c, c[0]]), 0)
        derivees.push(d('plinthes', 'Plinthes', tour / x.echelle, 'ml'))
        // Les parois, à la hauteur de l'étage : la peinture d'une pièce, les murs d'une cage d'escalier.
        derivees.push(d('parois', 'Parois', (tour / x.echelle) * hauteur, 'm²'))
        // La faïence d'une salle de bains ou d'un WC, la crédence d'une cuisine, baies retirées.
        const e = x.echelle
        const anneaux = [a.points, ...(a.trous ?? [])].map((c) => c.map((p): [number, number] => [p.x / e, p.y / e]))
        const f = faienceDeLaPiece(anneaux, nomDe(a, 0, 'pieces'), baiesDe(x, hauteur), au(Math.max(LINTEAU + SOUS_PLAFOND, hauteur - DALLE)))
        if (f) derivees.push(d('faience', f.libelle, f.surface, 'm²'))
      }
      if (x.cle === 'fenetres' && x.nature === 'surface' && x.echelle && !estPorteFenetre(a)) {
        // La largeur de la baie, qui donne la tablette ; une fenêtre d'angle arrondi est vue de côté.
        // Une porte-fenêtre n'a pas de tablette, mais un seuil.
        const xs = a.points.map((p) => p.x)
        derivees.push(d('largeur', 'Largeur', ((Math.max(...xs) - Math.min(...xs)) / x.echelle) * facteurDeDeveloppement(a), 'ml'))
      }
      if ((x.cle === 'toiture' || (x.cle === 'dalles' && typeDe(a) === 'emprise')) && x.nature === 'surface' && x.echelle) {
        derivees.push(d('perimetre', x.cle === 'toiture' ? 'Bord' : 'Périmètre', longueurPolyligne([...a.points, a.points[0]]) / x.echelle, 'ml'))
      }
      if (x.cle === 'facades' && x.nature === 'surface') {
        const o = ouverturesDe(x)
        derivees.push(d('ouvertures', 'Ouvertures', o, 'm²'), d('nette', 'Nette', x.valeur - o, 'm²'))
      }
      if (x.cle === 'murs' && x.nature === 'longueur') derivees.push(d('face', 'Face', x.valeur * hauteur, 'm²'))
    }
    const categorie = a.repere?.categorie
    const horsTotal = x.nature === 'comptage' && !x.aValider && categorie && categoriesEnPlan.has(categorie) && vueDe(x) !== 'plan_etage'
      ? 'déjà compté sur un plan d’étage'
      : null
    const def = CLASSIFICATION[x.cle]
    return {
      id: a.id,
      planId: x.planId,
      page: x.page,
      nom: nomDe(a, rang, x.cle),
      nature: x.nature,
      valeur: x.valeur,
      unite: x.nature === 'comptage' ? 'pce' : x.nature === 'surface' ? 'm²' : 'ml',
      derivees,
      aValider: x.aValider,
      horsTotal,
      confiance: a.proposition?.confiance ?? null,
      couleur: categorie ? COULEURS_CATEGORIE[categorie] : a.proposition ? def.couleur : a.color ?? def.couleur,
      typeZone: a.proposition?.type ?? a.typeZone ?? null,
      ...(categorie ? { categorie } : {}),
      ...(a.sia416 ? { sia416: a.sia416 } : {}),
      ...(x.cle === 'pieces' && !x.aValider && horsEmprise(x) ? { horsEmprise: true } : {}),
      ...(x.brouillon ? { brouillon: true } : {}),
      ...((): { corps?: string } => { const corps = corpsDe(x); return corps ? { corps } : {} })(),
    }
  }

  const classifications: ClassificationQ[] = []
  let aValiderTotal = 0
  let sansEchelleTotal = 0
  for (const def of CLASSIFICATIONS) {
    const siennes = brutes.filter((x) => x.cle === def.cle)
    if (!siennes.length) continue
    const parEtage = new Map<string, Brute[]>()
    for (const x of siennes) {
      const k = `${x.planId}#${x.page}`
      parEtage.set(k, [...(parEtage.get(k) ?? []), x])
    }
    const lus = [...parEtage.entries()]
      .sort((p, q) => etagesConnus.get(p[0])!.ordre - etagesConnus.get(q[0])!.ordre)
      .map(([k, xs]) => {
        const e = etagesConnus.get(k)!
        return { k, e, instances: xs.map((x) => instanceDe(x, e.hauteur)) }
      })
    // Le nombre vient des repères dès que la classification en a un qui compte : chaque étage suit la même règle que le total.
    const parReperes = lus.some((x) => x.instances.some((i) => i.nature === 'comptage' && compteAuTotal(i)))
    const etages: EtageQ[] = lus.map(({ k, e, instances }) => ({
      cle: k, planId: e.planId, page: e.page, rang: e.ordre, nom: e.nom, multiplicateur: e.mult, hauteur: e.hauteur, hauteurReglee: e.reglee,
      instances,
      derivees: deriveesPonderees(def.cle, instances.filter(compteAuTotal).map((i) => ({ i, mult: e.mult })), { parReperes }),
      aValider: instances.filter((i) => i.aValider).length,
    }))
    const toutes = etages.flatMap((e) => e.instances.filter(compteAuTotal).map((i) => ({ i, mult: e.multiplicateur })))
    // Le bâtiment et ses annexes séparés, quand la classification en touche une.
    const annexesTouchees = [...new Set(toutes.flatMap(({ i }) => (i.corps ? [i.corps] : [])))].sort((p, q) => p.localeCompare(q, 'fr'))
    const parCorps = annexesTouchees.length
      ? [null, ...annexesTouchees]
        .map((corps) => ({ corps, xs: toutes.filter(({ i }) => (i.corps ?? null) === corps) }))
        .filter((x) => x.xs.length > 0)
        .map(({ corps, xs }) => ({ corps, derivees: deriveesPonderees(def.cle, xs, { parReperes }) }))
      : null
    const aValider = siennes.filter((x) => x.aValider).length
    const sansEchelle = siennes.filter((x) => !x.aValider && x.valeur == null).length
    aValiderTotal += aValider
    sansEchelleTotal += sansEchelle
    classifications.push({
      ...def,
      etages,
      derivees: deriveesPonderees(def.cle, toutes, { parReperes }),
      aValider,
      sansEchelle,
      nombre: siennes.filter((x) => !x.brouillon).length,
      ...(parCorps ? { parCorps } : {}),
    })
  }
  return { classifications, aValider: aValiderTotal, sansEchelle: sansEchelleTotal }
}

// ---------------------------------------------------------------- les annexes

/** Un texte comparable : sans accents ni majuscules. */
const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Les mots qui désignent une annexe dans un libellé : « dépôt », « garage double » donne « garage » et « double ». */
const motsDeLAnnexe = (nom: string) => sansAccents(nom).split(/[^a-z0-9]+/).filter((m) => m.length >= 4 && m !== 'emprise' && m !== 'annexe')

/** Le nom d'une annexe d'après le libellé de son emprise : un corps de la lecture d'ensemble s'il y est nommé, sinon le libellé sans « Emprise du ». */
export function nomDeLAnnexe(libelle: string, corpsLus: string[]): string {
  const t = sansAccents(libelle)
  const lu = corpsLus.find((c) => motsDeLAnnexe(c).some((m) => t.includes(m)))
  if (lu) return lu
  const nu = libelle.replace(/^\s*emprise\b\s*(?:de la|de l['’]|du|des|de)?\s*/i, '').trim()
  return nu ? `${nu.charAt(0).toUpperCase()}${nu.slice(1)}` : 'Annexe'
}

/** Le point qui situe une forme : le centre d'une surface, le milieu d'un tracé, le point d'un repère. */
function pointDe(x: Pick<Brute, 'a' | 'nature'>): PlanPoint {
  const pts = x.a.points
  if (x.nature === 'surface') return centreDeSurface(pts)
  return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length }
}

/**
 * Le rattachement de chaque forme au bâtiment ou à l'une de ses annexes (un
 * dépôt, un garage accolé), pour que le métré les sépare comme les pros.
 *
 * Sur un plan d'étage, une annexe a son emprise à elle, à côté de celle du
 * bâtiment, la plus grande de la feuille : ce qui tombe dedans est à elle.
 * Ailleurs (une élévation, une toiture), c'est le nom de la forme qui le dit
 * (« Façade nord-est du dépôt »). En plan, le nom seul ne suffit pas : une
 * cave appelée « Dépôt » est dans le bâtiment.
 */
function rattachementAuxAnnexes(
  jeu: PlanPourQuantites[], brutes: Brute[], vueDe: (x: Brute) => string | null,
): (x: Brute) => string | undefined {
  // Les corps lus sur l'ensemble du jeu : le premier est le bâtiment, les suivants ses annexes.
  const lecture = jeu.find((x) => x.feuilles.batiment)?.feuilles.batiment?.donnees
  const corpsLus = (lecture?.corps ?? []).slice(1).map((c) => c.nom.trim()).filter(Boolean)

  const parFeuille = new Map<string, { libelle: string; points: PlanPoint[]; aire: number }[]>()
  for (const x of brutes) {
    if (x.cle !== 'dalles' || x.aValider || x.brouillon || x.nature !== 'surface' || typeDe(x.a) !== 'emprise' || vueDe(x) !== 'plan_etage') continue
    const k = `${x.planId}#${x.page}`
    const libelle = (x.a.proposition?.libelle ?? x.a.text ?? '').trim()
    parFeuille.set(k, [...(parFeuille.get(k) ?? []), { libelle, points: x.a.points, aire: airePolygone(x.a.points) }])
  }
  const principales = new Map<string, PlanPoint[]>()
  const annexes = new Map<string, { nom: string; points: PlanPoint[] }[]>()
  for (const [k, liste] of parFeuille) {
    if (liste.length < 2) continue
    const [principale, ...autres] = [...liste].sort((p, q) => q.aire - p.aire)
    principales.set(k, principale.points)
    annexes.set(k, autres.map((e) => ({ nom: nomDeLAnnexe(e.libelle, corpsLus), points: e.points })))
  }
  const noms = [...new Set([...corpsLus, ...[...annexes.values()].flat().map((e) => e.nom)])]
  if (!noms.length) return () => undefined

  return (x) => {
    if (x.brouillon || !x.a.points.length) return undefined
    const k = `${x.planId}#${x.page}`
    if (vueDe(x) === 'plan_etage') {
      const siennes = annexes.get(k)
      if (!siennes) return undefined
      const p = pointDe(x)
      if (pointDansPolygone(p, principales.get(k)!)) return undefined
      return siennes.find((e) => pointDansPolygone(p, e.points))?.nom
    }
    const t = sansAccents(x.a.proposition?.libelle ?? x.a.text ?? '')
    return noms.find((n) => motsDeLAnnexe(n).some((m) => t.includes(m)))
  }
}

/**
 * Une forme entre-t-elle dans les totaux ? Ni proposition à valider, ni repère
 * déjà compté sur un plan d'étage, ni forme sans échelle. Le panneau, le
 * tableau et l'export s'en tiennent tous à cette seule règle.
 */
export function compteAuTotal(i: InstanceQ): boolean {
  return !i.aValider && !i.horsTotal && i.valeur != null
}

/** Le nombre de repères validés d'une catégorie dans tout le jeu, étages identiques compris. */
export function nombreDeLaCategorie(panneau: Pick<PanneauQuantites, 'classifications'>, categorie: CategorieComptee): number {
  const c = panneau.classifications.find((x) => x.cle === CLASSIFICATION_DE_CATEGORIE[categorie])
  let n = 0
  for (const e of c?.etages ?? []) for (const i of e.instances) if (i.categorie === categorie && compteAuTotal(i)) n += e.multiplicateur
  return n
}

export interface OptionsDerivees {
  /**
   * Le nombre des fenêtres et des portes en façade vient des repères posés
   * sur les plans d'étage dès que la classification en a : en plan, chaque
   * baie se voit une fois, alors qu'en élévation celles des angles se
   * cachent. Sans repère, il vient des formes dessinées. Par défaut : selon
   * les formes données.
   */
  parReperes?: boolean
}

/**
 * Les totaux d'une classification ou d'un étage, chaque forme multipliée par
 * les étages identiques de sa feuille. Le tableau des métrés s'en sert aussi
 * pour ses sous-totaux : un même calcul, des chiffres qui concordent partout.
 */
export function deriveesPonderees(cle: CleClassification, xs: { i: InstanceQ; mult: number }[], options: OptionsDerivees = {}): QuantiteDerivee[] {
  const sum = (f: (i: InstanceQ) => number | null | undefined) => xs.reduce((s, { i, mult }) => s + (f(i) ?? 0) * mult, 0)
  const der = (i: InstanceQ, k: string) => i.derivees.find((x) => x.cle === k)?.valeur
  const nombre = (f: (i: InstanceQ) => boolean = () => true) => xs.reduce((s, { i, mult }) => s + (f(i) ? mult : 0), 0)
  const surfaces = (i: InstanceQ) => (i.nature === 'surface' ? i.valeur : 0)
  const longueurs = (i: InstanceQ) => (i.nature === 'longueur' ? i.valeur : 0)
  const repere = (i: InstanceQ) => i.nature === 'comptage'
  const parReperes = options.parReperes ?? xs.some(({ i }) => repere(i))
  // Le nombre de baies : les repères, ou les formes dessinées, jamais les deux ensemble.
  const baies = () => d('nombre', 'Nombre', nombre((i) => repere(i) === parReperes), 'pce')
  // Là où il y a des surfaces, elles sont la quantité principale ; une feuille qui n'a que des repères donne son nombre.
  const enSurface = xs.some(({ i }) => i.nature === 'surface')
  const parCategorie = () => (CLASSIFICATION[cle].categories ?? [])
    .map((c) => d(`cat-${c}`, CATEGORIE[c].libelle, nombre((i) => i.categorie === c), 'pce'))
    .filter((x) => x.valeur > 0)
  switch (cle) {
    case 'pieces': {
      // Le carrelage, quand des pièces d'eau ou des cuisines sont tracées : leur faïence et leur sol.
      const carrelees = (i: InstanceQ) => der(i, 'faience') != null
      const faience = sum((i) => der(i, 'faience'))
      const sols = sum((i) => (carrelees(i) ? surfaces(i) : 0))
      return [
        d('surface', 'Sol', sum(surfaces), 'm²'), d('plinthes', 'Plinthes', sum((i) => der(i, 'plinthes')), 'ml'),
        d('parois', 'Parois', sum((i) => der(i, 'parois')), 'm²'), d('nombre', 'Pièces', nombre(), 'pce'),
        ...(xs.some(({ i }) => carrelees(i))
          ? [d('faience', 'Faïences et crédences', faience, 'm²'), d('carrelage', 'Sols carrelés', sols, 'm²')]
          : []),
      ]
    }
    case 'facades':
      return [d('brute', 'Brute', sum(surfaces), 'm²'), d('ouvertures', 'Ouvertures', sum((i) => der(i, 'ouvertures')), 'm²'), d('nette', 'Nette', sum((i) => der(i, 'nette')), 'm²')]
    case 'fenetres':
    case 'portes': {
      const r = [baies(), d('surface', 'Surface', sum(surfaces), 'm²')]
      return [...(enSurface ? r.reverse() : r), ...(cle === 'fenetres' ? [d('largeur', 'Largeurs (tablettes)', sum((i) => der(i, 'largeur')), 'ml')] : [])]
    }
    case 'toiture': {
      const bord = sum((i) => der(i, 'perimetre'))
      const r = [d('surface', 'Surface', sum(surfaces), 'm²'), ...(bord > 0 ? [d('perimetre', 'Bord', bord, 'ml')] : [])]
      const fenetres = parCategorie()
      return enSurface || !fenetres.length ? [...r, ...fenetres] : [...fenetres, ...r]
    }
    case 'dalles': {
      const emprise = sum((i) => (i.typeZone === 'emprise' ? surfaces(i) : 0))
      const dalle = sum((i) => (i.typeZone !== 'emprise' ? surfaces(i) : 0))
      const perimetre = sum((i) => der(i, 'perimetre'))
      const r = [d('emprise', 'Emprise', emprise, 'm²'), d('dalle', 'Dalles', dalle, 'm²')]
      return [...(emprise === 0 && dalle > 0 ? r.reverse() : r), ...(perimetre > 0 ? [d('perimetre', 'Périmètre', perimetre, 'ml')] : [])]
    }
    case 'gardeCorps':
      return [d('longueur', 'Longueur', sum(longueurs), 'ml'), d('nombre', 'Tronçons', nombre(), 'pce')]
    case 'descentes':
      return [d('longueur', 'Longueur', sum(longueurs), 'ml'), d('nombre', 'Descentes', nombre(), 'pce')]
    case 'murs':
      return [d('longueur', 'Longueur', sum(longueurs), 'ml'), d('face', 'Face', sum((i) => der(i, 'face')), 'm²'), ...(sum(surfaces) > 0 ? [d('surface', 'Surfaces', sum(surfaces), 'm²')] : [])]
    case 'balcons':
      return [d('nombre', 'Nombre', nombre(), 'pce')]
    case 'portesInterieures':
    case 'equipements':
      return [d('nombre', 'Nombre', nombre(), 'pce'), ...parCategorie()]
    case 'libres': {
      const s = sum(surfaces), l = sum(longueurs)
      const r = [d('surface', 'Surfaces', s, 'm²'), d('longueur', 'Longueurs', l, 'ml')]
      return s === 0 && l > 0 ? r.reverse() : r
    }
  }
}

// ---------------------------------------------------------------- lecture

const NOMBRE = new Intl.NumberFormat('fr-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const ENTIER = new Intl.NumberFormat('fr-CH', { maximumFractionDigits: 0 })

/** « 1 234,56 m² », « 18 pce » : au centième pour ce qui se mesure, entier pour ce qui se compte. */
export function quantiteLisible(v: number, unite: UniteRecap): string {
  return `${unite === 'pce' ? ENTIER.format(v) : NOMBRE.format(v)} ${unite}`
}

// ---------------------------------------------------------------- filtrer et trier

const comparable = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export type TriQuantites = 'nom' | 'quantite'

/**
 * Le panneau filtré par nom et trié. La recherche garde les formes dont le
 * nom, l'étage ou la classification contient le texte ; une classification
 * ou un étage sans forme retenue disparaît. Les totaux, eux, restent ceux du
 * jeu entier : filtrer ne change pas ce qui est mesuré.
 */
export function filtrerEtTrier(classifications: ClassificationQ[], recherche: string, tri: TriQuantites): ClassificationQ[] {
  const q = comparable(recherche.trim())
  const ordre = (a: InstanceQ, b: InstanceQ) => (tri === 'nom'
    ? a.nom.localeCompare(b.nom, 'fr', { numeric: true })
    : (b.valeur ?? -1) - (a.valeur ?? -1))
  return classifications.flatMap((c) => {
    const titreRetenu = !q || comparable(c.titre).includes(q)
    const etages = c.etages.flatMap((e) => {
      const etageRetenu = titreRetenu || comparable(e.nom).includes(q)
      const instances = e.instances.filter((i) => etageRetenu || comparable(i.nom).includes(q)).sort(ordre)
      return instances.length ? [{ ...e, instances }] : []
    })
    return etages.length ? [{ ...c, etages }] : []
  })
}

// ---------------------------------------------------------------- SIA 416

/**
 * Ce que chaque feuille apporte aux surfaces SIA 416 : ses emprises, ses
 * dalles et ses pièces validées, mesurées. Une proposition n'y entre pas, une
 * forme sans échelle non plus.
 */
export function entreesSia416(panneau: PanneauQuantites): EntreeEtageSia416[] {
  const parEtage = new Map<string, EntreeEtageSia416 & { rang: number }>()
  const entree = (e: EtageQ) => {
    let x = parEtage.get(e.cle)
    if (!x) { x = { cle: e.cle, nom: e.nom, multiplicateur: e.multiplicateur, emprises: [], dalles: [], pieces: [], rang: e.rang }; parEtage.set(e.cle, x) }
    return x
  }
  for (const c of panneau.classifications) {
    if (c.cle !== 'pieces' && c.cle !== 'dalles') continue
    for (const e of c.etages) {
      for (const i of e.instances) {
        if (i.aValider || i.brouillon || i.valeur == null || i.nature !== 'surface') continue
        const x = entree(e)
        if (c.cle === 'pieces') x.pieces.push({ id: i.id, nom: i.nom, surface: i.valeur, affectation: i.sia416 ?? null, ...(i.horsEmprise ? { horsEmprise: true } : {}) })
        else if (i.typeZone === 'emprise') x.emprises.push(i.valeur)
        else x.dalles.push(i.valeur)
      }
    }
  }
  // Dans l'ordre des feuilles du jeu.
  return [...parEtage.values()].sort((a, b) => a.rang - b.rang)
    .map((e) => ({ cle: e.cle, nom: e.nom, multiplicateur: e.multiplicateur, emprises: e.emprises, dalles: e.dalles, pieces: e.pieces }))
}

// ---------------------------------------------------------------- recherche d'une forme

/** La forme d'un identifiant, et ce que le panneau en dit. */
export function trouverInstance(panneau: PanneauQuantites, id: string): { classification: ClassificationQ; etage: EtageQ; instance: InstanceQ } | null {
  for (const c of panneau.classifications) {
    for (const e of c.etages) {
      const i = e.instances.find((x) => x.id === id)
      if (i) return { classification: c, etage: e, instance: i }
    }
  }
  return null
}
