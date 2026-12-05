/**
 * Démarrer un diagnostic depuis un fichier : ce qui reste de la lecture une
 * fois relue, et sa conversion en relevés.
 *
 * Les relevés se construisent exactement comme dans l'éditeur (voir
 * DiagnosticDetail, addItem) : l'article dans son étape donne l'ouvrage, la
 * fiche du bâtiment donne la quantité, l'état donne le coût, les travaux et la
 * priorité. Un élément sans état reste « non évalué » : ni coût ni priorité
 * tant que le diagnostiqueur ne l'a pas vu.
 */
import type { ApiBaseCfc, ApiDiagnosticItem, ApiProject, BatimentLu, ElementState, EnergieLue, ModeMesureCecb, VarianteCecbLue } from './api-types'
import { ouvrageDeLArticle, type OuvrageSaisi } from './base-cfc/pont'
import { quantiteALAjout } from './base-cfc/quantite-comptee'
import type { Comptages } from './base-cfc/comptages'
import { donneesDuBatiment } from './base-cfc/batiment'
import { localisationDeLaZone } from './base-cfc/catalogue'
import { computeCost, computeCostFromPrice, etatChiffre, workForState, STATE_PRIORITY } from './diagnostic-auto'
import type { ChampsDesPlans } from './demarrage-plans'

export type SourceImport = 'document' | 'cecb'

/**
 * Ce qu'il faut savoir des valeurs publiques, dit au moment du choix et
 * redit à l'étape des surfaces : les registres donnent un ordre de grandeur,
 * pas une mesure, et tous les métrés du dossier en découlent.
 */
export const AVERTISSEMENT_VALEURS_PUBLIQUES =
  'Les valeurs publiques sont des estimations (périmètre déduit de l’emprise, hauteur d’étage et vitrages par défaut) : les métrés qui en découlent sont approximatifs. Vérifiez-les ou remplacez-les par vos mesures.'

/** Un départ depuis des plans : les mesures retenues, et les fichiers à ranger dans le dossier une fois créé. */
export interface PlansRetenus {
  fichiers: File[]
  champs: ChampsDesPlans
  /** Les éléments comptés sur les plans et relus : portes, fenêtres, balcons… */
  comptages: Comptages
}

/** Un relevé retenu à la relecture. */
export interface ReleveRetenu {
  articleId: string
  etapeNumero: number
  etat: ElementState | null
  remarque: string | null
  annee: number | null
  /** Libellé d'origine, gardé en note pour retrouver la source. */
  source: string
  /** Rapport de conseil CECB Plus : la mesure de la variante dont vient le relevé. */
  mesureId?: string
  /** Comment la mesure entre au diagnostic (voir ModeMesureCecb). */
  mode?: ModeMesureCecb
  /** Quantité du rapport, gardée si elle est dans l'unité de l'article. */
  quantite?: number | null
  unite?: 'm2' | 'ml' | 'pce' | null
}

/**
 * Une variante du rapport de conseil que le diagnostiqueur n'a pas retenue :
 * elle devient une variante Diagly, qui ne porte que ses écarts avec la
 * variante retenue.
 */
export interface VarianteAImporter {
  code: string
  nom: string
  description: string | null
  /** Ses mesures, celles qu'elle reprend comprises, relues comme les relevés. */
  mesures: ReleveRetenu[]
}

/** Le rapport de conseil : la variante retenue et ce qu'on garde des autres. */
export interface ConseilCecb {
  retenue: { code: string; nom: string }
  variantes: VarianteCecbLue[]
  aCreer: VarianteAImporter[]
  remarques: string[]
}

/** Ce que la relecture transmet à l'assistant de création. */
export interface ImportPret {
  source: SourceImport | 'plans'
  fichier: string
  batiment: BatimentLu
  energie: EnergieLue | null
  mesures: { label: string; priorite: string | null }[]
  confiance: 'high' | 'medium' | 'low' | null
  releves: ReleveRetenu[]
  /** Seulement pour un départ depuis des plans. */
  plans?: PlansRetenus
  /** Les entrées d'un certificat qui liste plusieurs EGID : un bâtiment, plusieurs entrées. */
  entrees?: { egid: string | null; adresse: string | null }[]
  /** Seulement pour un rapport de conseil CECB Plus. */
  conseil?: ConseilCecb
}

