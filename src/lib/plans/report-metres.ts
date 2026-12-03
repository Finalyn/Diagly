/**
 * Ce que l'outil Métrés reporte au dossier, et la phrase qui le dit avant.
 *
 * Deux mécanismes existent déjà, et le report les reprend tels quels :
 *
 * - les éléments comptés (portes, fenêtres, cuisines…) vont dans les
 *   comptages du dossier, qui donnent ensuite la quantité des ouvrages comptés
 *   (base-cfc/comptages.ts) ;
 * - les zones rattachées à un ouvrage donnent la quantité de cet ouvrage,
 *   comme depuis l'onglet Plans (plan-quantites.ts, reportPossible).
 *
 * Il y ajoute ce que le métré mesure sur les pièces elles-mêmes : la faïence
 * des pièces d'eau et la crédence des cuisines vont sur les revêtements de
 * paroi en carreaux du relevé, le sol de ces pièces sur son carrelage de sol.
 * La base les estime par une règle (25 m² par pièce d'eau, 20 % de la SP) ;
 * la mesure des plans la remplace, comme une quantité relevée sur place.
 *
 * Les Métrés y ajoutent les étages types : une porte palière pointée sur
 * l'étage type du 1er au 3e compte trois fois, une zone aussi. Et rien ne
 * s'écrit sans qu'on ait lu, avant, ce qui va changer.
 *
 * Module pur, sans réseau, pour être vérifiable par les tests.
 */
import type { ApiPlan, FeuillesPlan } from '../api-types'
import { CATEGORIE, CLES_CATEGORIES, ceQuiChange, type Comptage, type Comptages } from '../base-cfc/comptages'
import { apportsDesPlans, arrondiQuantite, natureDeLUnite, reportPossible, type ApportPlan, type Reportable } from '../plan-quantites'
import { feuilleDe, multiplicateur } from './feuilles'
import { CLASSIFICATION_DE_CATEGORIE, type PanneauQuantites } from './quantites'

/**
 * Les comptages que donnent les repères validés du jeu, étages types
 * multipliés. Une catégorie sans repère validé n'y figure pas : son comptage
 * au dossier, s'il existe, reste tel quel.
 */
export function comptagesDuJeu(panneau: PanneauQuantites, le = new Date().toISOString()): Comptages {
  const r: Comptages = {}
  for (const categorie of CLES_CATEGORIES) {
    const sienne = panneau.classifications.find((c) => c.cle === CLASSIFICATION_DE_CATEGORIE[categorie])
    const parts: { nom: string; n: number; mult: number }[] = []
    for (const e of sienne?.etages ?? []) {
      const n = e.instances.filter((i) => i.categorie === categorie && !i.aValider && !i.horsTotal).length
      if (n) parts.push({ nom: e.nom, n, mult: e.multiplicateur })
    }
    if (!parts.length) continue
    const nombre = parts.reduce((s, p) => s + p.n * p.mult, 0)
    const detail = parts.length === 1 && parts[0].mult === 1
      ? null
      : `${parts.map((p) => (p.mult > 1 ? `${p.n} × ${p.mult} étages (${p.nom})` : `${p.n} (${p.nom})`)).join(' + ')} = ${nombre}`
    const comptage: Comptage = {
      categorie, nombre, surface: null, source: 'plans', detail,
      pages: parts.map((p) => p.nom), confiance: null, valide: true, majLe: le,
    }
    r[categorie] = comptage
  }
  return r
}

/** Les quantités des zones rattachées à un ouvrage, étages types multipliés. */
export function apportsDuJeu(jeu: { plan: Pick<ApiPlan, 'id' | 'name' | 'scalePxPerM' | 'annotations'>; feuilles: FeuillesPlan }[]): Map<string, ApportPlan> {
  const feuilles = new Map(jeu.map((x) => [x.plan.id, x.feuilles]))
  return apportsDesPlans(
    jeu.map((x) => x.plan),
    (planId, page) => multiplicateur(feuilleDe(feuilles.get(planId) ?? { pages: {} }, page)),
  )
}

/** Un ouvrage du relevé, tel que le report le lit. */
export interface OuvrageReporte {
  id: string
  cfcCode: string | null
  cfcLabel: string
  unit: string | null
  area: number | null
  /** L'article de la base v3 (« A097 »), quand le relevé en vient. */
  articleId?: string | null
  /** Communs ou logements, pour un ouvrage intérieur. */
  localisation?: string | null
}

/** Un ouvrage du relevé que la faïence ou le carrelage pourrait prendre, mais qui a des jumeaux. */
type Verdict = Reportable | { ok: false; raison: 'plusieurs-releves' }

export interface LigneOuvrage {
  ouvrage: OuvrageReporte
  /** Ce qui part : les zones rattachées, ou la mesure des pièces (sans zone). */
  apport: ApportPlan
  /** D'où vient la mesure quand elle ne vient pas de zones : « Faïence des pièces d'eau, crédence des cuisines ». */
  mesure?: string
  verdict: Verdict
}

/**
 * Ce que le métré mesure sur les pièces, et les ouvrages du relevé qui le
 * prennent : par leur article de la base, ou en repli par leur code CFC et
 * leur nom (un article ajouté plus tard, « Faïence murale », s'y retrouve).
 */
