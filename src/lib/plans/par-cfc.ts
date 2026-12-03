/**
 * Le métré rangé par code CFC, comme un devis.
 *
 * Les pros tiennent deux documents : la feuille de métré, où chaque mesure est
 * prise façade par façade, niveau par niveau ; et le devis, rangé par code CFC
 * (221 fenêtres, 224 couverture, 226 isolation de façade…), dont chaque ligne
 * reprend une quantité du métré. Ce module fait ce pont : il prend les
 * quantités du panneau et les range sous le code où un devis les attend, avec
 * leur source, pour qu'on sache d'où vient chaque chiffre.
 *
 * Une même quantité peut nourrir plusieurs postes : la façade nette s'isole
 * (226) et se peint (227). C'est voulu : chaque ligne est un poste du devis.
 * Seules les formes validées comptent, comme partout dans les Métrés.
 *
 * Module pur, pour être vérifiable par les tests.
 */
import type { CategorieComptee } from '../base-cfc/comptages'
import { compteAuTotal, nombreDeLaCategorie, type ClassificationQ, type CleClassification, type InstanceQ, type PanneauQuantites } from './quantites'
import type { UniteRecap } from './recapitulatif'
import type { Sia416 } from './sia416'

export interface LigneCfc {
  /** Code CFC du poste : « 226.2 ». */
  code: string
  libelle: string
  quantite: number
  unite: UniteRecap
  /** D'où vient la quantité, dans le métré : « Façades, surface nette ». */
  source: string
  /** Le détail, façade par façade ou niveau par niveau : « Est 139,10 + Nord 105,20 ». */
  detail: string | null
}

export interface GroupeCfc {
  /** Code à deux chiffres : « 22 ». */
  code: string
  titre: string
  lignes: LigneCfc[]
}

/** Les groupes CFC à deux chiffres que le métré nourrit, dans l'ordre du devis. */
export const GROUPES_CFC: Record<string, string> = {
  '11': 'Déblaiement, préparation du terrain',
  '21': 'Gros œuvre 1',
  '22': 'Gros œuvre 2',
  '25': 'Installations sanitaires',
  '27': 'Aménagements intérieurs 1',
  '28': 'Aménagements intérieurs 2',
}