/**
 * Les codes d'une variante et de celles qu'elle reprend, de la première à
 * elle : C reprend B qui reprend A donne A, B, C.
 */
export function chaineDeVariantes(variantes: { code: string; reprend: string | null }[], code: string): string[] {
  const chaine: string[] = []
  let v = variantes.find((x) => x.code === code)
  while (v && !chaine.includes(v.code)) {
    chaine.unshift(v.code)
    v = v.reprend ? variantes.find((x) => x.code === v!.reprend) : undefined
  }
  return chaine
}

/** La classe d'une étiquette, réduite à sa lettre (« Classe E » → « E »). */
export const lettreDeClasse = (v: string | null | undefined) => {
  const m = (v ?? '').toUpperCase().match(/[A-G]/)
  return m ? m[0] : null
}

/** Les champs du dossier que porte un certificat (création du projet). */
export function champsEnergie(imp: ImportPret) {
  const e = imp.energie
  if (!e) return {}
  const date = e.dateCertificat && !Number.isNaN(new Date(e.dateCertificat).getTime()) ? new Date(e.dateCertificat).toISOString() : undefined
  return {
    sre: e.sre ?? undefined,
    energyConsumptionHeat: e.consumptionHeat ?? undefined,
    energyConsumptionElec: e.consumptionElec ?? undefined,
    energyAgent: e.energyAgent?.slice(0, 120) || undefined,
    energyClassEnvelope: lettreDeClasse(e.classEnvelope) ?? undefined,
    energyClassGlobal: lettreDeClasse(e.classGlobal) ?? undefined,
    energyRefYear: e.refYear ?? undefined,
    energySource: 'Certificat énergétique (import)',
    energyCertDate: date,
    energyData: {
      measures: imp.mesures.map((m) => ({ label: m.label, priority: m.priorite ?? undefined })),
      confidence: imp.confiance,
      // Le rapport de conseil : ses variantes telles qu'il les chiffre, et celle retenue.
      ...(imp.conseil ? {
        conseil: {
          varianteRetenue: imp.conseil.retenue.code,
          variantes: imp.conseil.variantes.map((v) => ({
            code: v.code, nom: v.nom, reprend: v.reprend, cout: v.cout, subventions: v.subventions,
            classeEnveloppe: v.classeEnveloppe, classeGlobale: v.classeGlobale, classeCo2: v.classeCo2,
          })),
          remarques: imp.conseil.remarques,
        },
      } : {}),
    },
  }
}

/** « m² » ou « m2 » → m2 : pour comparer l'unité du rapport à celle de l'article. */
const uniteNormee = (u: string | null | undefined) => {
  const v = (u ?? '').toLowerCase().replace('²', '2').replace(/\s/g, '')
  return v === 'm2' ? 'm2' : v === 'ml' || v === 'm' ? 'ml' : v === 'pce' ? 'pce' : null
}

/** L'article propose-t-il une amélioration (isolation, raccordement au CAD) ? */
export const aUneAmelioration = (o: Pick<OuvrageSaisi, 'workImprovement'> | null | undefined) => {
  const t = (o?.workImprovement ?? '').trim()
  return !!t && !/^n[ée]ant\.?$/i.test(t)
}

const GRAVITE: Record<ElementState, number> = { TRES_BON: 0, BON: 1, MOYEN: 2, MAUVAIS: 3 }
const ORDRE_MODE: Record<ModeMesureCecb, number> = { AMELIORATION: 0, REMPLACEMENT: 1, MAUVAIS: 2 }

