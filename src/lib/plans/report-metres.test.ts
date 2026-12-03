import { describe, it, expect } from 'vitest'
import { comptagesDuJeu, resumeDuReport } from './report-metres'
import { panneauDesQuantites, type PlanPourQuantites } from './quantites'
import type { PlanAnnotation } from '../api-types'

const ECHELLE = { id: 'pages', type: 'pages' as const, points: [], pageScales: { 1: 10, 2: 10 } }
let n = 0
const repere = (page: number, categorie: 'porte_paliere' | 'cuisine', aValider = false): PlanAnnotation => ({
  id: `r${n++}`, type: 'repere', page, points: [{ x: 1, y: 1 }], repere: { categorie, numero: 1, ...(aValider ? { aValider } : {}) },
})
const zone = (page: number, cote: number, itemId: string): PlanAnnotation => ({
  id: `z${n++}`, type: 'hatch', page, itemId, typeZone: 'piece',
  points: [{ x: 0, y: 0 }, { x: cote * 10, y: 0 }, { x: cote * 10, y: cote * 10 }, { x: 0, y: cote * 10 }],
})

const jeu: PlanPourQuantites[] = [{
  plan: {
    id: 'p', name: 'Jeu', mimeType: 'application/pdf', scalePxPerM: null,
    annotations: [
      ECHELLE,
      repere(1, 'cuisine'),
      repere(2, 'porte_paliere'), repere(2, 'porte_paliere'), repere(2, 'cuisine'), repere(2, 'cuisine', true),
      zone(1, 5, 'sol'), zone(2, 4, 'sol'),
    ],
  },
  feuilles: { pages: { 1: { type: 'plan_etage', niveau: 'Rez' }, 2: { type: 'plan_etage', niveau: '1er au 3e', etagesIdentiques: 3 } } },
}]
const panneau = panneauDesQuantites(jeu)

describe('le report des éléments comptés', () => {
  it('multiplie les repères validés d’un étage type, et dit le calcul', () => {
    const c = comptagesDuJeu(panneau, 'le')
    expect(c.porte_paliere).toMatchObject({ nombre: 6, source: 'plans', valide: true, detail: '2 × 3 étages (1er au 3e) = 6' })
    expect(c.cuisine).toMatchObject({ nombre: 4, detail: '1 (Rez) + 1 × 3 étages (1er au 3e) = 4' })
    expect(c.fenetre).toBeUndefined()
  })
})

describe('le résumé avant le report', () => {
  it('dit ce qui change au dossier et ce qui part sur chaque ouvrage', () => {
    const r = resumeDuReport(panneau, jeu, {
      porte_paliere: { categorie: 'porte_paliere', nombre: 4, surface: null, source: 'saisie', detail: null, pages: [], confiance: null, valide: true, majLe: '' },
    }, [{ id: 'sol', cfcCode: '281', cfcLabel: 'Revêtements de sol', unit: 'CHF/m²', area: 10 }])
    expect(r.lignesComptages).toEqual(['Portes palières : 6 (au dossier : 4)', 'Cuisines : 4 (nouveau)'])
    expect(r.remplacements).toEqual(['Portes palières : 4 (saisi à la main) remplacé par 6'])
    expect(r.ouvrages).toHaveLength(1)
    // 25 m² au rez, 16 m² × 3 à l'étage type.
    expect(r.ouvrages[0].verdict).toEqual({ ok: true, quantite: 73 })
    expect(r.aEcrire).toBe(3)
  })
})

