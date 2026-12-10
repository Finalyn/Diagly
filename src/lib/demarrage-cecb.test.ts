import { describe, expect, it } from 'vitest'
import { chaineDeVariantes, lignesDeLaVariante, relevesACreer, type ImportPret, type ReleveRetenu } from './demarrage'
import type { ApiArticle, ApiArticleEtat, ApiBaseCfc, ApiProject } from './api-types'

type EtatArticle = ApiArticleEtat['etat']
type Unite = ApiArticleEtat['unite']

const etat = (e: EtatArticle, travaux: string | null, prix: number | null, unite: Unite = 'm2'): ApiArticleEtat =>
  ({ etat: e, travaux, prix, partPrixMauvais: null, unite })

const article = (id: string, nom: string, unite: Unite, etats: ApiArticleEtat[], etape = 1): ApiArticle => ({
  id, cfcCode: id === 'FEN' ? '221.0' : id === 'FAC' ? '226.1' : '242.0', nom, domaineRapport: 'Enveloppe',
  groupeAlternatives: null, echafaudage: false, uniteEntretien: unite, uniteRemplacement: unite,
  baseQuantite: 'forfait' as ApiArticle['baseQuantite'], indicationQuantite: null, coefficient: 1,
  noteDiagnostiqueur: null, articleLieId: null, actif: true, ligneOrigine: null,
  etats, etapes: [{ articleId: id, etapeNumero: etape, ordreDansEtape: 1 }],
})

const BASE = {
  articles: [
    article('FEN', 'Fenêtres bois', 'm2', [etat('bon', 'Contrôle', 5), etat('mauvais', 'Remplacer les fenêtres', 1000), etat('amelioration', 'Néant', null)]),
    article('FAC', 'Façade crépie non isolée', 'm2', [etat('bon', 'Nettoyage', 10), etat('mauvais', 'Refaire le crépi', 100), etat('amelioration', 'Isolation périphérique', 300)]),
    article('CHA', 'Chaudière gaz', 'pce', [etat('bon', 'Entretien', 300, 'pce'), etat('mauvais', 'Remplacer la chaudière', 20000, 'pce'), etat('amelioration', 'Néant', null, 'pce')], 5),
  ],
  etapes: [{ numero: 1, nom: 'Façade', zone: 'exterieur' }, { numero: 5, nom: 'Locaux techniques', zone: 'technique' }],
  postes: [],
} as unknown as ApiBaseCfc

const PROJET = { id: 'p' } as ApiProject

const m = (o: Partial<ReleveRetenu> & Pick<ReleveRetenu, 'mesureId' | 'articleId' | 'mode'>): ReleveRetenu => ({
  etapeNumero: o.articleId === 'CHA' ? 5 : 1, etat: null, remarque: null, annee: null, source: o.mesureId ?? '', unite: 'm2', quantite: null, ...o,
})

const importDe = (releves: ReleveRetenu[]): ImportPret => ({
  source: 'cecb', fichier: 'cecb-plus.pdf', batiment: {}, energie: null, mesures: [], confiance: 'high', releves,
})

describe('les variantes cumulatives d’un rapport de conseil', () => {
  const variantes = [{ code: 'A', reprend: null }, { code: 'B', reprend: 'A' }, { code: 'C', reprend: 'B' }]
  it('se lisent de la première à celle retenue', () => {
    expect(chaineDeVariantes(variantes, 'C')).toEqual(['A', 'B', 'C'])
    expect(chaineDeVariantes(variantes, 'A')).toEqual(['A'])
  })
  it('ne bouclent pas sur une reprise circulaire', () => {
    expect(chaineDeVariantes([{ code: 'A', reprend: 'B' }, { code: 'B', reprend: 'A' }], 'A')).toEqual(['B', 'A'])
  })
})

