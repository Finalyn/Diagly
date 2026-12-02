import { describe, it, expect } from 'vitest'
import {
  CLE_SIA416, OPTIONS_PRESENTATION, PHOTOS_MAX, cadrer, composerPresentation, echelleGraphique, elementsMetres, feuillesARendre,
  milieuDuTrace, nomDuPdf, ordonnerParNiveau, photosDeLElement, rangDuNiveau,
  type ContextePresentation, type DiapoCfc, type DiapoFeuille, type DiapoRecap, type Diapositive, type OuvragePresentation,
} from './presentation'
import { entreesSia416, panneauDesQuantites, quantiteLisible, type PlanPourQuantites } from './quantites'
import { surfacesSia416 } from './sia416'
import type { PlanAnnotation, TypeZoneIA } from '../api-types'
import type { CategorieComptee } from '../base-cfc/comptages'

/** 10 px par mètre sur les pages 1 à 4 ; la page 5 n'a pas d'échelle. */
const ECHELLE = { id: 'pages', type: 'pages' as const, points: [], pageScales: { 1: 10, 2: 10, 3: 10, 4: 10 } }

let n = 0
const rect = (page: number, l: number, h: number, typeZone?: TypeZoneIA, extra: Partial<PlanAnnotation> = {}, x = 0, y = 0): PlanAnnotation => ({
  id: `z${n++}`, type: 'hatch', page, typeZone,
  points: [{ x: x * 10, y: y * 10 }, { x: (x + l) * 10, y: y * 10 }, { x: (x + l) * 10, y: (y + h) * 10 }, { x: x * 10, y: (y + h) * 10 }], ...extra,
})
const repere = (page: number, categorie: CategorieComptee, numero: number, extra: Partial<NonNullable<PlanAnnotation['repere']>> = {}): PlanAnnotation => ({
  id: `r${n++}`, type: 'repere', page, points: [{ x: 50 + numero * 10, y: 50 }], repere: { categorie, numero, ...extra },
})

const paliere2 = repere(2, 'porte_paliere', 2)
const paliere1 = repere(2, 'porte_paliere', 1)
const jeu: PlanPourQuantites[] = [{
  plan: {
    id: 'p', name: 'Jeu', mimeType: 'application/pdf', scalePxPerM: null,
    annotations: [
      ECHELLE,
      rect(1, 12, 9, 'emprise'), rect(1, 4, 5, 'piece', { text: 'Séjour', itemId: 'it-sol' }), rect(1, 3, 4, 'piece', { text: 'Couloir' }, 5, 0),
      rect(1, 2, 2, 'piece', { proposition: { type: 'piece', libelle: 'Bain', confiance: 'basse' } as never }),
      repere(1, 'fenetre', 1), repere(1, 'fenetre', 2),
      rect(2, 12, 9, 'emprise'), rect(2, 4, 5, 'piece', { text: 'Chambre', sia416: 'SUS' }),
      paliere2, paliere1, repere(2, 'porte_interieure', 1), repere(2, 'fenetre', 3, { aValider: true }),
      rect(3, 5, 4, 'piece', { text: 'Cave' }),
      rect(4, 12, 8, 'facade'), rect(4, 1.2, 1.5, 'fenetre', { itemId: 'it-fen' }, 1, 1), rect(4, 1.2, 1.5, 'fenetre', { itemId: 'it-fen' }, 4, 1),
      rect(4, 1, 2, 'porte', {}, 6, 0), repere(4, 'fenetre', 1),
      rect(5, 3, 3, 'piece', { text: 'Grenier' }),
    ],
  },
  feuilles: {
    pages: {
      1: { type: 'plan_etage', numero: '101', titre: 'Plan du rez', niveau: 'Rez', etagesIdentiques: 1 },
      2: { type: 'plan_etage', numero: '102', titre: 'Étage type (1er au 3e)', niveau: '1er au 3e', etagesIdentiques: 3 },
      3: { type: 'plan_etage', numero: '103', titre: 'Plan du sous-sol', niveau: 'Sous-sol' },
      4: { type: 'elevation', numero: '201', titre: 'Façade sud' },
      5: { type: 'plan_etage', titre: 'Combles' },
    },
  },
}]