describe('le report de la faïence et des sols carrelés', () => {
  const piece = (nom: string, x: number, y: number, l: number, h: number): PlanAnnotation => ({
    id: `p${n++}`, type: 'hatch', page: 1, typeZone: 'piece', text: nom,
    points: [{ x: x * 10, y: y * 10 }, { x: (x + l) * 10, y: y * 10 }, { x: (x + l) * 10, y: (y + h) * 10 }, { x: x * 10, y: (y + h) * 10 }],
  })
  // Une salle de bains de 2 × 2,5 m (9 m de murs sur 2,10 m) et une cuisine de 3 × 2 m (crédence de 3 m sur 0,60 m), sur l'étage type du 1er au 3e.
  const jeuEau = [{
    plan: { id: 'e', name: 'Eau', mimeType: 'application/pdf', scalePxPerM: null, annotations: [ECHELLE, piece('Salle de bains', 1, 1, 2, 2.5), piece('Cuisine', 5, 1, 3, 2)] },
    feuilles: { pages: { 1: { type: 'plan_etage' as const, niveau: '1er au 3e', etagesIdentiques: 3 } } },
  }]
  const eau = panneauDesQuantites(jeuEau, { hauteurDuDossier: 2.9 })
  const faience = 3 * (9 * 2.1 + 3 * 0.6)
  const sols = 3 * (5 + 6)
  const ouvrage = (id: string, articleId: string | null, cfcCode: string, cfcLabel: string, extra: object = {}) =>
    ({ id, articleId, cfcCode, cfcLabel, unit: 'CHF/m²', area: 350, ...extra })

  it('écrit la faïence sur les revêtements de paroi en carreaux, et les sols sur le carrelage de sol, étages types compris', () => {
    const r = resumeDuReport(eau, jeuEau, {}, [
      ouvrage('paroi', 'A097', '282.4', 'Revêtements de paroi en carreaux'),
      ouvrage('sol', 'A116', '281.6', 'Carrelage de sol'),
      ouvrage('bois', 'A117', '281.6', 'Parquet'),
      ouvrage('peinture', 'A099', '285', 'Peinture des murs'),
    ])
    expect(r.ouvrages.map((l) => [l.ouvrage.id, l.verdict])).toEqual([
      ['sol', { ok: true, quantite: Math.round(sols * 100) / 100 }],
      ['paroi', { ok: true, quantite: Math.round(faience * 100) / 100 }],
    ])
    expect(r.ouvrages[1].mesure).toMatch(/Faïence/)
    expect(r.aEcrire).toBe(2)
  })

  it('reconnaît un relevé d’avant la base v3 à son code et à son nom', () => {
    const r = resumeDuReport(eau, jeuEau, {}, [ouvrage('ancien', null, '282', 'Murs intérieurs - Faïences'), ouvrage('bois', null, '281.6', 'Revêtements de sol en bois')])
    expect(r.ouvrages.map((l) => l.ouvrage.id)).toEqual(['ancien'])
  })

  it('choisit le relevé des logements quand les communs ont le leur, et ne devine pas entre deux jumeaux', () => {
    const logements = resumeDuReport(eau, jeuEau, {}, [
      ouvrage('communs', 'A116', '281.6', 'Carrelage de sol', { localisation: 'COMMUNS' }),
      ouvrage('logements', 'A116', '281.6', 'Carrelage de sol', { localisation: 'LOGEMENTS' }),
    ])
    expect(logements.ouvrages.map((l) => [l.ouvrage.id, l.verdict.ok])).toEqual([['logements', true]])
    const jumeaux = resumeDuReport(eau, jeuEau, {}, [ouvrage('a', 'A116', '281.6', 'Carrelage de sol'), ouvrage('b', 'A116', '281.6', 'Carrelage de sol')])
    expect(jumeaux.ouvrages.map((l) => l.verdict)).toEqual([{ ok: false, raison: 'plusieurs-releves' }, { ok: false, raison: 'plusieurs-releves' }])
    expect(jumeaux.aEcrire).toBe(0)
  })

  it('laisse ses zones à un ouvrage qui en a, et ne réécrit pas une quantité déjà à jour', () => {
    const avecZone = [{ ...jeuEau[0], plan: { ...jeuEau[0].plan, annotations: [...jeuEau[0].plan.annotations, zone(1, 3, 'sol')] } }]
    const r = resumeDuReport(panneauDesQuantites(avecZone, { hauteurDuDossier: 2.9 }), avecZone, {}, [ouvrage('sol', 'A116', '281.6', 'Carrelage de sol')])
    expect(r.ouvrages).toHaveLength(1)
    expect(r.ouvrages[0].mesure).toBeUndefined()
    const aJour = resumeDuReport(eau, jeuEau, {}, [ouvrage('sol', 'A116', '281.6', 'Carrelage de sol', { area: sols })])
    expect(aJour.ouvrages[0].verdict).toEqual({ ok: false, raison: 'deja-a-jour' })
  })

  it('ne propose rien quand aucune pièce ne se carrelle', () => {
    expect(resumeDuReport(panneau, jeu, {}, [ouvrage('paroi', 'A097', '282.4', 'Revêtements de paroi en carreaux')]).ouvrages).toEqual([])
  })
})
