import { describe, it, expect } from 'vitest'
import { classificationDe, entreesSia416, filtrerEtTrier, nombreDeLaCategorie, panneauDesQuantites, trouverInstance, type PlanPourQuantites } from './quantites'
import { surfacesSia416 } from './sia416'
import { metreParCfc } from './par-cfc'
import type { PlanAnnotation, TypeZoneIA } from '../api-types'
import type { CategorieComptee } from '../base-cfc/comptages'

/** 10 px par mètre sur toutes les pages : un carré de 100 px de côté mesure 100 m². */
const ECHELLE = { id: 'pages', type: 'pages' as const, points: [], pageScales: { 1: 10, 2: 10, 3: 10 } }

let n = 0
const rect = (page: number, l: number, h: number, typeZone?: TypeZoneIA, extra: Partial<PlanAnnotation> = {}, x = 0, y = 0): PlanAnnotation => ({
  id: `z${n++}`, type: 'hatch', page, typeZone,
  points: [{ x: x * 10, y: y * 10 }, { x: (x + l) * 10, y: y * 10 }, { x: (x + l) * 10, y: (y + h) * 10 }, { x: x * 10, y: (y + h) * 10 }], ...extra,
})
const trait = (page: number, longueur: number, typeZone?: TypeZoneIA): PlanAnnotation => ({
  id: `t${n++}`, type: 'measure', page, typeZone, points: [{ x: 0, y: 0 }, { x: longueur * 10, y: 0 }, { x: longueur * 10, y: 0.0001 }],
})
const repere = (page: number, categorie: 'porte_paliere' | 'fenetre', aValider = false): PlanAnnotation => ({
  id: `r${n++}`, type: 'repere', page, points: [{ x: 1, y: 1 }], repere: { categorie, numero: 1, ...(aValider ? { aValider } : {}) },
})

const jeu: PlanPourQuantites[] = [{
  plan: {
    id: 'p', name: 'Jeu', mimeType: 'application/pdf', scalePxPerM: null,
    annotations: [
      ECHELLE,
      rect(1, 12, 9, 'emprise'), rect(1, 4, 5, 'piece', { text: 'Séjour' }), rect(1, 3, 4, 'piece', { text: 'Couloir' }),
      rect(2, 12, 9, 'emprise'), rect(2, 4, 5, 'piece', { text: 'Chambre', sia416: 'SUS' }), trait(2, 20, 'mur'),
      rect(2, 2, 2, 'piece', { proposition: { type: 'piece', libelle: 'Bain', confiance: 'basse' } as never }),
      repere(2, 'porte_paliere'), repere(2, 'porte_paliere'), repere(2, 'fenetre', true), repere(3, 'porte_paliere'),
      rect(3, 12, 8, 'facade'), rect(3, 1.2, 1.5, 'fenetre', {}, 1, 1), rect(3, 1.2, 1.5, 'fenetre', {}, 4, 1), rect(3, 1, 2, 'porte', {}, 6, 0),
      rect(3, 2, 2, undefined, { text: 'Auvent' }, 20, 20),
      { id: 'note', type: 'note', points: [{ x: 0, y: 0 }], page: 1, text: 'à voir' },
    ],
  },
  feuilles: {
    pages: {
      1: { type: 'plan_etage', niveau: 'Rez', etagesIdentiques: 1 },
      2: { type: 'plan_etage', niveau: '1er au 3e', etagesIdentiques: 3, hauteurEtage: 2.5 },
      3: { type: 'elevation', titre: 'Façade sud' },
    },
  },
}]

const p = panneauDesQuantites(jeu, { hauteurDuDossier: 2.9 })
const classe = (cle: string) => p.classifications.find((c) => c.cle === cle)!
const derivee = (cle: string, d: string) => classe(cle).derivees.find((x) => x.cle === d)!.valeur