const panneau = panneauDesQuantites(jeu)
const sia = surfacesSia416(entreesSia416(panneau))
const ouvrages: OuvragePresentation[] = [
  { id: 'it-sol', cfcCode: '281', libelle: 'Revêtements de sol', etat: 'MOYEN', photos: ['data:sol-1'] },
  { id: 'it-fen', cfcCode: '221.2', libelle: 'Fenêtres bois', etat: 'MAUVAIS', photos: ['data:fen-1', 'data:fen-2'] },
  { id: 'it-pal', cfcCode: '273', libelle: 'Portes palières bois', etat: 'BON', photos: ['data:pal-1'], categorie: 'porte_paliere' },
]
const elements = elementsMetres(panneau, jeu, ouvrages)
const element = (cle: string) => elements.find((e) => e.cle === cle)!
const ctx: ContextePresentation = { batiment: 'Immeuble Les Essais', adresse: 'Rue des Essais 4, 1000 Lausanne', date: new Date(2026, 9, 18), ouvrages, photoDeGarde: null }
const diapos = composerPresentation(elements, sia, ctx, OPTIONS_PRESENTATION)
const derivee = (cle: string, d: string) => panneau.classifications.find((c) => c.cle === cle)!.derivees.find((x) => x.cle === d)!.valeur

describe('les niveaux', () => {
  it('rangent les feuilles du sous-sol à la toiture', () => {
    expect(rangDuNiveau('2e sous-sol')).toBe(-2)
    expect(rangDuNiveau('Sous-sol')).toBe(-1)
    expect(rangDuNiveau('Rez inférieur')).toBe(-0.5)
    expect(rangDuNiveau('Rez')).toBe(0)
    expect(rangDuNiveau('Plan du rez-de-chaussée')).toBe(0)
    expect(rangDuNiveau('1er au 3e')).toBe(1)
    expect(rangDuNiveau('Étage type (1er au 3e)')).toBe(1)
    expect(rangDuNiveau('2e étage')).toBe(2)
    expect(rangDuNiveau('Étage 4')).toBe(4)
    expect(rangDuNiveau('Combles')).toBe(50)
    expect(rangDuNiveau('Façade sud')).toBeNull()
  })

  it('mettent les niveaux connus d’abord, le reste dans l’ordre du jeu', () => {
    const noms = ['Façade sud', '1er', 'Coupe A', 'Sous-sol', 'Rez']
    expect(ordonnerParNiveau(noms, (x) => x, (x) => noms.indexOf(x))).toEqual(['Sous-sol', 'Rez', '1er', 'Façade sud', 'Coupe A'])
  })
})

