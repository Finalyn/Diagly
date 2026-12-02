/**
 * La nomenclature du métré : le tableau croisé que tiennent les pros dans
 * l'onglet « Métrés » de leur devis. Chaque élément en ligne (façades,
 * fenêtres, garde-corps, pièces…), chacune de ses quantités sur sa ligne
 * (brute, ouvertures, nette ; surface, nombre, tablettes), et en colonnes
 * les feuilles où elles se mesurent : les façades pour ce qui se lit en
 * élévation, les niveaux pour ce qui se lit en plan, puis le total.
 *
 * Les chiffres sont ceux du panneau des quantités, tirés du même calcul
 * (deriveesPonderees), étages identiques compris : une colonne d'étage type
 * vaut pour tous ses étages. Une annexe (un dépôt, un garage) a ses propres
 * lignes, à la suite de celles du bâtiment.
 *
 * Module pur, sans canevas ni réseau, pour être vérifiable par les tests.
 */
import { feuilleDe } from './feuilles'
import {
  compteAuTotal, deriveesPonderees, type ClassificationQ, type EtageQ, type PanneauQuantites, type PlanPourQuantites,
} from './quantites'
import type { UniteRecap } from './recapitulatif'

export type CleSection = 'facades' | 'niveaux' | 'autres'

export interface ColonneNomenclature {
  /** `planId#page` */
  cle: string
  nom: string
  /** Les étages identiques que la colonne compte, 1 pour une feuille simple. */
  multiplicateur: number
}

export interface LigneNomenclature {
  cle: string
  /** L'élément : « Façades », « Façades · Dépôt ». Seule la première ligne d'un élément l'affiche. */
  element: string
  couleur: string
  /** La quantité : « Brute », « Nette », « Largeurs (tablettes) ». */
  quantite: string
  unite: UniteRecap
  /** Une valeur par colonne de la section ; null où l'élément n'a rien. */
  valeurs: (number | null)[]
  total: number
  /** Première ligne de son élément dans la section : elle porte son nom. */
  premiere: boolean
}

export interface SectionNomenclature {
  cle: CleSection
  titre: string
  colonnes: ColonneNomenclature[]
  lignes: LigneNomenclature[]
}

const TITRES: Record<CleSection, string> = {
  facades: 'Par façade',
  niveaux: 'Par niveau',
  autres: 'Autres feuilles',
}

/** La section d'une feuille : les élévations par façade, les plans d'étage par niveau, le reste à part. */
function sectionDe(type: string | null | undefined): CleSection {
  if (type === 'elevation') return 'facades'
  if (type === 'plan_etage') return 'niveaux'
  return 'autres'
}

/** Ce qu'un étage d'une classification donne pour un corps du bâtiment (null : le bâtiment). */
function deriveesDuCorps(c: ClassificationQ, e: EtageQ, corps: string | null, parReperes: boolean) {
  const xs = e.instances
    .filter((i) => compteAuTotal(i) && (i.corps ?? null) === corps)
    .map((i) => ({ i, mult: e.multiplicateur }))
  return xs.length ? deriveesPonderees(c.cle, xs, { parReperes }) : []
}

export function nomenclatureDuMetre(panneau: Pick<PanneauQuantites, 'classifications'>, jeu: PlanPourQuantites[]): SectionNomenclature[] {
  const feuilles = new Map(jeu.map((x) => [x.plan.id, x.feuilles]))
  const typeDe = (e: EtageQ) => {
    const f = feuilles.get(e.planId)
    return f ? feuilleDe(f, e.page).type : null
  }

  // Les colonnes de chaque section : les feuilles qui y portent une quantité, dans l'ordre du jeu.
  const colonnes = new Map<CleSection, Map<string, ColonneNomenclature & { rang: number }>>()
  // Chaque ligne, avant d'être posée dans ses sections : ses valeurs par feuille.
  interface Brouillon { cle: string; element: string; couleur: string; quantite: string; unite: UniteRecap; valeurs: Map<string, number> }
  const brouillons: Brouillon[] = []

  for (const c of panneau.classifications) {
    const parReperes = c.etages.some((e) => e.instances.some((i) => i.nature === 'comptage' && compteAuTotal(i)))
    const corps: (string | null)[] = c.parCorps ? c.parCorps.map((x) => x.corps) : [null]
    for (const k of corps) {
      const element = c.parCorps ? `${c.titre} · ${k ?? 'Bâtiment'}` : c.titre
      const parCle = new Map<string, Brouillon>()
      for (const e of c.etages) {
        for (const d of deriveesDuCorps(c, e, k, parReperes)) {
          if (!d.valeur) continue
          let b = parCle.get(d.cle)
          if (!b) {
            b = { cle: `${c.cle}#${k ?? ''}#${d.cle}`, element, couleur: c.couleur, quantite: d.libelle, unite: d.unite, valeurs: new Map() }
            parCle.set(d.cle, b)
          }
          b.valeurs.set(e.cle, (b.valeurs.get(e.cle) ?? 0) + d.valeur)
          const s = sectionDe(typeDe(e))
          const cols = colonnes.get(s) ?? new Map()
          if (!cols.has(e.cle)) cols.set(e.cle, { cle: e.cle, nom: e.nom, multiplicateur: e.multiplicateur, rang: e.rang })
          colonnes.set(s, cols)
        }
      }
      // Les quantités dans l'ordre du panneau : la principale d'abord.
      const ordre = (c.parCorps?.find((x) => x.corps === k)?.derivees ?? c.derivees).map((d) => d.cle)
      brouillons.push(...[...parCle.entries()].sort(([a], [b]) => ordre.indexOf(a) - ordre.indexOf(b)).map(([, b]) => b))
    }
  }

  const sections: SectionNomenclature[] = []
  for (const s of ['facades', 'niveaux', 'autres'] as const) {
    const cols = [...(colonnes.get(s)?.values() ?? [])].sort((a, b) => a.rang - b.rang)
    if (!cols.length) continue
    const lignes: LigneNomenclature[] = []
    let precedent: string | null = null
    for (const b of brouillons) {
      const valeurs = cols.map((col) => b.valeurs.get(col.cle) ?? null)
      if (valeurs.every((v) => v == null)) continue
      lignes.push({
        cle: b.cle, element: b.element, couleur: b.couleur, quantite: b.quantite, unite: b.unite,
        valeurs, total: valeurs.reduce<number>((t, v) => t + (v ?? 0), 0), premiere: b.element !== precedent,
      })
      precedent = b.element
    }
    sections.push({ cle: s, titre: TITRES[s], colonnes: cols.map((col) => ({ cle: col.cle, nom: col.nom, multiplicateur: col.multiplicateur })), lignes })
  }
  return sections
}