const NOMBRE = new Intl.NumberFormat('fr-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const ENTIER = new Intl.NumberFormat('fr-CH', { maximumFractionDigits: 0 })
const fr = (v: number, unite: UniteRecap) => (unite === 'pce' ? ENTIER.format(v) : NOMBRE.format(v))

/** Les pièces communes d'un immeuble : cage d'escalier, paliers, halls d'entrée, couloirs de caves. */
const COMMUNS = /escalier|palier|hall d.?entr|entr[ée]e de l.?immeuble|couloir|d[ée]gagement des caves|sas/i

type Panneau = Pick<PanneauQuantites, 'classifications'>

function classe(p: Panneau, cle: CleClassification): ClassificationQ | null {
  return p.classifications.find((c) => c.cle === cle) ?? null
}

function total(p: Panneau, cle: CleClassification, derivee: string): number {
  return classe(p, cle)?.derivees.find((d) => d.cle === derivee)?.valeur ?? 0
}

/** Le détail d'une quantité, étage par étage (ou façade par façade) : « Est 139,10 + Nord 105,20 ». */
function detailParEtage(p: Panneau, cle: CleClassification, derivee: string, unite: UniteRecap): string | null {
  const c = classe(p, cle)
  if (!c) return null
  const parts = c.etages
    .map((e) => ({ nom: e.nom, mult: e.multiplicateur, v: e.derivees.find((d) => d.cle === derivee)?.valeur ?? 0 }))
    .filter((x) => x.v > 0)
    .map((x) => `${x.nom} ${fr(x.v, unite)}${x.mult > 1 ? ` (× ${x.mult} compris)` : ''}`)
  return parts.length > 1 ? parts.join(' + ') : null
}

/**
 * La part des annexes dans une ligne tirée d'une classification : la source
 * dit laquelle (« Façades, surface brute ») et quelle quantité (la première
 * nommée, sinon la première de même unité), et la ligne doit en être le total.
 * Rien quand la classification ne touche pas d'annexe.
 */
function partDesAnnexes(p: Panneau, source: string, unite: UniteRecap, quantite: number): string | null {
  const c = p.classifications.find((x) => source.startsWith(x.titre))
  if (!c?.parCorps) return null
  const s = source.toLowerCase()
  const nommees = c.derivees
    .map((d) => ({ d, ou: s.indexOf(d.libelle.toLowerCase()) }))
    .filter((x) => x.d.unite === unite && x.ou >= 0)
    .sort((a, b) => a.ou - b.ou)
  const d = nommees[0]?.d ?? c.derivees.find((x) => x.unite === unite)
  if (!d || Math.abs(d.valeur - quantite) > 0.005) return null
  const k = d.cle
  const parts = c.parCorps
    .filter((x) => x.corps)
    .map((x) => ({ corps: x.corps!, v: x.derivees.find((d) => d.cle === k)?.valeur ?? 0 }))
    .filter((x) => x.v > 0)
  return parts.length ? `dont ${parts.map((x) => `${x.corps} ${fr(x.v, unite)} ${unite}`).join(', ')}` : null
}

/** Somme d'une quantité sur les instances qui répondent à un critère, étages identiques compris. */
function sommeInstances(p: Panneau, cle: CleClassification, garder: (i: InstanceQ) => boolean, valeur: (i: InstanceQ) => number): number {
  const c = classe(p, cle)
  if (!c) return 0
  let s = 0
  for (const e of c.etages) for (const i of e.instances) if (compteAuTotal(i) && garder(i)) s += valeur(i) * e.multiplicateur
  return s
}

const derivee = (i: InstanceQ, cle: string) => i.derivees.find((d) => d.cle === cle)?.valeur ?? 0
const categorie = (p: Panneau, cat: CategorieComptee) => nombreDeLaCategorie(p, cat)

/**
 * Le métré par code CFC. Une ligne n'apparaît que si sa quantité existe :
 * un poste à zéro n'apprend rien et ferait croire qu'on l'a mesuré.
 */
export function metreParCfc(p: Panneau, sia: Pick<Sia416, 'total'> | null): GroupeCfc[] {
  const lignes: LigneCfc[] = []
  const ajouter = (l: Omit<LigneCfc, 'detail'> & { detail?: string | null }) => {
    if (l.quantite <= 0) return
    // La part des annexes, dite à la suite du détail : « dont Dépôt 35,46 m² ».
    const dont = partDesAnnexes(p, l.source, l.unite, l.quantite)
    const detail = [l.detail ?? null, dont].filter(Boolean).join(' · ') || null
    lignes.push({ ...l, quantite: Math.round(l.quantite * 100) / 100, detail })
  }

  const facadeBrute = total(p, 'facades', 'brute')
  const facadeNette = total(p, 'facades', 'nette')
  const fenetres = total(p, 'fenetres', 'surface')
  const gardeCorps = total(p, 'gardeCorps', 'longueur')

  ajouter({ code: '211.1', libelle: 'Échafaudage de façade', quantite: facadeBrute, unite: 'm²', source: 'Façades, surface brute', detail: detailParEtage(p, 'facades', 'brute', 'm²') })
  ajouter({ code: '221', libelle: 'Fenêtres et portes-fenêtres', quantite: total(p, 'fenetres', 'nombre'), unite: 'pce', source: 'Fenêtres en façade, nombre', detail: detailParEtage(p, 'fenetres', 'nombre', 'pce') })
  ajouter({ code: '221', libelle: 'Fenêtres et portes-fenêtres, surface', quantite: fenetres, unite: 'm²', source: 'Fenêtres en façade, surface', detail: detailParEtage(p, 'fenetres', 'surface', 'm²') })
  ajouter({ code: '221.5', libelle: 'Portes extérieures', quantite: total(p, 'portes', 'nombre'), unite: 'pce', source: 'Portes en façade, nombre', detail: detailParEtage(p, 'portes', 'nombre', 'pce') })
  ajouter({ code: '222', libelle: 'Couvertine, bord de toiture', quantite: total(p, 'toiture', 'perimetre'), unite: 'ml', source: 'Toiture, bord' })
  ajouter({ code: '222', libelle: 'Tablettes de fenêtres', quantite: total(p, 'fenetres', 'largeur'), unite: 'ml', source: 'Fenêtres en façade, largeurs (sans les portes-fenêtres)', detail: detailParEtage(p, 'fenetres', 'largeur', 'ml') })
  ajouter({ code: '222', libelle: 'Descentes d’eau pluviale', quantite: total(p, 'descentes', 'longueur'), unite: 'ml', source: 'Descentes EP, longueur' })
  ajouter({ code: '224', libelle: 'Couverture, étanchéité de toiture', quantite: total(p, 'toiture', 'surface'), unite: 'm²', source: 'Toiture, surface' })
  ajouter({ code: '226', libelle: 'Isolation et crépi de façade', quantite: facadeNette, unite: 'm²', source: 'Façades, surface nette (ouvertures déduites)', detail: detailParEtage(p, 'facades', 'nette', 'm²') })
  ajouter({ code: '227', libelle: 'Peinture de façade', quantite: facadeNette, unite: 'm²', source: 'Façades, surface nette' })
  ajouter({ code: '227', libelle: 'Peinture des garde-corps', quantite: gardeCorps, unite: 'ml', source: 'Garde-corps, longueur' })
  ajouter({ code: '228', libelle: 'Volets et stores', quantite: fenetres, unite: 'm²', source: 'Fenêtres en façade, surface' })
  ajouter({ code: '272', libelle: 'Garde-corps', quantite: gardeCorps, unite: 'ml', source: 'Garde-corps, longueur', detail: detailParEtage(p, 'gardeCorps', 'longueur', 'ml') })
  ajouter({ code: '273', libelle: 'Portes palières', quantite: categorie(p, 'porte_paliere'), unite: 'pce', source: 'Portes, repérées sur les plans' })
  ajouter({ code: '273', libelle: 'Portes intérieures', quantite: categorie(p, 'porte_interieure'), unite: 'pce', source: 'Portes, repérées sur les plans' })
  ajouter({ code: '258', libelle: 'Agencements de cuisine', quantite: categorie(p, 'cuisine'), unite: 'pce', source: 'Cuisines et sanitaires, repérés sur les plans' })
  ajouter({ code: '25', libelle: 'Appareils sanitaires', quantite: categorie(p, 'appareil_sanitaire'), unite: 'pce', source: 'Cuisines et sanitaires, repérés sur les plans' })
  ajouter({ code: '281', libelle: 'Revêtements de sols', quantite: total(p, 'pieces', 'surface'), unite: 'm²', source: 'Pièces, sols', detail: detailParEtage(p, 'pieces', 'surface', 'm²') })
  ajouter({ code: '281', libelle: 'Plinthes', quantite: total(p, 'pieces', 'plinthes'), unite: 'ml', source: 'Pièces, plinthes' })
  // Le carrelage des pièces d'eau et des cuisines, mesuré sur leurs murs et leur sol (revetements.ts).
  ajouter({ code: '281.6', libelle: 'Carrelages de sols', quantite: total(p, 'pieces', 'carrelage'), unite: 'm²', source: 'Pièces, sols carrelés (salles de bains, douches, WC, cuisines)', detail: detailParEtage(p, 'pieces', 'carrelage', 'm²') })
  ajouter({ code: '282.4', libelle: 'Faïences et crédences', quantite: total(p, 'pieces', 'faience'), unite: 'm²', source: 'Pièces, faïences et crédences (bains et douches 2,10 m, WC 1,20 m, crédences 0,60 m, baies déduites)', detail: detailParEtage(p, 'pieces', 'faience', 'm²') })
  const communs = sommeInstances(p, 'pieces', (i) => COMMUNS.test(i.nom), (i) => derivee(i, 'parois'))
  ajouter({ code: '285', libelle: 'Peinture des murs', quantite: total(p, 'pieces', 'parois'), unite: 'm²', source: 'Pièces, parois (périmètre × hauteur d’étage)', detail: detailParEtage(p, 'pieces', 'parois', 'm²') })
  ajouter({ code: '285', libelle: 'dont murs des communs', quantite: communs, unite: 'm²', source: 'Parois de la cage d’escalier, des paliers et des halls' })
  ajouter({ code: '287', libelle: 'Nettoyage de fin de chantier', quantite: sia?.total.sp ?? total(p, 'pieces', 'surface'), unite: 'm²', source: sia?.total.sp != null ? 'SP selon SIA 416' : 'Pièces, sols' })

  const groupes = new Map<string, LigneCfc[]>()
  for (const l of lignes) {
    const g = l.code.slice(0, 2)
    groupes.set(g, [...(groupes.get(g) ?? []), l])
  }
  return [...groupes.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, ls]) => ({ code, titre: GROUPES_CFC[code] ?? `CFC ${code}`, lignes: ls }))
}