/**
 * Les relevés retenus, regroupés par article dans son étape : le document
 * peut en parler deux fois, les remarques se cumulent. Pour un rapport de
 * conseil, deux parties d'un même élément (fenêtres d'origine, fenêtres
 * récentes) font un seul relevé : l'état le plus dégradé, les quantités
 * additionnées, et la note qui dit le partage.
 */
function regrouper(releves: ReleveRetenu[]) {
  const parCle = new Map<string, { r: ReleveRetenu; notes: string[]; mesureIds: string[] }>()
  for (const r of releves) {
    const cle = `${r.articleId}@${r.etapeNumero}`
    const note = [r.source && `« ${r.source} »`, r.quantite != null && r.unite ? `${r.quantite} ${r.unite === 'm2' ? 'm²' : r.unite}` : null, r.remarque]
      .filter(Boolean).join(' : ')
    const deja = parCle.get(cle)
    if (!deja) { parCle.set(cle, { r: { ...r }, notes: note ? [note] : [], mesureIds: r.mesureId ? [r.mesureId] : [] }); continue }
    if (note) deja.notes.push(note)
    if (r.mesureId) deja.mesureIds.push(r.mesureId)
    const d = deja.r
    if (r.etat && (!d.etat || GRAVITE[r.etat] > GRAVITE[d.etat])) d.etat = r.etat
    if (r.mode && (!d.mode || ORDRE_MODE[r.mode] > ORDRE_MODE[d.mode])) d.mode = r.mode
    d.quantite = d.quantite != null && r.quantite != null && d.unite === r.unite ? d.quantite + r.quantite : null
  }
  return [...parCle.values()]
}

/**
 * L'ouvrage d'une mesure CECB, chiffré comme dans l'éditeur.
 *   - MAUVAIS : l'état mauvais de l'article ;
 *   - REMPLACEMENT : l'état constaté reste, travaux et prix sont ceux de
 *     l'état mauvais (« remplacer quand même », en réparation) ;
 *   - AMELIORATION : l'état constaté et sa réparation, plus l'amélioration de
 *     l'article, qui rend cette réparation inutile.
 * La quantité du rapport passe avant celle déduite du bâtiment quand elle est
 * dans l'unité de l'article : c'est une mesure, pas une estimation.
 */
function chiffrerMesure(r: ReleveRetenu, catalog: OuvrageSaisi, quantiteDuBatiment: number | null | undefined) {
  // Une amélioration que l'article ne propose pas se chiffre en remplacement.
  const mode = r.mode === 'AMELIORATION' && !aUneAmelioration(catalog) ? 'REMPLACEMENT' : r.mode
  const amelioration = mode === 'AMELIORATION'
  const state: ElementState | null = mode === 'MAUVAIS' ? 'MAUVAIS' : (r.etat === 'MAUVAIS' && mode === 'REMPLACEMENT' ? 'MAUVAIS' : r.etat)
  const remplacement = mode === 'REMPLACEMENT' && state !== 'MAUVAIS' && state != null
  const duRapport = r.quantite != null && r.quantite > 0 && uniteNormee(r.unite) === uniteNormee(catalog.uniteRemplacement)
  const quantity = duRapport ? r.quantite! : quantiteDuBatiment
  const chiffre = etatChiffre({ state, remplacement })
  return {
    state, remplacement, quantity, duRapport,
    cost: chiffre ? computeCost(catalog, chiffre, quantity) : undefined,
    work: chiffre ? workForState(catalog, chiffre) : null,
    improvement: amelioration ? catalog.workImprovement : null,
    improvementCost: amelioration ? computeCostFromPrice(catalog.priceImprovement, quantity) : undefined,
  }
}

/** Un relevé prêt à créer, et les mesures du rapport de conseil qu'il porte. */
export interface ReleveACreer {
  item: Partial<ApiDiagnosticItem>
  mesureIds: string[]
  /** L'amélioration retenue rend la réparation de ce même relevé inutile. */
  ameliore: boolean
}

/**
 * Les relevés à créer. Un même article dans la même étape ne fait qu'un relevé :
 * le document peut en parler deux fois, les remarques se cumulent.
 */