describe('le classement des formes', () => {
  it('range chaque forme dans sa classification, et laisse de côté ce qui ne se mesure pas', () => {
    expect(classificationDe({ type: 'hatch', points: rect(1, 1, 1).points, typeZone: 'dalle' })).toBe('dalles')
    expect(classificationDe({ type: 'measure', points: [{ x: 0, y: 0 }, { x: 1, y: 0 }] })).toBe('libres')
    expect(classificationDe({ type: 'note', points: [{ x: 0, y: 0 }] })).toBeNull()
    expect(p.classifications.map((c) => c.cle)).toEqual(['facades', 'fenetres', 'portes', 'pieces', 'dalles', 'murs', 'portesInterieures', 'libres'])
  })

  it('range un repère avec ce qu’il est, pas dans un fourre-tout des comptés', () => {
    const de = (categorie: CategorieComptee) => classificationDe({ type: 'repere', points: [{ x: 0, y: 0 }], repere: { categorie, numero: 1 } })
    expect(de('fenetre')).toBe('fenetres')
    expect(de('porte_entree')).toBe('portes')
    expect(de('porte_paliere')).toBe('portesInterieures')
    expect(de('porte_interieure')).toBe('portesInterieures')
    expect(de('balcon')).toBe('balcons')
    expect(de('cuisine')).toBe('equipements')
    expect(de('appareil_sanitaire')).toBe('equipements')
    expect(de('fenetre_toit')).toBe('toiture')
  })
})

describe('le panneau des quantités', () => {
  it('liste les propositions de l’IA, marquées à valider, sans les compter', () => {
    const pieces = classe('pieces')
    expect(pieces.aValider).toBe(1)
    expect(pieces.etages[1].instances.find((i) => i.nom === 'Bain')).toMatchObject({ aValider: true, confiance: 'basse' })
    // Sol : 20 + 12 au rez, 20 × 3 à l'étage type.
    expect(derivee('pieces', 'surface')).toBeCloseTo(32 + 60, 6)
    expect(derivee('pieces', 'nombre')).toBe(2 + 3)
    expect(p.aValider).toBe(2)
  })

  it('tire les plinthes du périmètre de chaque pièce', () => {
    const sejour = classe('pieces').etages[0].instances.find((i) => i.nom === 'Séjour')!
    expect(sejour.derivees.find((x) => x.cle === 'plinthes')!.valeur).toBeCloseTo(18, 6)
    expect(derivee('pieces', 'plinthes')).toBeCloseTo(18 + 14 + 18 * 3, 6)
  })

  it('déduit d’une façade les ouvertures qui tombent dedans', () => {
    const f = classe('facades').etages[0].instances[0]
    expect(f.valeur).toBeCloseTo(96, 6)
    expect(f.derivees.find((x) => x.cle === 'ouvertures')!.valeur).toBeCloseTo(1.8 * 2 + 2, 6)
    expect(derivee('facades', 'nette')).toBeCloseTo(96 - 5.6, 6)
    expect(derivee('fenetres', 'nombre')).toBe(2)
    expect(derivee('fenetres', 'surface')).toBeCloseTo(3.6, 6)
  })

  it('donne la face d’un mur à la hauteur de sa feuille, ou à celle du dossier', () => {
    expect(classe('murs').etages[0].hauteur).toBe(2.5)
    expect(derivee('murs', 'longueur')).toBeCloseTo(60, 3)
    expect(derivee('murs', 'face')).toBeCloseTo(60 * 2.5, 2)
    expect(classe('pieces').etages[0].hauteur).toBe(2.9)
  })

  it('ne recompte pas un repère vu en élévation quand sa catégorie est pointée en plan', () => {
    const portes = classe('portesInterieures')
    expect(derivee('portesInterieures', 'nombre')).toBe(6)
    expect(derivee('portesInterieures', 'cat-porte_paliere')).toBe(6)
    expect(nombreDeLaCategorie(p, 'porte_paliere')).toBe(6)
    expect(portes.etages.find((e) => e.page === 3)!.instances[0].horsTotal).toBeTruthy()
  })

  it('compte les fenêtres par leurs repères en plan, et les mesure sur les élévations', () => {
    // Trois fenêtres repérées à l'étage type (× 3), deux dessinées sur l'élévation.
    const avec = panneauDesQuantites([{
      ...jeu[0],
      plan: { ...jeu[0].plan, annotations: [...jeu[0].plan.annotations, repere(2, 'fenetre'), repere(2, 'fenetre'), repere(2, 'fenetre')] },
    }], { hauteurDuDossier: 2.9 })
    const f = avec.classifications.find((c) => c.cle === 'fenetres')!
    // Les surfaces d'abord, puis le nombre des repères : 3 × 3 étages, pas 9 + 2.
    expect(f.derivees.map((x) => x.cle)).toEqual(['surface', 'nombre', 'largeur'])
    expect(f.derivees[0].valeur).toBeCloseTo(3.6, 6)
    expect(f.derivees[1].valeur).toBe(9)
    // Chaque feuille suit la même règle : l'élévation donne sa surface, sans nombre ; le plan donne son nombre.
    const parPage = (page: number) => f.etages.find((e) => e.page === page)!.derivees
    expect(parPage(3).find((x) => x.cle === 'nombre')!.valeur).toBe(0)
    expect(parPage(2)[0]).toMatchObject({ cle: 'nombre', valeur: 9 })
  })

  it('retire une découpe de la pièce, et fait faire le tour du poteau aux plinthes', () => {
    const poteau = [{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 20, y: 20 }, { x: 10, y: 20 }]
    const avec = panneauDesQuantites([{ ...jeu[0], plan: { ...jeu[0].plan, annotations: [ECHELLE, rect(1, 4, 5, 'piece', { text: 'Hall', trous: [poteau] })] } }])
    const hall = avec.classifications[0].etages[0].instances[0]
    expect(hall.valeur).toBeCloseTo(20 - 1, 6)
    expect(hall.derivees.find((x) => x.cle === 'plinthes')!.valeur).toBeCloseTo(18 + 4, 6)
  })

  it('compte déjà la forme en cours de tracé', () => {
    const avec = panneauDesQuantites(jeu, {
      brouillon: { planId: 'p', page: 1, nature: 'surface', typeZone: 'piece', points: rect(1, 2, 3).points },
    })
    const pieces = avec.classifications.find((c) => c.cle === 'pieces')!
    expect(pieces.derivees[0].valeur).toBeCloseTo(92 + 6, 6)
    expect(pieces.etages[0].instances.some((i) => i.brouillon)).toBe(true)
  })

  it('retrouve une forme par son identifiant', () => {
    const id = classe('facades').etages[0].instances[0].id
    expect(trouverInstance(p, id)?.classification.cle).toBe('facades')
  })
})