describe('les éléments métrés', () => {
  it('suivent le panneau, chaque catégorie comptée à part, sans ce qui n’est pas validé', () => {
    expect(elements.map((e) => e.cle)).toEqual(['facades', 'fenetres', 'portes', 'pieces', 'dalles', 'cat:porte_paliere', 'cat:porte_interieure', 'cat:fenetre'])
    const pieces = element('pieces')
    expect(pieces.etages.flatMap((x) => x.formes.map((f) => f.nom))).not.toContain('Bain')
    // Le grenier est sur une feuille sans échelle : hors total, et dit.
    expect(pieces.etages.flatMap((x) => x.formes.map((f) => f.nom))).not.toContain('Grenier')
    expect(pieces.sansEchelle).toBe(1)
  })

  it('reprennent les totaux du panneau, étages identiques compris', () => {
    const pieces = element('pieces')
    expect(pieces.totaux.map((d) => d.cle)).toEqual(['surface', 'plinthes', 'parois', 'nombre'])
    expect(pieces.totaux[0].valeur).toBeCloseTo(derivee('pieces', 'surface'), 9)
    expect(pieces.totaux[0].valeur).toBeCloseTo(20 + 20 + 12 + 20 * 3, 9)
    // Les fenêtres dessinées donnent leurs surfaces ; leur nombre est celui des repères, donné une seule fois.
    const fenetres = panneau.classifications.find((c) => c.cle === 'fenetres')!.derivees
    expect(element('fenetres').totaux.map((d) => d.valeur)).toEqual(fenetres.filter((d) => d.cle !== 'nombre').map((d) => d.valeur))
    expect(element('cat:fenetre').totaux[0].valeur).toBe(derivee('fenetres', 'nombre'))
    // Une catégorie comptée : son seul nombre, celui que le panneau range sous sa classification.
    expect(element('cat:porte_paliere').totaux).toEqual([expect.objectContaining({ cle: 'nombre', valeur: 6, unite: 'pce' })])
    expect(element('cat:porte_paliere').totaux[0].valeur).toBe(derivee('portesInterieures', 'cat-porte_paliere'))
  })

  it('rangent les niveaux du sous-sol vers le haut et numérotent les formes d’un bout à l’autre', () => {
    const pieces = element('pieces')
    expect(pieces.etages.map((x) => x.feuille.niveau)).toEqual(['Sous-sol', 'Rez', '1er au 3e'])
    expect(pieces.etages.map((x) => x.formes.map((f) => `${f.numero} ${f.nom}`))).toEqual([['1 Cave'], ['2 Séjour', '3 Couloir'], ['4 Chambre']])
    // Les repères gardent l'ordre de leurs numéros sur la feuille.
    expect(element('cat:porte_paliere').etages[0].formes.map((f) => [f.id, f.numero])).toEqual([[paliere1.id, 1], [paliere2.id, 2]])
  })

  it('laissent de côté un repère d’élévation déjà compté sur un plan d’étage', () => {
    const f = element('cat:fenetre')
    expect(f.etages.map((x) => x.feuille.niveau)).toEqual(['Rez'])
    expect(f.dejaComptes).toBe(1)
    expect(f.totaux[0].valeur).toBe(2)
  })

  it('cadrent chaque feuille sur ce qui y est dessiné, au format de la place du plan', () => {
    const f = element('pieces').etages[1].feuille
    expect(f.libelle).toBe('101 Plan du rez')
    expect(f.cadre.largeur / f.cadre.hauteur).toBeCloseTo(860 / 520, 6)
    // L'emprise (120 × 90 px) est dans le cadre, marge comprise.
    expect(f.cadre.x).toBeLessThan(0)
    expect(f.cadre.x + f.cadre.largeur).toBeGreaterThan(120)
    expect(f.cadre.y + f.cadre.hauteur).toBeGreaterThan(90)
    expect(f.echelle).toBe(10)
  })

  it('donnent les codes CFC des ouvrages rattachés', () => {
    expect(element('fenetres').etages[0].cfc).toEqual(['221.2'])
    expect(element('pieces').etages[1].cfc).toEqual(['281'])
    expect(element('portes').etages[0].cfc).toEqual([])
  })
})

