import { describe, it, expect } from 'vitest'
import type { PlanAnnotation, TypeZoneIA } from '../api-types'
import type { CategorieComptee } from '../base-cfc/comptages'
import { ALLEGE, altitudesDuCorps, LINTEAU, maquetteDuJeu, surfaceDe, type Pt } from './maquette3d'
import type { PlanPourQuantites } from './quantites'

/** 10 px par mètre sur toutes les pages. */
const ECHELLE = { id: 'pages', type: 'pages' as const, points: [], pageScales: { 1: 10, 2: 10, 3: 10, 5: 10 } }

let n = 0
const rect = (page: number, x: number, y: number, l: number, h: number, typeZone?: TypeZoneIA, extra: Partial<PlanAnnotation> = {}): PlanAnnotation => ({
  id: `z${n++}`, type: 'hatch', page, typeZone,
  points: [{ x: x * 10, y: y * 10 }, { x: (x + l) * 10, y: y * 10 }, { x: (x + l) * 10, y: (y + h) * 10 }, { x: x * 10, y: (y + h) * 10 }], ...extra,
})
const repere = (page: number, x: number, y: number, categorie: CategorieComptee): PlanAnnotation => ({
  id: `r${n++}`, type: 'repere', page, points: [{ x: x * 10, y: y * 10 }], repere: { categorie, numero: 1 },
})

/**
 * Un rez de 12 m sur 9, deux logements séparés par un mur de 30 cm, une
 * porte dans ce mur et une fenêtre dans la façade ouest ; un étage type du
 * 1er au 3e ; une élévation ; des combles sans emprise, et une feuille sans
 * échelle.
 */
const etage = (page: number, extra: PlanAnnotation[] = []) => [
  rect(page, 0, 0, 12, 9, 'emprise'),
  rect(page, 0.3, 0.3, 5.7, 8.4, 'piece', { text: 'Séjour' }),
  rect(page, 6.3, 0.3, 5.4, 8.4, 'piece', { text: 'Chambre' }),
  repere(page, 6.15, 4.5, 'porte_interieure'),
  repere(page, 0.15, 4.5, 'fenetre'),
  ...extra,
]

const jeu: PlanPourQuantites[] = [
  {
    plan: {
      id: 'p', name: 'Jeu', mimeType: 'application/pdf', scalePxPerM: null,
      annotations: [
        ECHELLE,
        ...etage(1),
        ...etage(2, [rect(2, 1, 1, 2, 2, 'piece', { proposition: { type: 'piece', libelle: 'Bain', confiance: 'basse' } as never })]),
        rect(3, 0, 0, 12, 8, 'facade'),
        rect(4, 0, 0, 5, 5, 'piece', { text: 'Grenier' }),
        rect(5, 2, 2, 4, 3, 'piece', { text: 'Grenier' }),
      ],
    },
    feuilles: {
      pages: {
        1: { type: 'plan_etage', niveau: 'Rez' },
        2: { type: 'plan_etage', niveau: '1er au 3e', etagesIdentiques: 3, hauteurEtage: 2.5 },
        3: { type: 'elevation', titre: 'Façade sud' },
        4: { type: 'plan_etage', niveau: 'Sous-sol' },
        5: { type: 'plan_etage', niveau: 'Combles' },
      },
    },
  },
]

const m = maquetteDuJeu(jeu, { hauteurDuDossier: 2.9 })
const rez = m.niveaux.find((x) => x.rang === 0)!.feuille
const bande = (bas: number) => surfaceDe(rez.murs.find((b) => b.bas === bas)!.forme)