export function relevesPourLeDiagnostic(imp: ImportPret, base: ApiBaseCfc, projet: ApiProject): Partial<ApiDiagnosticItem>[] {
  return relevesACreer(imp, base, projet).map((r) => r.item)
}

export function relevesACreer(imp: ImportPret, base: ApiBaseCfc, projet: ApiProject): ReleveACreer[] {
  const batiment = donneesDuBatiment(projet)
  const origine = imp.conseil
    ? `Variante ${imp.conseil.retenue.code} du rapport de conseil CECB « ${imp.fichier} », à vérifier sur place.`
    : imp.source === 'cecb' ? `Mesure du certificat énergétique « ${imp.fichier} », à vérifier sur place.` : `Repris de « ${imp.fichier} ».`
  const resultat: ReleveACreer[] = []
  // Les relevés déjà construits, pour qu'un deuxième type d'une catégorie
  // comptée arrive sans quantité, comme dans l'éditeur (quantite-comptee.ts).
  const construits: { id: string; articleId: string; cfcLabel: string; unites?: number | null; rang: number }[] = []
  for (const { r, notes, mesureIds } of regrouper(imp.releves)) {
    const article = base.articles.find((a) => a.id === r.articleId)
    if (!article) continue
    const etape = base.etapes.find((e) => e.numero === r.etapeNumero)
    const catalog = ouvrageDeLArticle(article, r.etapeNumero)
    const { quantity: duBatiment, aFixer } = quantiteALAjout(catalog, batiment, construits, base.articles)
    for (const f of aFixer) {
      const deja = construits.find((c) => c.id === f.id)
      if (deja) { deja.unites = f.unites; resultat[deja.rang].item.unites = f.unites }
    }
    construits.push({ id: `import-${resultat.length}`, articleId: catalog.articleId, cfcLabel: catalog.description, rang: resultat.length })

    let item: Partial<ApiDiagnosticItem>
    let ameliore = false
    if (r.mode) {
      const c = chiffrerMesure(r, catalog, duBatiment)
      ameliore = !!c.improvement
      item = {
        state: c.state, priority: c.state ? STATE_PRIORITY[c.state] : null,
        remplacement: c.remplacement,
        works: c.work && c.work !== 'Néant' ? [c.work] : [],
        area: c.quantity && c.quantity > 0 ? c.quantity : null,
        quantityManual: c.duRapport,
        estimatedCost: (c.cost ?? undefined) as unknown as string | undefined,
        improvement: c.improvement,
        improvementCost: (c.improvementCost ?? null) as unknown as string | null,
      }
    } else {
      const state = r.etat
      const cost = state ? computeCost(catalog, state, duBatiment) : undefined
      const work = state ? workForState(catalog, state) : null
      item = {
        state: state ?? null,
        priority: state ? STATE_PRIORITY[state] : null,
        works: work && work !== 'Néant' ? [work] : [],
        area: duBatiment && duBatiment > 0 ? duBatiment : null,
        estimatedCost: (cost ?? undefined) as unknown as string | undefined,
      }
    }
    resultat.push({
      mesureIds, ameliore,
      item: {
        cfcCode: catalog.cfcCode,
        cfcLabel: catalog.description,
        articleId: catalog.articleId,
        etapeNumero: r.etapeNumero,
        localisation: etape ? localisationDeLaZone(etape.zone) : null,
        photos: [],
        sharePct: null,
        unit: catalog.unit,
        // Le serveur borne l'année (1500 à 2100) et ne prend pas null : on omet.
        yearInstalled: r.annee && r.annee >= 1500 && r.annee <= 2100 ? r.annee : undefined,
        notes: [...notes, origine].join('\n'),
        ...item,
      },
    })
  }
  return resultat
}

/** Une ligne de variante Diagly, au format de l'API. */
export interface LigneDeVarianteACreer {
  replacesItemId: string | null
  catalogItemId: null
  state: ElementState | null
  cfcCode: string
  label: string
  unit: string | null
  area: number | null
  amount: number
  costManual: true
  note: string | null
}