describe('les annexes', () => {
  // Un rez de 12 × 9 et un garage de 5 × 4 accolé à l'est, chacun son emprise ; une cave « Dépôt » dans le bâtiment.
  const avecGarage: PlanPourQuantites[] = [{
    plan: {
      id: 'g', name: 'Jeu', mimeType: 'application/pdf', scalePxPerM: null,
      annotations: [
        ECHELLE,
        rect(1, 12, 9, 'emprise', { text: 'Emprise du rez' }), rect(1, 5, 4, 'emprise', { text: 'Emprise du garage' }, 12, 0),
        rect(1, 4, 5, 'piece', { text: 'Séjour' }), rect(1, 2, 2, 'piece', { text: 'Dépôt' }, 6, 6), rect(1, 4.4, 3.4, 'piece', { text: 'Garage' }, 12.3, 0.3),
        rect(2, 12, 8, 'facade', { text: 'Façade sud' }), rect(2, 5, 3, 'facade', { text: 'Façade sud du garage' }, 12, 5),
      ],
    },
    feuilles: { pages: { 1: { type: 'plan_etage', niveau: 'Rez' }, 2: { type: 'elevation', titre: 'Façade sud' } } },
  }]
  const pa = panneauDesQuantites(avecGarage)
  const de = (cle: string) => pa.classifications.find((c) => c.cle === cle)!

  it('rattache à l’annexe ce qui tombe dans son emprise, et la cave « Dépôt » au bâtiment', () => {
    const pieces = de('pieces').etages[0].instances
    expect(pieces.find((i) => i.nom === 'Garage')!.corps).toBe('Garage')
    expect(pieces.find((i) => i.nom === 'Dépôt')!.corps).toBeUndefined()
    expect(pieces.find((i) => i.nom === 'Séjour')!.corps).toBeUndefined()
    expect(de('dalles').etages[0].instances.find((i) => i.nom === 'Emprise du garage')!.corps).toBe('Garage')
  })

  it('rattache une façade d’élévation à l’annexe qu’elle nomme', () => {
    const facades = de('facades').etages[0].instances
    expect(facades.find((i) => i.nom === 'Façade sud du garage')!.corps).toBe('Garage')
    expect(facades.find((i) => i.nom === 'Façade sud')!.corps).toBeUndefined()
  })

  it('sépare les totaux du bâtiment et de l’annexe', () => {
    expect(de('facades').parCorps!.map((x) => [x.corps, x.derivees[0].valeur])).toEqual([[null, 96], ['Garage', 15]])
    expect(de('facades').derivees[0].valeur).toBe(111)
    const pieces = de('pieces').parCorps!.map((x) => [x.corps, x.derivees[0].valeur])
    expect(pieces[0][0]).toBeNull()
    expect(pieces[0][1]).toBeCloseTo(20 + 4, 6)
    expect(pieces[1][0]).toBe('Garage')
    expect(pieces[1][1]).toBeCloseTo(4.4 * 3.4, 6)
    // Une classification sans annexe ne sépare rien.
    expect(panneauDesQuantites(jeu).classifications.every((c) => !c.parCorps)).toBe(true)
  })

  it('dit la part de l’annexe dans les lignes CFC qui en viennent', () => {
    const lignes = metreParCfc(pa, null).flatMap((g) => g.lignes)
    const echafaudage = lignes.find((l) => l.libelle === 'Échafaudage de façade')!
    expect(echafaudage.quantite).toBe(111)
    expect(echafaudage.detail).toContain('dont Garage 15,00 m²')
    expect(lignes.find((l) => l.libelle === 'Revêtements de sols')!.detail).toContain('dont Garage 14,96 m²')
  })

  it('prend le nom de l’annexe dans la lecture d’ensemble quand elle la nomme', () => {
    const lu = panneauDesQuantites([{
      ...avecGarage[0],
      feuilles: { ...avecGarage[0].feuilles, batiment: { donnees: { corps: [{ nom: 'Immeuble', description: null }, { nom: 'Garage double', description: null }] } } as never },
    }])
    expect(lu.classifications.find((c) => c.cle === 'facades')!.parCorps!.map((x) => x.corps)).toEqual([null, 'Garage double'])
  })
})