describe('la maquette 3D des métrés', () => {
  it('monte chaque plan d’étage à son niveau, l’étage type pour chacun de ses étages', () => {
    expect(m.niveaux.map((x) => [x.nom, x.z])).toEqual([['Rez', 0], ['1er', 2.9], ['2ème', 5.4], ['3ème', 7.9], ['Combles', 10.4]])
    expect(m.niveaux[1].feuille).toBe(m.niveaux[3].feuille)
    expect(m.boite.z1).toBeCloseTo(13.3)
  })

  it('laisse les élévations, et dit pourquoi une feuille d’étage ne monte pas', () => {
    expect(m.niveaux.some((x) => x.feuille.nom === 'Façade sud')).toBe(false)
    expect(m.ecartees).toEqual([{ nom: 'Sous-sol', raison: 'sans échelle' }])
  })

  it('fait des murs l’emprise moins les pièces, cloison comprise', () => {
    // 12 × 9 − (5,7 + 5,4) × 8,4, au-dessus du linteau où rien ne perce.
    expect(bande(LINTEAU)).toBeCloseTo(108 - 11.1 * 8.4, 3)
  })

  it('perce la porte du sol au linteau, la fenêtre de l’allège au linteau', () => {
    const pleins = 108 - 11.1 * 8.4
    // La porte retire 80 cm du mur de 30 cm ; la fenêtre, 1,20 m de la façade de 30 cm.
    expect(bande(0)).toBeCloseTo(pleins - 0.8 * 0.3, 3)
    expect(bande(ALLEGE)).toBeCloseTo(pleins - 0.8 * 0.3 - 1.2 * 0.3, 3)
    const porte = rez.ouvertures.find((o) => o.porte)!
    expect(Math.abs(Math.sin(porte.angle))).toBeCloseTo(1)
  })

  it('ne monte que les formes validées', () => {
    const etageType = m.niveaux.find((x) => x.rang === 1)!.feuille
    expect(etageType.pieces.map((p) => p.nom)).toEqual(['Séjour', 'Chambre'])
    expect(etageType.hauteur).toBe(2.5)
  })

  it('centre chaque feuille sur son emprise, pour que les niveaux se superposent', () => {
    const pts = rez.dalle.flat(2)
    expect(Math.min(...pts.map((p) => p[0])) + Math.max(...pts.map((p) => p[0]))).toBeCloseTo(0)
    expect(Math.min(...pts.map((p) => p[1])) + Math.max(...pts.map((p) => p[1]))).toBeCloseTo(0)
  })

  it('cale les niveaux sur le corps principal : une annexe du rez ne décale pas le rez', () => {
    // Un garage de 5 × 4 accolé à l'est du rez ; les étages n'ont que le bâtiment.
    const avecGarage = maquetteDuJeu([{
      plan: {
        id: 'g', name: 'Jeu', mimeType: 'application/pdf', scalePxPerM: null,
        annotations: [ECHELLE, ...etage(1, [rect(1, 12, 0, 5, 4, 'emprise', { text: 'Garage' })]), ...etage(2)],
      },
      feuilles: { pages: { 1: { type: 'plan_etage', niveau: 'Rez' }, 2: { type: 'plan_etage', niveau: '1er' } } },
    }])
    const [rezG, premier] = avecGarage.niveaux.map((x) => x.feuille.dalle.flat(2))
    const etendue = (pts: Pt[], k: 0 | 1) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))]
    // Le bâtiment du 1er tombe pile sur celui du rez, centré ; le garage déborde à l'est, de 5 m.
    expect(etendue(premier, 0)).toEqual([-6, 6])
    expect(etendue(premier, 1)).toEqual([-4.5, 4.5])
    expect(etendue(rezG, 0)).toEqual([-6, 11])
    expect(etendue(rezG, 1)).toEqual([-4.5, 4.5])
  })

  it('monte à part une annexe dont la lecture donne l’altitude : le dépôt au niveau de la cour', () => {
    // Un dépôt de 5 × 4 accolé à l'est du rez, avec sa pièce et une fenêtre sur sa façade est, posée un peu dehors.
    const depot = [
      rect(1, 12, 0, 5, 4, 'emprise', { text: 'Emprise du dépôt' }),
      rect(1, 12.3, 0.3, 4.4, 3.4, 'piece', { text: 'Dépôt' }),
      repere(1, 17.05, 2, 'fenetre'),
    ]
    const description = 'Annexe d’un niveau (17.94 m²) à toit plat (+2.56). Elle est accolée à la façade nord-est, au niveau de la cour (-0.86).'
    const lecture = {
      niveaux: [{ nom: 'Rez-de-chaussée', altitude: 0, hauteur: 2.9 }],
      ouvertures: [],
      corps: [{ nom: 'Bâtiment principal', description: null }, { nom: 'Dépôt', description }],
    }
    const plan = { id: 'd', name: 'Jeu', mimeType: 'application/pdf', scalePxPerM: null, annotations: [ECHELLE, ...etage(1, depot), ...etage(2)] }
    const feuilles = { pages: { 1: { type: 'plan_etage' as const, niveau: 'Rez' }, 2: { type: 'plan_etage' as const, niveau: '1er' } } }
    const md = maquetteDuJeu([{ plan, feuilles }], { lecture })
    const rezD = md.niveaux.find((x) => x.rang === 0)!.feuille

    expect(altitudesDuCorps({ description })).toEqual({ sol: -0.86, haut: 2.56 })
    expect(rezD.annexes).toHaveLength(1)
    const a = rezD.annexes![0]
    // Son sol 86 cm sous le rez, ses murs jusqu'au toit : 2,56 + 0,86.
    expect([a.nom, a.dz, a.hauteur]).toEqual(['Dépôt', -0.86, 3.42])
    expect(surfaceDe(a.dalle)).toBeCloseTo(20)
    expect(surfaceDe(rezD.dalle)).toBeCloseTo(108)
    expect(a.pieces.map((p) => p.nom)).toEqual(['Dépôt'])
    expect(rezD.pieces.map((p) => p.nom)).toEqual(['Séjour', 'Chambre'])
    // La fenêtre est à lui, sur son allège ; le rez garde sa porte et sa fenêtre.
    expect(a.ouvertures.map((o) => [o.categorie, o.bas, o.haut])).toEqual([['fenetre', ALLEGE, LINTEAU]])
    expect(rezD.ouvertures).toHaveLength(2)
    expect(Math.max(...a.murs.map((b) => b.haut))).toBe(3.42)
    // L'encombrement descend jusqu'au pied de sa dalle.
    expect(md.boite.z0).toBeCloseTo(-0.86)

    // Les altitudes données par la lecture passent avant la description ; sans altitude, l'annexe reste au niveau.
    expect(altitudesDuCorps({ description, altitude: -1, sommet: 2 })).toEqual({ sol: -1, haut: 2 })
    const sans = maquetteDuJeu([{ plan, feuilles }], { lecture: { ...lecture, corps: [lecture.corps[0], { nom: 'Dépôt', description: 'Annexe au nord-est.' }] } })
    expect(sans.niveaux.find((x) => x.rang === 0)!.feuille.annexes).toBeUndefined()
  })

  it('garde la place d’une feuille dessinée au même endroit, et centre celle qui ne l’est pas', () => {
    const mont = (sousSol: PlanAnnotation, premier: PlanAnnotation[]) => maquetteDuJeu([{
      plan: { id: 's', name: 'Jeu', mimeType: 'application/pdf', scalePxPerM: null, annotations: [ECHELLE, ...etage(1), sousSol, ...premier] },
      feuilles: { pages: { 1: { type: 'plan_etage', niveau: 'Rez' }, 2: { type: 'plan_etage', niveau: '1er' }, 3: { type: 'plan_etage', niveau: 'Sous-sol' } } },
    }])
    // Un sous-sol plus long de 4 m vers l'est, dessiné au même endroit : il déborde à l'est, pas des deux côtés.
    const s = mont(rect(3, 0, 0, 16, 9, 'emprise'), [])
    const sous = s.niveaux.find((x) => x.rang === -1)!.feuille.dalle.flat(2)
    expect(Math.min(...sous.map((p) => p[0]))).toBeCloseTo(-6)
    expect(Math.max(...sous.map((p) => p[0]))).toBeCloseTo(10)
    // Un 1er dessiné ailleurs sur sa page : recentré sur le rez.
    const d = mont(rect(3, 0, 0, 12, 9, 'emprise'), [rect(2, 40, 25, 12, 9, 'emprise')])
    const haut = d.niveaux.find((x) => x.rang === 1)!.feuille.dalle.flat(2)
    expect(Math.min(...haut.map((p) => p[0]))).toBeCloseTo(-6)
    expect(Math.min(...haut.map((p) => p[1]))).toBeCloseTo(-4.5)
  })

  it('pose chaque baie à sa hauteur : soupirail sous le plafond, porte-fenêtre depuis le sol, cotes de la lecture', () => {
    const textes = new Map<string, string>()
    const baie = (page: number, x: number, nom: string): PlanAnnotation => {
      const id = `b${n++}`
      textes.set(id, nom)
      return { id, type: 'repere', page, points: [{ x: x * 10, y: 0 }], text: nom, repere: { categorie: 'fenetre', numero: n } }
    }
    const avec = maquetteDuJeu([{
      plan: {
        id: 'h', name: 'Jeu', mimeType: 'application/pdf', scalePxPerM: null,
        annotations: [
          ECHELLE, ...etage(1), ...etage(3),
          baie(1, 3, 'Fenêtre salle de bains'), baie(1, 8, 'Porte-fenêtre séjour'), baie(1, 5, 'Fenêtre chambre, sud'),
          baie(3, 3, 'Soupirail 100×40'), baie(3, 8, 'Fenêtre cave'),
        ],
      },
      feuilles: { pages: { 1: { type: 'plan_etage', niveau: 'Rez' }, 3: { type: 'plan_etage', niveau: 'Sous-sol' } } },
    }], {
      lecture: {
        niveaux: [{ nom: 'Sous-sol 1', altitude: -2.6, hauteur: 2.6 }, { nom: 'Rez-de-chaussée', altitude: 0, hauteur: 3 }],
        ouvertures: [
          { facade: 'sud', niveau: 'Rez-de-chaussée', nombre: 3, genre: 'fenêtre', cotes: '1.00 × 0.70', dansAngle: false },
          { facade: 'sud', niveau: 'Rez-de-chaussée', nombre: 1, genre: 'fenêtre', cotes: '1.20 × 1.30', dansAngle: false },
          { facade: 'Sud', niveau: 'Rez-de-chaussée', nombre: 3, genre: 'fenêtre', cotes: '1.20 × 1.30', dansAngle: false },
          { facade: 'nord', niveau: 'Rez-de-chaussée', nombre: 6, genre: 'fenêtre', cotes: '0.90 × 1.10', dansAngle: false },
          { facade: 'sud', niveau: 'Rez-de-chaussée', nombre: 2, genre: 'porte-fenêtre', cotes: '1.20 × 2.20', dansAngle: false },
          { facade: 'sud', niveau: 'Sous-sol 1', nombre: 4, genre: 'fenêtre', cotes: '0.80 × 0.60', dansAngle: false },
        ],
      },
    })
    const de = (rang: number, texte: string) => avec.niveaux.find((x) => x.rang === rang)!.feuille.ouvertures.find((o) => textes.get(o.id)?.startsWith(texte))!
    // Les hauteurs d'étage des coupes : 2,60 m au sous-sol, 3 m au rez.
    expect(avec.niveaux.map((x) => [x.nom, x.z])).toEqual([['Sous-sol', -2.6], ['Rez', 0]])
    // Au rez, la salle de bains prend la petite fenêtre, 1,00 × 0,70 : haut au linteau, allège à 1,40 m.
    expect(de(0, 'Fenêtre salle')).toMatchObject({ largeur: 1, bas: expect.closeTo(1.4, 6), haut: LINTEAU })
    // La chambre au sud prend la fenêtre la plus fréquente de sa façade, 1,20 × 1,30, sur une allège de 0,90 m.
    expect(de(0, 'Fenêtre chambre')).toMatchObject({ largeur: 1.2, bas: expect.closeTo(0.9, 6), haut: expect.closeTo(2.2, 6) })
    expect(de(0, 'Porte-fenêtre')).toMatchObject({ largeur: 1.2, bas: 0, haut: 2.2 })
    // Au sous-sol (2,40 m sous dalle), le soupirail coté 100×40 se loge sous le plafond ; la fenêtre suit la lecture.
    expect(de(-1, 'Soupirail')).toMatchObject({ largeur: 1, bas: expect.closeTo(1.9, 6), haut: expect.closeTo(2.3, 6) })
    expect(de(-1, 'Fenêtre')).toMatchObject({ largeur: 0.8, bas: expect.closeTo(1.5, 6), haut: LINTEAU })
    // Les murs se montent d'une hauteur de baie à la suivante.
    const coupes = avec.niveaux.find((x) => x.rang === -1)!.feuille.murs.map((b) => b.bas)
    // Porte 0 à 2,10 ; fenêtre 1,50 à 2,10 ; soupirail 1,90 à 2,30 ; plafond à 2,40.
    expect(coupes).toEqual([0, 1.5, 1.9, 2.1, 2.3])
  })

  it('déduit l’emprise des pièces quand le plan n’en a pas', () => {
    const combles = m.niveaux.find((x) => x.nom === 'Combles')!.feuille
    // La pièce de 4 × 3 élargie de 15 cm de chaque côté : un mur de 4,3 × 3,3 − 12 m².
    expect(surfaceDe(combles.murs[0].forme)).toBeCloseTo(4.3 * 3.3 - 12, 3)
    expect(combles.pieces[0].surface).toBeCloseTo(12)
  })

  it('range un plan d’étage sans niveau lisible au-dessus des autres', () => {
    const seul = maquetteDuJeu([{
      plan: { id: 'q', name: 'Étage type', mimeType: 'image/png', scalePxPerM: 10, annotations: etage(1) },
      feuilles: { pages: { 1: { type: 'plan_etage', niveau: 'Étage type', etagesIdentiques: 2 } } },
    }])
    expect(seul.niveaux.map((x) => x.nom)).toEqual(['Rez', '1er'])
  })
})

