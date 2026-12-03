import { describe, it, expect } from 'vitest'
import { CREDENCE_MAX, faienceDeLaPiece, mursDroits, pieceCarrelee, type BaieDuMur } from './revetements'

type Pt = [number, number]
const rect = (x: number, y: number, l: number, h: number): Pt[] => [[x, y], [x + l, y], [x + l, y + h], [x, y + h]]
const porte = (centre: Pt): BaieDuMur => ({ centre, largeur: 0.8, bas: 0, haut: 2.1 })
const fenetre = (centre: Pt): BaieDuMur => ({ centre, largeur: 1.2, bas: 0.9, haut: 2.1 })

describe('le carrelage des pièces d’eau et des cuisines', () => {
  it('reconnaît les pièces qui se carrellent à leur nom', () => {
    expect(['Salle de bains (côté ouest)', 'Salle d’eau', 'SDB', 'Douche', 'WC', 'W.C. visiteurs', 'Toilettes', 'Cuisine, salle à manger', 'Kitchenette'].map(pieceCarrelee))
      .toEqual(['bains', 'bains', 'bains', 'bains', 'wc', 'wc', 'wc', 'cuisine', 'cuisine'])
    expect(['Séjour', 'Chambre', 'Buanderie', 'Réduit', 'Salle à manger', null].map(pieceCarrelee)).toEqual([null, null, null, null, null, null])
  })

  it('carrelle une salle de bains sur tout le tour jusqu’à 2,10 m, la porte retirée', () => {
    // 2 × 2,5 m : 9 m de murs ; une porte de 80 cm dans le mur du bas.
    const f = faienceDeLaPiece([rect(0, 0, 2, 2.5)], 'Salle de bains', [porte([1, 2.55]), porte([10, 10])], 2.6)!
    expect(f.libelle).toBe('Faïence')
    expect(f.longueur).toBeCloseTo(9)
    expect(f.baies).toBeCloseTo(0.8 * 2.1)
    expect(f.surface).toBeCloseTo(9 * 2.1 - 0.8 * 2.1)
  })

  it('retire d’une fenêtre la part qui tombe dans la faïence, et suit les murs d’une gaine', () => {
    // La fenêtre de 0,90 à 2,10 m : 1,20 m de haut, tout dans la faïence.
    const f = faienceDeLaPiece([rect(0, 0, 2, 2.5), rect(1.6, 0, 0.4, 0.4)], 'Douche', [fenetre([0, 1.2])], 2.6)!
    expect(f.longueur).toBeCloseTo(9 + 1.6)
    expect(f.surface).toBeCloseTo(10.6 * 2.1 - 1.2 * 1.2)
  })

  it('arrête la faïence d’un WC à 1,20 m, et sous un plafond bas', () => {
    const wc = faienceDeLaPiece([rect(0, 0, 1, 1.5)], 'WC', [porte([0.5, 1.55])], 2.6)!
    expect(wc.haut).toBe(1.2)
    expect(wc.surface).toBeCloseTo(5 * 1.2 - 0.8 * 1.2)
    expect(faienceDeLaPiece([rect(0, 0, 2, 2)], 'Salle de bains', [], 1.9)!.haut).toBe(1.9)
  })

  it('pose la crédence d’une cuisine sur son plus long mur sans baie, 3,60 m au plus', () => {
    // 3 × 5 m : le mur de 5 m du haut porte une fenêtre, celui du bas est plein.
    const f = faienceDeLaPiece([rect(0, 0, 5, 3)], 'Cuisine', [fenetre([2.5, -0.1])], 2.6)!
    expect(f.libelle).toBe('Crédence')
    expect([f.bas, f.haut]).toEqual([0.9, 1.5])
    expect(f.murs).toHaveLength(1)
    const [[a, b]] = f.murs
    expect(a[1]).toBeCloseTo(3)
    expect(b[1]).toBeCloseTo(3)
    expect(f.longueur).toBeCloseTo(CREDENCE_MAX)
    expect(f.surface).toBeCloseTo(CREDENCE_MAX * 0.6)
    // Une petite cuisine : la crédence court sur tout le mur.
    expect(faienceDeLaPiece([rect(0, 0, 2.4, 2)], 'Cuisine', [], 2.6)!.surface).toBeCloseTo(2.4 * 0.6)
  })

  it('compte un mur coupé en plusieurs bords comme un seul mur droit', () => {
    const coupe: Pt[] = [[0, 0], [1, 0], [2.5, 0], [4, 0], [4, 3], [0, 3]]
    expect(mursDroits(coupe).map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]))).toEqual([4, 3, 4, 3])
  })

  it('ne carrelle ni une chambre ni une forme sans contour', () => {
    expect(faienceDeLaPiece([rect(0, 0, 4, 4)], 'Chambre', [], 2.6)).toBeNull()
    expect(faienceDeLaPiece([[[0, 0], [1, 0]]], 'Salle de bains', [], 2.6)).toBeNull()
  })
})