describe('filtrer et trier', () => {
  it('garde les formes dont le nom contient le texte cherché, accents ignorés', () => {
    const r = filtrerEtTrier(p.classifications, 'sejour', 'nom')
    expect(r.map((c) => c.cle)).toEqual(['pieces'])
    expect(r[0].etages.flatMap((e) => e.instances.map((i) => i.nom))).toEqual(['Séjour'])
  })

  it('trie par quantité, la plus grande d’abord', () => {
    const r = filtrerEtTrier(p.classifications, '', 'quantite')
    expect(r.find((c) => c.cle === 'pieces')!.etages[0].instances.map((i) => i.nom)).toEqual(['Séjour', 'Couloir'])
  })
})

describe('les entrées SIA 416', () => {
  it('donnent par étage les emprises et les pièces validées, avec l’affectation choisie', () => {
    const e = entreesSia416(p)
    expect(e.map((x) => x.nom)).toEqual(['Rez', '1er au 3e'])
    expect(e[1].pieces).toEqual([expect.objectContaining({ nom: 'Chambre', surface: expect.closeTo(20, 6), affectation: 'SUS' })])
    const s = surfacesSia416(e)
    expect(s.total.sp).toBeCloseTo(108 + 108 * 3, 6)
    expect(s.total.categories.SUP).toBeCloseTo(20, 6)
    expect(s.total.categories.SD).toBeCloseTo(12, 6)
    expect(s.total.categories.SUS).toBeCloseTo(60, 6)
  })
})