describe('les diapositives', () => {
  const suite = (ds: Diapositive[]) => ds.map((d) => (
    d.type === 'feuille' ? `feuille:${d.feuille.niveau}${d.suite ? ' (suite)' : ''}`
      : d.type === 'recap' ? `recap:${d.titre}`
        : d.type === 'existant' ? `existant:${d.element.cle}`
          : d.type))

  it('s’enchaînent comme un dossier de métré : titre, chaque feuille une fois, façades d’abord, récapitulatifs, SIA 416, existant', () => {
    expect(suite(diapos)).toEqual([
      'titre',
      'feuille:Façade sud',
      'feuille:Sous-sol', 'feuille:Rez', 'feuille:1er au 3e',
      'recap:Récapitulatif par façade', 'recap:Récapitulatif par niveau',
      'sia-tableau',
      'existant:fenetres', 'existant:pieces', 'existant:cat:porte_paliere',
    ])
  })

  it('montrent sur chaque feuille tous ses éléments, numérotés une seule fois, et les listes complètes', () => {
    const rez = diapos.find((d): d is DiapoFeuille => d.type === 'feuille' && d.feuille.page === 1)!
    expect(rez.titre).toBe('Rez')
    expect(rez.legende.map((x) => x.cle)).toEqual(['pieces', 'dalles', 'cat:fenetre'])
    // Un numéro par forme mesurée, de 1 à n sur la feuille, tous éléments confondus ; un repère compté n'en a pas.
    expect(rez.formes.map((f) => f.numero)).toEqual([1, 2, 3, 0, 0])
    expect(rez.legende[0]).toMatchObject({ numeros: '1 à 2', quantite: quantiteLisible(32, 'm²') })
    expect(rez.legende[0].detail).toEqual([`Plinthes ${quantiteLisible(18 + 14, 'ml')}`, `Parois ${quantiteLisible((18 + 14) * 2.7, 'm²')}`, 'Pièces 2 pce'])
    // L'emprise, seule de son élément, se lit dans la légende : pas de liste pour elle.
    expect(rez.listes).toEqual([{
      cle: 'pieces', titre: 'Pièces', couleur: rez.legende[0].couleur, suite: false,
      lignes: [{ numero: 1, nom: 'Séjour', quantite: quantiteLisible(20, 'm²') }, { numero: 2, nom: 'Couloir', quantite: quantiteLisible(12, 'm²') }],
    }])
    // Un élément compté se pointe sans numéro, et donne son nombre dans la légende.
    const type = diapos.find((d): d is DiapoFeuille => d.type === 'feuille' && d.feuille.page === 2)!
    expect(type.sousTitre).toContain('vaut 3 étages identiques')
    const paliere = type.legende.find((x) => x.cle === 'cat:porte_paliere')!
    expect(paliere).toMatchObject({ numeros: '', quantite: '2 pce' })
    expect(type.formes.filter((f) => f.nature === 'comptage').every((f) => f.numero === 0)).toBe(true)
  })

  it('posent une liste trop longue sur une page de suite plutôt que de la couper', () => {
    const beaucoup = Array.from({ length: 40 }, (_, i) => rect(1, 1, 1, 'piece', { text: `Local ${i + 1}` }, i % 10, Math.floor(i / 10)))
    const jeuLong: PlanPourQuantites[] = [{ ...jeu[0], plan: { ...jeu[0].plan, annotations: [ECHELLE, ...beaucoup] } }]
    const long = panneauDesQuantites(jeuLong)
    const d = composerPresentation(elementsMetres(long, jeuLong), surfacesSia416([]), ctx, { ...OPTIONS_PRESENTATION, titre: false, recapitulatif: false })
    const pages = d.filter((x): x is DiapoFeuille => x.type === 'feuille')
    expect(pages.length).toBeGreaterThan(1)
    expect(pages[1].suite).toBe(true)
    expect(pages[1].titre).toBe('Rez (suite)')
    const lignes = pages.flatMap((x) => x.listes.flatMap((l) => l.lignes.map((y) => y.numero)))
    expect(lignes).toEqual(Array.from({ length: 40 }, (_, i) => i + 1))
  })

  it('resserrent les lignes plutôt que de poser une page de suite presque vide', () => {
    const feuillesDe = (nombre: number) => {
      const formes = Array.from({ length: nombre }, (_, i) => rect(1, 1, 1, 'piece', { text: `Local ${i + 1}` }, i % 10, Math.floor(i / 10)))
      const j: PlanPourQuantites[] = [{ ...jeu[0], plan: { ...jeu[0].plan, annotations: [ECHELLE, ...formes] } }]
      return composerPresentation(elementsMetres(panneauDesQuantites(j), j), surfacesSia416([]), ctx, { ...OPTIONS_PRESENTATION, titre: false, recapitulatif: false })
        .filter((x): x is DiapoFeuille => x.type === 'feuille')
    }
    const peu = feuillesDe(10)
    expect(peu).toHaveLength(1)
    expect(peu[0].serree).toBe(false)
    const unPeuTrop = feuillesDe(24)
    expect(unPeuTrop).toHaveLength(1)
    expect(unPeuTrop[0].serree).toBe(true)
    expect(unPeuTrop[0].listes.flatMap((l) => l.lignes)).toHaveLength(24)
    const beaucoupTrop = feuillesDe(40)
    expect(beaucoupTrop.length).toBeGreaterThan(1)
    expect(beaucoupTrop[0].serree).toBe(false)
  })

  it('comptent un nom long pour deux lignes, pour que la liste ne déborde pas sous le plan', () => {
    const premierePage = (nom: (i: number) => string) => {
      const formes = Array.from({ length: 30 }, (_, i) => rect(1, 1, 1, 'piece', { text: nom(i) }, i % 10, Math.floor(i / 10)))
      const j: PlanPourQuantites[] = [{ ...jeu[0], plan: { ...jeu[0].plan, annotations: [ECHELLE, ...formes] } }]
      const d = composerPresentation(elementsMetres(panneauDesQuantites(j), j), surfacesSia416([]), ctx, { ...OPTIONS_PRESENTATION, titre: false, recapitulatif: false })
      return d.filter((x): x is DiapoFeuille => x.type === 'feuille')[0].listes.flatMap((l) => l.lignes).length
    }
    const courts = premierePage((i) => `Local ${i + 1}`)
    const longs = premierePage((i) => `Local ${i + 1}, au fond du couloir, côté cour, à gauche de l’escalier`)
    expect(longs).toBeLessThan(courts)
    expect(longs).toBeLessThanOrEqual(Math.floor(courts / 2) + 1)
  })

  it('récapitulent par façade et par niveau, étages identiques compris, comme la feuille des pros', () => {
    const niveaux = diapos.find((d): d is DiapoRecap => d.type === 'recap' && d.titre === 'Récapitulatif par niveau')!
    expect(niveaux.colonnes.map((k) => [k.libelle, k.multiplicateur])).toEqual([['Sous-sol', 1], ['Rez', 1], ['1er au 3e', 3]])
    const sol = niveaux.lignes.find((l) => l.element.cle === 'pieces' && l.libelle === 'Sol')!
    expect(sol.valeurs).toEqual([quantiteLisible(20, 'm²'), quantiteLisible(32, 'm²'), quantiteLisible(60, 'm²')])
    expect(sol.total).toBe(quantiteLisible(112, 'm²'))
    expect(sol.premiere).toBe(true)
    const paliere = niveaux.lignes.find((l) => l.element.cle === 'cat:porte_paliere')!
    expect(paliere.valeurs).toEqual([null, null, '6 pce'])
    const facades = diapos.find((d): d is DiapoRecap => d.type === 'recap' && d.titre === 'Récapitulatif par façade')!
    expect(facades.colonnes.map((k) => k.libelle)).toEqual(['Façade sud'])
    expect(facades.lignes.filter((l) => l.premiere).map((l) => l.element.cle)).toEqual(['facades', 'fenetres', 'portes'])
  })

  it('rangent le métré par code CFC quand on le leur donne', () => {
    const cfc = composerPresentation(elements, sia, { ...ctx, cfc: [{ code: '22', titre: 'Gros œuvre 2', lignes: [{ code: '224', libelle: 'Couverture', quantite: 120, unite: 'm²', source: 'Toiture, surface', detail: null }] }] }, OPTIONS_PRESENTATION)
    const page = cfc.find((d): d is DiapoCfc => d.type === 'cfc')!
    expect(page.lignes).toEqual([{ cle: '224-Couverture', groupe: '22 Gros œuvre 2', code: '224', libelle: 'Couverture', quantite: quantiteLisible(120, 'm²'), source: 'Toiture, surface' }])
    expect(suite(diapos)).not.toContain('cfc')
  })

  it('posent les surfaces SIA 416 en tableau de référence, avec la mention', () => {
    expect(diapos.some((d) => d.type === 'sia-plan')).toBe(false)
    const tableau = diapos.find((d) => d.type === 'sia-tableau')!
    expect(tableau.type === 'sia-tableau' && tableau.mention).toBe('À vérifier, selon SIA 416:2003')
    expect(tableau.type === 'sia-tableau' && tableau.lignes.map((l) => l.niveau)).toEqual(['Sous-sol', 'Rez', '1er au 3e'])
    expect(tableau.type === 'sia-tableau' && tableau.synthese.sn).toBe(quantiteLisible(sia.total.sn, 'm²'))
  })

  it('montrent les photos des ouvrages rattachés, et seulement elles', () => {
    const fen = diapos.find((d) => d.type === 'existant' && d.element.cle === 'fenetres')
    expect(fen?.type === 'existant' && fen.titre).toBe('Existant · Fenêtres en façade')
    expect(fen?.type === 'existant' && fen.photos).toEqual([
      { src: 'data:fen-1', legende: '221.2 · Fenêtres bois', etat: 'MAUVAIS' },
      { src: 'data:fen-2', legende: '221.2 · Fenêtres bois', etat: 'MAUVAIS' },
    ])
    // Un élément compté prend les photos des relevés de sa catégorie.
    expect(photosDeLElement(element('cat:porte_paliere'), ouvrages).map((p) => p.src)).toEqual(['data:pal-1'])
    expect(photosDeLElement(element('facades'), ouvrages)).toEqual([])
  })

  it('prennent une photo par ouvrage d’abord, et six au plus', () => {
    const beaucoup: OuvragePresentation[] = [
      { id: 'a', cfcCode: null, libelle: 'A', etat: null, photos: ['a1', 'a2', 'a3', 'a4'] },
      { id: 'b', cfcCode: null, libelle: 'B', etat: null, photos: ['b1', 'b2', 'b3', 'b4'] },
    ]
    const e = { ...element('fenetres'), ouvrages: ['a', 'b'] }
    const photos = photosDeLElement(e, beaucoup).map((p) => p.src)
    expect(photos).toHaveLength(PHOTOS_MAX)
    expect(photos).toEqual(['a1', 'b1', 'a2', 'b2', 'a3', 'b3'])
  })

  it('sortent entières sans diagnostic, sans aucune diapositive de l’existant', () => {
    const sans = composerPresentation(elementsMetres(panneau, jeu), sia, { ...ctx, ouvrages: [] }, OPTIONS_PRESENTATION)
    expect(sans.some((d) => d.type === 'existant')).toBe(false)
    expect(sans.filter((d) => d.type === 'feuille')).toHaveLength(4)
    expect(sans.filter((d) => d.type === 'recap')).toHaveLength(2)
  })

  it('suivent les options : éléments écartés, sans titre, sans photos, sans récapitulatif, sans SIA 416', () => {
    const d = composerPresentation(elements, sia, ctx, { ...OPTIONS_PRESENTATION, exclus: ['pieces', 'dalles', CLE_SIA416], titre: false, photos: false, recapitulatif: false })
    expect(d[0].type).toBe('feuille')
    expect(d.some((x) => x.type === 'existant' || x.type === 'recap' || x.type === 'cfc' || x.type === 'sia-tableau')).toBe(false)
    expect(d.some((x) => x.type === 'feuille' && x.legende.some((l) => l.cle === 'pieces' || l.cle === 'dalles'))).toBe(false)
  })

  it('mettent la photo de garde en titre, sinon le premier plan', () => {
    const titre = diapos[0]
    expect(titre.type === 'titre' && titre.image?.genre).toBe('plan')
    expect(titre.type === 'titre' && titre.date).toBe('18 octobre 2026')
    const avecPhoto = composerPresentation(elements, sia, { ...ctx, photoDeGarde: 'data:garde' }, OPTIONS_PRESENTATION)[0]
    expect(avecPhoto.type === 'titre' && avecPhoto.image).toEqual({ genre: 'photo', src: 'data:garde' })
  })

  it('ne sortent rien sans forme validée', () => {
    const vide = panneauDesQuantites([{ ...jeu[0], plan: { ...jeu[0].plan, annotations: [ECHELLE, rect(1, 2, 2, 'piece', { proposition: { type: 'piece', libelle: 'X', confiance: 'haute' } as never })] } }])
    expect(composerPresentation(elementsMetres(vide, jeu), surfacesSia416([]), ctx, OPTIONS_PRESENTATION)).toEqual([])
  })

  it('demandent chaque feuille une fois, en retrait pour les repérages, telle quelle pour le titre', () => {
    const f = feuillesARendre(diapos, true)
    expect(f.filter((x) => !x.attenue).map((x) => x.feuille.cle)).toEqual(['p#4'])
    expect(f.filter((x) => x.attenue).map((x) => x.feuille.cle).sort()).toEqual(['p#1', 'p#2', 'p#3', 'p#4'])
  })
})