export const MESURES_DES_PIECES = [
  {
    derivee: 'faience', libelle: 'Faïence des pièces d’eau, crédence des cuisines',
    articles: ['A097'], code: /^282/, motif: /faiences?|carreaux|credences?/,
  },
  {
    derivee: 'carrelage', libelle: 'Sols des pièces d’eau et des cuisines',
    articles: ['A116'], code: /^281/, motif: /carrelages?/,
  },
] as const

const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/**
 * Les lignes de la faïence et du carrelage : sur le seul relevé de leur
 * article, ou sur celui des logements quand les communs en ont un aussi.
 * Plusieurs relevés qu'on ne sait pas départager ne reçoivent rien : la
 * fenêtre le dit, la mesure se reporte à la main. Un ouvrage qui a déjà des
 * zones rattachées garde ses zones.
 */
function lignesDesMesures(panneau: PanneauQuantites, ouvrages: OuvrageReporte[], dejaPris: Set<string>): LigneOuvrage[] {
  const pieces = panneau.classifications.find((c) => c.cle === 'pieces')
  return MESURES_DES_PIECES.flatMap((m): LigneOuvrage[] => {
    const total = pieces?.derivees.find((d) => d.cle === m.derivee)?.valeur ?? 0
    if (total <= 0) return []
    const candidats = ouvrages.filter((o) => !dejaPris.has(o.id) && (o.articleId
      ? (m.articles as readonly string[]).includes(o.articleId) || (m.code.test(o.cfcCode ?? '') && m.motif.test(sansAccents(o.cfcLabel)))
      : m.code.test(o.cfcCode ?? '') && m.motif.test(sansAccents(o.cfcLabel))))
    if (!candidats.length) return []
    const desLogements = candidats.filter((o) => o.localisation === 'LOGEMENTS')
    const cibles = candidats.length === 1 ? candidats : desLogements.length === 1 ? desLogements : []
    const apport = (o: OuvrageReporte): ApportPlan => ({ itemId: o.id, nature: 'surface', total, zones: [], nonEtalonnees: 0 })
    if (!cibles.length) {
      return candidats.map((o) => ({ ouvrage: o, apport: apport(o), mesure: m.libelle, verdict: { ok: false, raison: 'plusieurs-releves' } }))
    }
    return cibles.map((o) => {
      const quantite = arrondiQuantite(total)
      const verdict: Verdict = natureDeLUnite(o.unit) !== 'surface'
        ? { ok: false, raison: 'unite-incompatible' }
        : o.area != null && arrondiQuantite(o.area) === quantite ? { ok: false, raison: 'deja-a-jour' } : { ok: true, quantite }
      return { ouvrage: o, apport: apport(o), mesure: m.libelle, verdict }
    })
  })
}

export interface ResumeReport {
  comptages: Comptages
  /** Ce que le report des comptages remplace, en phrases (ceQuiChange). */
  remplacements: string[]
  /** Une ligne par catégorie reportée : « Portes palières : 6 (au dossier : 4) ». */
  lignesComptages: string[]
  ouvrages: LigneOuvrage[]
  /** Ce qui s'écrira vraiment : comptages, et ouvrages dont le report est possible. */
  aEcrire: number
}

const fr2 = (v: number) => String(arrondiQuantite(v)).replace('.', ',')

/** Ce que le report écrirait, sans rien écrire. */
export function resumeDuReport(
  panneau: PanneauQuantites,
  jeu: { plan: Pick<ApiPlan, 'id' | 'name' | 'scalePxPerM' | 'annotations'>; feuilles: FeuillesPlan }[],
  existants: Comptages,
  ouvrages: OuvrageReporte[],
): ResumeReport {
  const comptages = comptagesDuJeu(panneau)
  const lignesComptages = CLES_CATEGORIES.flatMap((c) => {
    const x = comptages[c]
    if (!x) return []
    const avant = existants[c]
    return [`${CATEGORIE[c].libelle} : ${x.nombre}${avant ? ` (au dossier : ${avant.nombre})` : ' (nouveau)'}`]
  })
  const apports = apportsDuJeu(jeu)
  const desZones: LigneOuvrage[] = [...apports.values()].flatMap((apport) => {
    const ouvrage = ouvrages.find((o) => o.id === apport.itemId)
    return ouvrage ? [{ ouvrage, apport, verdict: reportPossible(apport, ouvrage) }] : []
  })
  const lignes = [...desZones, ...lignesDesMesures(panneau, ouvrages, new Set(desZones.map((l) => l.ouvrage.id)))]
    .sort((a, b) => (a.ouvrage.cfcCode ?? '').localeCompare(b.ouvrage.cfcCode ?? '', undefined, { numeric: true }))
  const changes = CLES_CATEGORIES.filter((c) => {
    const x = comptages[c], a = existants[c]
    return x && (!a || a.nombre !== x.nombre)
  }).length
  return {
    comptages,
    remplacements: ceQuiChange(existants, comptages),
    lignesComptages,
    ouvrages: lignes,
    aEcrire: changes + lignes.filter((l) => l.verdict.ok).length,
  }
}

/** « 23,52 m² » ou « 18 ml » : la quantité d'un apport, telle qu'elle partira. */
export function quantiteDeLApport(a: ApportPlan): string {
  return `${fr2(a.total)} ${a.nature === 'surface' ? 'm²' : 'ml'}`
}