describe('ce que les pros chiffrent en plus', () => {
  // Rez : une emprise de 12 × 9, une pièce dedans, et un dépôt annexe dehors, sans emprise.
  // Toiture : 14 × 11 avec son débord. Façade : deux fenêtres de 1,20 et une fenêtre d'angle vue de côté.
  const jeuPros: PlanPourQuantites[] = [{
    plan: {
      id: 'q', name: 'Pros', mimeType: 'application/pdf', scalePxPerM: null,
      annotations: [
        ECHELLE,
        rect(1, 12, 9, 'emprise'), rect(1, 4, 5, 'piece', { text: 'Cage d\'escalier' }, 1, 1), rect(1, 3, 6, 'piece', { text: 'Dépôt' }, 30, 0),
        rect(2, 14, 11, 'toiture'),
        rect(3, 12, 8, 'facade'), rect(3, 1.2, 1.5, 'fenetre', {}, 1, 1), rect(3, 1.2, 1.5, 'fenetre', {}, 4, 1),
        rect(3, 0.5, 1.5, 'fenetre', { developpement: 1.57 }, 8, 1),
      ],
    },
    feuilles: { pages: { 1: { type: 'plan_etage', niveau: 'Rez' }, 2: { type: 'toiture' }, 3: { type: 'elevation', titre: 'Façade sud' } } },
  }]
  const q = panneauDesQuantites(jeuPros, { hauteurDuDossier: 3 })
  const val = (cle: string, d: string) => q.classifications.find((c) => c.cle === cle)!.derivees.find((x) => x.cle === d)?.valeur

  it('donne les parois d’une pièce à la hauteur de l’étage : les murs d’une cage d’escalier', () => {
    const cage = q.classifications.find((c) => c.cle === 'pieces')!.etages[0].instances.find((i) => i.nom === 'Cage d\'escalier')!
    expect(cage.derivees.find((d) => d.cle === 'parois')!.valeur).toBeCloseTo(18 * 3, 6)
    expect(val('pieces', 'parois')).toBeCloseTo((18 + 18) * 3, 6)
  })

  it('donne la largeur des fenêtres, pour leurs tablettes, développée pour une fenêtre d’angle', () => {
    expect(val('fenetres', 'largeur')).toBeCloseTo(1.2 + 1.2 + 0.5 * 1.57, 6)
    // La surface aussi est développée : la fenêtre d'angle compte 0,75 × 1,57 m².
    expect(val('fenetres', 'surface')).toBeCloseTo(1.8 + 1.8 + 0.75 * 1.57, 6)
  })

  it('donne le périmètre de l’emprise et le bord de la toiture', () => {
    expect(val('dalles', 'perimetre')).toBeCloseTo(42, 6)
    expect(val('toiture', 'perimetre')).toBeCloseTo(50, 6)
  })

  it('sort de la SN une pièce hors de l’emprise, et le dit', () => {
    const sia = surfacesSia416(entreesSia416(q))
    const rez = sia.etages[0]
    expect(rez.sp).toBeCloseTo(108, 6)
    expect(rez.sn).toBeCloseTo(20, 6)
    expect(rez.sc).toBeCloseTo(88, 6)
    expect(rez.horsEmprise).toBeCloseTo(18, 6)
    expect(sia.total.horsEmprise).toBeCloseTo(18, 6)
    expect(rez.alertes.join(' ')).toMatch(/Une pièce hors de l’emprise.*Dépôt \(18,00 m²\)/)
    // La pièce reste dans les pièces du métré : seule la SIA 416 l'écarte.
    expect(val('pieces', 'surface')).toBeCloseTo(38, 6)
  })

  it('compte la pièce dès que l’annexe a son emprise', () => {
    const avecAnnexe = panneauDesQuantites([{ ...jeuPros[0], plan: { ...jeuPros[0].plan, annotations: [...jeuPros[0].plan.annotations, rect(1, 3.4, 6.4, 'emprise', {}, 29.8, -0.2)] } }])
    const rez = surfacesSia416(entreesSia416(avecAnnexe)).etages[0]
    expect(rez.horsEmprise).toBe(0)
    expect(rez.sn).toBeCloseTo(38, 6)
  })
})