describe('les outils de mise en page', () => {
  it('cadrent au format voulu, centré sur les formes, jamais à bout portant', () => {
    const c = cadrer({ x: 100, y: 100, largeur: 10, hauteur: 10 }, 2)
    expect(c.largeur).toBeGreaterThanOrEqual(480)
    expect(c.largeur / c.hauteur).toBeCloseTo(2, 9)
    expect(c.x + c.largeur / 2).toBeCloseTo(105, 9)
  })

  it('trouvent le milieu d’un tracé à mi-longueur', () => {
    expect(milieuDuTrace([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 30 }])).toEqual({ x: 10, y: 10 })
  })

  it('choisissent une échelle graphique ronde et lisible', () => {
    // 10 px par mètre, un pixel de diapositive pour un du repère : 10 m font 100 px.
    expect(echelleGraphique(10, 1)).toEqual({ metres: 10, longueur: 100 })
    expect(echelleGraphique(50, 2)).toEqual({ metres: 5, longueur: 125 })
    // 2 m feraient 75 px, 5 m en font 187 : plus près des 140 visés.
    expect(echelleGraphique(37.5, 1)).toEqual({ metres: 5, longueur: 187.5 })
    expect(echelleGraphique(0, 1)).toBeNull()
  })

  it('nomment le PDF du bâtiment et du jour', () => {
    expect(nomDuPdf('Immeuble Les Essais', new Date(2026, 9, 18))).toBe('Métrés Immeuble Les Essais 18.10.2026')
    expect(nomDuPdf('Rue A/B : lot 2', new Date(2026, 0, 5))).toBe('Métrés Rue A-B - lot 2 05.01.2026')
    expect(nomDuPdf('  ', new Date(2026, 0, 5))).toBe('Métrés bâtiment 05.01.2026')
  })
})