/**
 * Les lignes d'une variante CECB non retenue, face aux relevés créés pour la
 * variante retenue.
 *
 *   variante Diagly = devis de base − ouvrages remplacés + lignes
 *
 * Une mesure que la variante retenue a déjà, au même article, ne change rien.
 * Une mesure nouvelle s'ajoute ; si l'article est déjà relevé (une partie des
 * fenêtres d'un côté, toutes de l'autre), la ligne remplace le relevé. Une
 * mesure de la variante retenue que celle-ci n'a pas est retirée (montant 0).
 *
 * Les lignes pointent la base v6 par leur CFC, pas l'ancien catalogue : leur
 * montant est donc chiffré ici, une fois, et figé (« repris à la main »).
 */
export function lignesDeLaVariante(
  v: VarianteAImporter, retenues: ReleveRetenu[], crees: { item: Partial<ApiDiagnosticItem> & { id: string }; mesureIds: string[] }[],
  base: ApiBaseCfc, projet: ApiProject, fichier: string,
): LigneDeVarianteACreer[] {
  const batiment = donneesDuBatiment(projet)
  const cle = (r: { articleId?: string | null; etapeNumero?: number | null }) => `${r.articleId}@${r.etapeNumero}`
  const signature = (rs: ReleveRetenu[]) => rs.map((r) => `${r.mesureId ?? r.source}|${r.mode}|${r.etat}|${r.quantite}`).sort().join(';')
  const retenuesParCle = new Map<string, ReleveRetenu[]>()
  for (const r of retenues) retenuesParCle.set(cle(r), [...(retenuesParCle.get(cle(r)) ?? []), r])
  const creeDe = (k: string) => crees.find((c) => cle(c.item) === k)?.item ?? null

  const lignes: LigneDeVarianteACreer[] = []
  const vues = new Set<string>()
  for (const groupe of regrouper(v.mesures)) {
    const k = cle(groupe.r)
    vues.add(k)
    const memes = retenuesParCle.get(k)
    const siennes = v.mesures.filter((m) => cle(m) === k)
    if (memes && signature(memes) === signature(siennes)) continue
    const article = base.articles.find((a) => a.id === groupe.r.articleId)
    if (!article) continue
    const catalog = ouvrageDeLArticle(article, groupe.r.etapeNumero)
    const { quantity: duBatiment } = quantiteALAjout(catalog, batiment, [], base.articles)
    const c = chiffrerMesure(groupe.r, catalog, duBatiment)
    const remplace = creeDe(k)
    lignes.push({
      replacesItemId: remplace?.id ?? null,
      catalogItemId: null,
      state: c.state,
      cfcCode: catalog.cfcCode,
      label: c.improvement ? `${catalog.description} : ${c.improvement}`.slice(0, 255) : catalog.description,
      unit: catalog.uniteRemplacement,
      area: c.quantity && c.quantity > 0 ? c.quantity : null,
      amount: Math.max(0, (c.cost ?? 0) + (c.improvementCost ?? 0)),
      costManual: true,
      note: [`Variante ${v.code} du rapport de conseil CECB « ${fichier} ».`, ...groupe.notes].join('\n').slice(0, 2000),
    })
  }
  // Ce que la variante retenue fait et que celle-ci ne fait pas.
  for (const [k] of retenuesParCle) {
    if (vues.has(k)) continue
    const remplace = creeDe(k)
    if (!remplace) continue
    lignes.push({
      replacesItemId: remplace.id,
      catalogItemId: null,
      state: null,
      cfcCode: remplace.cfcCode ?? 'N/A',
      label: `Sans : ${remplace.cfcLabel ?? ''}`.slice(0, 255),
      unit: remplace.unit ?? null,
      area: null,
      amount: 0,
      costManual: true,
      note: `La variante ${v.code} du rapport de conseil ne prévoit pas ces travaux.`,
    })
  }
  return lignes
}