describe('le carrelage des pièces d’eau et des cuisines', () => {
  const baie = (page: number, categorie: CategorieComptee, x: number, y: number): PlanAnnotation => ({
    id: `b${n++}`, type: 'repere', page, points: [{ x: x * 10, y: y * 10 }], repere: { categorie, numero: 1 },
  })
  // Une salle de bains de 2 × 2,5 m et sa porte de 80 cm, un WC de 1 × 1,5 m, une cuisine de 3 × 2 m, un séjour.
  const jeuEau: PlanPourQuantites[] = [{
    plan: {
      id: 'e', name: 'Eau', mimeType: 'application/pdf', scalePxPerM: null,
      annotations: [
        ECHELLE,
        rect(1, 12, 9, 'emprise'),
        rect(1, 2, 2.5, 'piece', { text: 'Salle de bains' }, 1, 1), baie(1, 'porte_interieure', 2, 3.5),
        rect(1, 1, 1.5, 'piece', { text: 'WC' }, 4, 1),
        rect(1, 3, 2, 'piece', { text: 'Cuisine' }, 6, 1),
        rect(1, 4, 4, 'piece', { text: 'Séjour' }, 1, 4),
      ],
    },
    feuilles: { pages: { 1: { type: 'plan_etage', niveau: 'Rez' } } },
  }]
  const e = panneauDesQuantites(jeuEau, { hauteurDuDossier: 2.9 })
  const pieces = e.classifications.find((c) => c.cle === 'pieces')!
  const instance = (nom: string) => pieces.etages[0].instances.find((i) => i.nom === nom)!
  const deLaPiece = (nom: string) => instance(nom).derivees.find((d) => d.cle === 'faience')

  it('donne à chaque pièce d’eau sa faïence, et à la cuisine sa crédence', () => {
    // 9 m de murs sur 2,10 m, la porte retirée ; le WC jusqu'à 1,20 m ; la crédence sur le mur de 3 m.
    expect(deLaPiece('Salle de bains')).toMatchObject({ libelle: 'Faïence' })
    expect(deLaPiece('Salle de bains')!.valeur).toBeCloseTo(9 * 2.1 - 0.8 * 2.1, 6)
    expect(deLaPiece('WC')!.valeur).toBeCloseTo(5 * 1.2, 6)
    expect(deLaPiece('Cuisine')).toMatchObject({ libelle: 'Crédence' })
    expect(deLaPiece('Cuisine')!.valeur).toBeCloseTo(3 * 0.6, 6)
    expect(deLaPiece('Séjour')).toBeUndefined()
  })

  it('totalise les faïences et les sols carrelés, et les porte au CFC', () => {
    const total = (cle: string) => pieces.derivees.find((d) => d.cle === cle)!.valeur
    expect(total('faience')).toBeCloseTo(17.22 + 6 + 1.8, 6)
    expect(total('carrelage')).toBeCloseTo(5 + 1.5 + 6, 6)
    const lignes = metreParCfc(e, null).flatMap((g) => g.lignes)
    expect(lignes.find((l) => l.code === '281.6')).toMatchObject({ libelle: 'Carrelages de sols', unite: 'm²' })
    expect(lignes.find((l) => l.code === '281.6')!.quantite).toBeCloseTo(12.5, 6)
    expect(lignes.find((l) => l.code === '282.4')).toMatchObject({ libelle: 'Faïences et crédences', unite: 'm²' })
    expect(lignes.find((l) => l.code === '282.4')!.quantite).toBeCloseTo(25.02, 6)
  })

  it('n’ajoute ni faïence ni sol carrelé quand aucune pièce ne se carrelle', () => {
    const sec = panneauDesQuantites([{ ...jeuEau[0], plan: { ...jeuEau[0].plan, annotations: [ECHELLE, rect(1, 12, 9, 'emprise'), rect(1, 4, 4, 'piece', { text: 'Chambre' })] } }])
    const cles = sec.classifications.find((c) => c.cle === 'pieces')!.derivees.map((d) => d.cle)
    expect(cles).not.toContain('faience')
    expect(cles).not.toContain('carrelage')
    expect(metreParCfc(sec, null).flatMap((g) => g.lignes).some((l) => l.code === '281.6' || l.code === '282.4')).toBe(false)
  })
})