describe('les caves, les espaces sans pièce et la faïence en 3D', () => {
  /** Un point dans une forme de la maquette, trous exclus. */
  const dedans = (p: Pt, forme: Pt[][][]) => forme.some((poly) => {
    const dansAnneau = (r: Pt[]) => {
      let c = false
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c
      }
      return c
    }
    return dansAnneau(poly[0]) && !poly.slice(1).some(dansAnneau)
  })
  const sousSol = (annotations: PlanAnnotation[]) => maquetteDuJeu([{
    plan: { id: 'c', name: 'Sous-sol', mimeType: 'application/pdf', scalePxPerM: null, annotations: [ECHELLE, ...annotations] },
    feuilles: { pages: { 1: { type: 'plan_etage', niveau: 'Sous-sol' } } },
  }], { hauteurDuDossier: 2.9 }).niveaux[0].feuille
  // Les coordonnées de la maquette sont centrées sur l'emprise, de 10 × 6 m : un point du plan s'y décale de (−5, −3).
  const ici = (x: number, y: number): Pt => [x - 5, y - 3]

  /**
   * Un sous-sol de 10 × 6 m aux murs de 30 cm : trois caves tracées bord à
   * bord, ouvertes sur un dégagement par leur porte ; une salle de bains et
   * sa porte ; un local, et à côté un palier qu'on n'a pas tracé.
   */
  const caves = sousSol([
    rect(1, 0, 0, 10, 6, 'emprise'),
    rect(1, 0.3, 0.3, 2, 2.5, 'piece', { text: 'Cave 1' }),
    rect(1, 2.3, 0.3, 2, 2.5, 'piece', { text: 'Cave 2' }),
    rect(1, 4.3, 0.3, 2, 2.5, 'piece', { text: 'Cave 3' }),
    rect(1, 0.3, 2.8, 6, 2.9, 'piece', { text: 'Dégagement des caves' }),
    rect(1, 6.6, 0.3, 3.1, 2.5, 'piece', { text: 'Salle de bains' }),
    rect(1, 6.6, 3.1, 1.1, 2.6, 'piece', { text: 'Local' }),
    repere(1, 1.3, 2.8, 'porte_interieure'),
    repere(1, 3.3, 2.8, 'porte_interieure'),
    repere(1, 5.3, 2.8, 'porte_interieure'),
    repere(1, 8.15, 2.95, 'porte_interieure'),
  ])

  it('ferme les caves tracées bord à bord par des cloisons de caves, percées de leurs portes', () => {
    const cloisons = caves.cloisons!
    expect(cloisons.length).toBeGreaterThan(0)
    const pleine = cloisons.find((b) => b.bas === 0)!
    // Entre deux caves, et entre une cave et le dégagement : une cloison de cave, pas un mur.
    expect(dedans(ici(2.3, 1.5), pleine.forme as Pt[][][])).toBe(true)
    expect(dedans(ici(2, 2.8), pleine.forme as Pt[][][])).toBe(true)
    expect(caves.murs.some((b) => dedans(ici(2.3, 1.5), b.forme as Pt[][][]))).toBe(false)
    // La porte de la cave 1 la perce jusqu'au linteau.
    expect(dedans(ici(1.3, 2.8), pleine.forme as Pt[][][])).toBe(false)
  })

  it('laisse un palier qu’on n’a pas tracé en sol à vérifier, bordé d’un mur mince, plutôt qu’en bloc plein', () => {
    expect(caves.vides).toHaveLength(1)
    const [vide] = caves.vides!
    expect(vide.surface).toBeGreaterThan(4)
    expect(dedans(ici(8.7, 4.4), vide.forme as Pt[][][])).toBe(true)
    expect(caves.murs.some((b) => dedans(ici(8.7, 4.4), b.forme as Pt[][][]))).toBe(false)
    // Les vrais murs, eux, restent : le mur de 30 cm entre la salle de bains et le local.
    expect(caves.murs.some((b) => dedans(ici(7, 2.95), b.forme as Pt[][][]))).toBe(true)
    // Un étage entièrement tracé n'en a aucun.
    expect(rez.vides).toBeUndefined()
  })

  it('pose la faïence contre les murs de la salle de bains, jusqu’à 2,10 m, sa porte retirée', () => {
    const [f] = caves.faiences!
    expect(f).toMatchObject({ nom: 'Salle de bains', libelle: 'Faïence', bas: 0, haut: 2.1 })
    expect(f.surface).toBeCloseTo(2 * (3.1 + 2.5) * 2.1 - 0.8 * 2.1, 6)
    expect(f.bandes.length).toBeGreaterThan(0)
    expect(Math.max(...f.bandes.map((b) => b.haut))).toBe(2.1)
    expect(caves.pieces.find((p) => p.nom === 'Salle de bains')!.faience).toMatchObject({ libelle: 'Faïence', haut: 2.1 })
    expect(caves.pieces.find((p) => p.nom === 'Local')!.faience).toBeUndefined()
  })

  it('ne cloisonne une cuisine ouverte sur le séjour que s’il y a une porte entre eux', () => {
    const ouverte = (avecPorte: boolean) => sousSol([
      rect(1, 0, 0, 10, 6, 'emprise'),
      rect(1, 0.3, 0.3, 4, 5.4, 'piece', { text: 'Cuisine' }),
      rect(1, 4.3, 0.3, 5.4, 5.4, 'piece', { text: 'Séjour' }),
      ...(avecPorte ? [repere(1, 4.3, 3, 'porte_interieure')] : []),
    ])
    const sansPorte = ouverte(false)
    expect(sansPorte.murs.some((b) => dedans(ici(4.3, 1.5), b.forme as Pt[][][]))).toBe(false)
    expect(sansPorte.cloisons).toBeUndefined()
    // Avec une porte, une cloison légère monte avec les murs.
    expect(ouverte(true).murs.some((b) => dedans(ici(4.3, 1.5), b.forme as Pt[][][]))).toBe(true)
  })
})