describe('les mesures de la variante retenue, en relevés', () => {
  it('chiffrent un élément dégradé en état mauvais, avec la quantité du rapport', () => {
    const [r] = relevesACreer(importDe([m({ mesureId: 'A-1', articleId: 'FEN', mode: 'MAUVAIS', etat: 'MOYEN', quantite: 10 })]), BASE, PROJET)
    expect(r.item).toMatchObject({ state: 'MAUVAIS', remplacement: false, area: 10, quantityManual: true, estimatedCost: 10_000, priority: 'I' })
  })

  it('ne disent jamais mauvaise une chaudière saine qu’on remplace quand même', () => {
    const [r] = relevesACreer(importDe([m({ mesureId: 'A-1', articleId: 'CHA', mode: 'REMPLACEMENT', etat: 'BON', quantite: 1, unite: 'pce', annee: 2014 })]), BASE, PROJET)
    expect(r.item).toMatchObject({ state: 'BON', remplacement: true, works: ['Remplacer la chaudière'], estimatedCost: 20_000, yearInstalled: 2014 })
  })

  it('retiennent l’amélioration de l’article, qui remplace sa réparation', () => {
    const [r] = relevesACreer(importDe([m({ mesureId: 'A-1', articleId: 'FAC', mode: 'AMELIORATION', etat: 'BON', quantite: 100 })]), BASE, PROJET)
    expect(r.ameliore).toBe(true)
    expect(r.item).toMatchObject({ state: 'BON', improvement: 'Isolation périphérique', improvementCost: 30_000 })
  })

  it('chiffrent en remplacement une amélioration que l’article ne propose pas', () => {
    const [r] = relevesACreer(importDe([m({ mesureId: 'A-1', articleId: 'FEN', mode: 'AMELIORATION', etat: 'BON', quantite: 10 })]), BASE, PROJET)
    expect(r.ameliore).toBe(false)
    expect(r.item).toMatchObject({ state: 'BON', remplacement: true, improvement: null, estimatedCost: 10_000 })
  })

  it('font un seul relevé des deux parties d’un même élément, quantités additionnées', () => {
    const rs = relevesACreer(importDe([
      m({ mesureId: 'A-1', articleId: 'FEN', mode: 'MAUVAIS', etat: 'MAUVAIS', quantite: 30 }),
      m({ mesureId: 'A-2', articleId: 'FEN', mode: 'REMPLACEMENT', etat: 'BON', quantite: 10 }),
    ]), BASE, PROJET)
    expect(rs).toHaveLength(1)
    expect(rs[0].mesureIds).toEqual(['A-1', 'A-2'])
    expect(rs[0].item).toMatchObject({ state: 'MAUVAIS', area: 40, estimatedCost: 40_000 })
  })
})

describe('une variante non retenue, en variante du dossier', () => {
  const retenues = [m({ mesureId: 'A-1', articleId: 'FAC', mode: 'MAUVAIS', quantite: 100 })]
  const crees = [{ item: { id: 'it-fac', articleId: 'FAC', etapeNumero: 1, cfcCode: '226.1', cfcLabel: 'Façade crépie non isolée', unit: 'm²' }, mesureIds: ['A-1'] }]

  it('ne porte que ce qu’elle ajoute à la variante retenue', () => {
    const b = { code: 'B', nom: 'Variante B', description: null, mesures: [...retenues, m({ mesureId: 'B-1', articleId: 'CHA', mode: 'REMPLACEMENT', etat: 'BON', quantite: 1, unite: 'pce' })] }
    const lignes = lignesDeLaVariante(b, retenues, crees, BASE, PROJET, 'cecb.pdf')
    expect(lignes).toHaveLength(1)
    expect(lignes[0]).toMatchObject({ replacesItemId: null, cfcCode: '242.0', state: 'BON', amount: 20_000, costManual: true })
  })

  it('remplace le relevé quand elle traite autrement le même élément', () => {
    const c = { code: 'C', nom: 'Variante C', description: null, mesures: [m({ mesureId: 'C-1', articleId: 'FAC', mode: 'AMELIORATION', etat: 'MAUVAIS', quantite: 100 })] }
    const [l] = lignesDeLaVariante(c, retenues, crees, BASE, PROJET, 'cecb.pdf')
    expect(l).toMatchObject({ replacesItemId: 'it-fac', amount: 10_000 + 30_000 })
  })

  it('retire ce que la variante retenue fait et qu’elle ne fait pas', () => {
    const vide = { code: 'Z', nom: 'Variante Z', description: null, mesures: [] }
    expect(lignesDeLaVariante(vide, retenues, crees, BASE, PROJET, 'cecb.pdf')).toEqual([
      expect.objectContaining({ replacesItemId: 'it-fac', amount: 0 }),
    ])
  })
})