describe('les garde-corps, les descentes et les tablettes', () => {
  const trait2 = (page: number, longueur: number, typeZone: TypeZoneIA): PlanAnnotation => ({
    id: `g${n++}`, type: 'measure', page, typeZone, points: [{ x: 0, y: 0 }, { x: longueur * 10, y: 0 }],
  })
  const jeuGC: PlanPourQuantites[] = [{
    plan: {
      id: 'g', name: 'GC', mimeType: 'application/pdf', scalePxPerM: null,
      annotations: [
        ECHELLE,
        trait2(1, 7.18, 'garde_corps'), trait2(1, 0.5, 'garde_corps'), trait2(1, 0.5, 'garde_corps'),
        trait2(3, 8.85, 'descente'),
        rect(3, 1.2, 1.3, 'fenetre', { text: 'Fenêtre 1er' }, 1, 1), rect(3, 1.2, 2.2, 'fenetre', { text: 'Porte-fenêtre 1er' }, 4, 1),
      ],
    },
    feuilles: { pages: { 1: { type: 'plan_etage', niveau: '1er au 3e', etagesIdentiques: 3 }, 3: { type: 'elevation', titre: 'Façade sud' } } },
  }]
  const g = panneauDesQuantites(jeuGC)
  const val = (cle: string, d: string) => g.classifications.find((c) => c.cle === cle)!.derivees.find((x) => x.cle === d)!.valeur

  it('additionne les garde-corps tronçon par tronçon, étages identiques compris', () => {
    expect(val('gardeCorps', 'longueur')).toBeCloseTo(8.18 * 3, 6)
    expect(val('gardeCorps', 'nombre')).toBe(9)
  })

  it('compte les descentes et leur longueur', () => {
    expect(val('descentes', 'longueur')).toBeCloseTo(8.85, 6)
    expect(val('descentes', 'nombre')).toBe(1)
  })

  it('ne donne pas de tablette à une porte-fenêtre', () => {
    expect(val('fenetres', 'largeur')).toBeCloseTo(1.2, 6)
    expect(val('fenetres', 'nombre')).toBe(2)
  })
})

describe('les feuilles hors métré', () => {
  it('sort de la file une feuille sans rien à métrer, sans échelle, avec sa raison', async () => {
    const { ecarterFeuilles, appliquerAnalyse, echellesAPoser } = await import('./feuilles')
    const f = { pages: { 6: { analyse: { statut: 'en_file' as const }, echelle: { statut: 'non-verifiee', pxParM: 30 } as never } } }
    const e = ecarterFeuilles(f, [{ page: 6, raison: 'plan de situation' }], '2026-12-02')
    expect(e.pages['6'].analyse).toEqual({ statut: 'ecartee', depuis: '2026-12-02', message: 'Plan de situation : rien à métrer, écartée du métré.' })
    expect(e.pages['6'].type).toBe('situation')
    expect(echellesAPoser({ scalePxPerM: null, annotations: [] }, e)).toEqual({})
    // Une analyse qui lit un plan de situation le met aussi hors métré.
    const lu = appliquerAnalyse({ pages: {} }, {
      numeros: [6], pages: [{ page: 6, type: 'situation', titre: 'Plan de situation', orientation: null, echelle: null, echelleOu: null, cote: null, remarque: null }],
      echelles: [{ page: 6, statut: 'non-verifiee', pxParM: 30 } as never], ecartees: [], sansGeometrie: [], tronque: false, comptages: [], remarques: null, le: '2026-12-02',
    })
    expect(lu.pages['6'].analyse?.statut).toBe('ecartee')
    expect(lu.pages['6'].echelle).toBeNull()
  })
})
