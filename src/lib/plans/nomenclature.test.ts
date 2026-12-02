import { describe, it, expect } from 'vitest'
import type { PlanAnnotation, TypeZoneIA } from '../api-types'
import type { CategorieComptee } from '../base-cfc/comptages'
import { nomenclatureDuMetre } from './nomenclature'
import { panneauDesQuantites, type PlanPourQuantites } from './quantites'

/** 10 px par mètre sur toutes les pages. */
const ECHELLE = { id: 'pages', type: 'pages' as const, points: [], pageScales: { 1: 10, 2: 10, 3: 10, 4: 10 } }
let n = 0
const rect = (page: number, l: number, h: number, typeZone: TypeZoneIA, text: string, x = 0, y = 0): PlanAnnotation => ({
  id: `z${n++}`, type: 'hatch', page, typeZone, text,
  points: [{ x: x * 10, y: y * 10 }, { x: (x + l) * 10, y: y * 10 }, { x: (x + l) * 10, y: (y + h) * 10 }, { x: x * 10, y: (y + h) * 10 }],
})
const repere = (page: number, categorie: CategorieComptee, x = 2, y = 2): PlanAnnotation => ({
  id: `r${n++}`, type: 'repere', page, points: [{ x: x * 10, y: y * 10 }], repere: { categorie, numero: 1 },
})

/**
 * Un rez de 12 × 9 et son garage accolé de 5 × 4 ; un étage type du 1er au
 * 3e ; une élévation sud, avec la façade du garage et deux fenêtres.
 */
const jeu: PlanPourQuantites[] = [{
  plan: {
    id: 'p', name: 'Jeu', mimeType: 'application/pdf', scalePxPerM: null,
    annotations: [
      ECHELLE,
      rect(1, 12, 9, 'emprise', 'Emprise du rez'), rect(1, 5, 4, 'emprise', 'Emprise du garage', 12, 0),
      rect(1, 4, 5, 'piece', 'Séjour', 0.5, 0.5), rect(1, 4.4, 3.4, 'piece', 'Garage', 12.3, 0.3),
      repere(1, 'fenetre'), repere(1, 'fenetre'), repere(1, 'porte_interieure'),
      rect(2, 12, 9, 'emprise', 'Emprise de l’étage'), rect(2, 4, 5, 'piece', 'Chambre', 0.5, 0.5), repere(2, 'fenetre'),
      rect(3, 12, 8, 'facade', 'Façade sud'), rect(3, 5, 3, 'facade', 'Façade sud du garage', 12, 5),
      rect(3, 1.2, 1.5, 'fenetre', 'Fenêtre séjour', 1, 1), rect(3, 1.2, 1.5, 'fenetre', 'Fenêtre chambre', 4, 1),
    ],
  },
  feuilles: {
    pages: {
      1: { type: 'plan_etage', niveau: 'Rez' },
      2: { type: 'plan_etage', niveau: '1er au 3e', etagesIdentiques: 3 },
      3: { type: 'elevation', titre: 'Façade sud' },
    },
  },
}]
const panneau = panneauDesQuantites(jeu, { hauteurDuDossier: 2.8 })
const sections = nomenclatureDuMetre(panneau, jeu)
const section = (cle: string) => sections.find((s) => s.cle === cle)!
const ligne = (s: string, element: string, quantite: string) => section(s).lignes.find((l) => l.element === element && l.quantite === quantite)!

describe('la nomenclature du métré', () => {
  it('range les élévations par façade et les plans d’étage par niveau', () => {
    expect(sections.map((s) => s.cle)).toEqual(['facades', 'niveaux'])
    expect(section('facades').colonnes.map((c) => c.nom)).toEqual(['Façade sud'])
    expect(section('niveaux').colonnes.map((c) => [c.nom, c.multiplicateur])).toEqual([['Rez', 1], ['1er au 3e', 3]])
  })

  it('met le bâtiment et son annexe sur des lignes à eux', () => {
    expect(ligne('facades', 'Façades · Bâtiment', 'Brute').total).toBe(96)
    expect(ligne('facades', 'Façades · Garage', 'Brute').total).toBe(15)
    expect(ligne('niveaux', 'Pièces · Garage', 'Sol').total).toBeCloseTo(4.4 * 3.4, 6)
    // Le nom de l'élément ne s'écrit qu'une fois, sur sa première ligne.
    const facades = section('facades').lignes.filter((l) => l.element === 'Façades · Bâtiment')
    expect(facades.map((l) => [l.quantite, l.premiere])).toEqual([['Brute', true], ['Ouvertures', false], ['Nette', false]])
  })

  it('lit la surface des fenêtres sur les façades et leur nombre sur les niveaux, étages types compris', () => {
    expect(ligne('facades', 'Fenêtres en façade', 'Surface').total).toBeCloseTo(3.6, 6)
    const nombre = ligne('niveaux', 'Fenêtres en façade', 'Nombre')
    expect(nombre.valeurs).toEqual([2, 3])
    expect(nombre.total).toBe(panneau.classifications.find((c) => c.cle === 'fenetres')!.derivees.find((d) => d.cle === 'nombre')!.valeur)
    expect(section('facades').lignes.some((l) => l.element === 'Fenêtres en façade' && l.quantite === 'Nombre')).toBe(false)
  })

  it('reprend les totaux du panneau', () => {
    const sol = panneau.classifications.find((c) => c.cle === 'pieces')!.derivees.find((d) => d.cle === 'surface')!.valeur
    const lignes = section('niveaux').lignes.filter((l) => l.element.startsWith('Pièces') && l.quantite === 'Sol')
    expect(lignes.reduce((t, l) => t + l.total, 0)).toBeCloseTo(sol, 6)
    expect(ligne('niveaux', 'Portes', 'Nombre').valeurs).toEqual([1, null])
  })
})
