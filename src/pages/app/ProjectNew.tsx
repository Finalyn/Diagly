import { Fragment, lazy, Suspense, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, Loader2, AlertCircle, AlertTriangle, Plus, X } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from '@/components/ui'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { AddressAutocomplete, type AddressSelection } from '@/components/AddressAutocomplete'
import { fetchRegistryInfo, type EntreeRegistre } from '@/lib/geoadmin'
import { cumulerLesBatiments } from '@/lib/base-cfc/batiments'
import { ChoixDepart, ImportFichier, type Depart } from '@/components/demarrage/Demarrage'
import { ImportPlans } from '@/components/demarrage/ImportPlans'
import { AVERTISSEMENT_VALEURS_PUBLIQUES, champsEnergie, relevesPourLeDiagnostic, type ImportPret } from '@/lib/demarrage'

// Leaflet et sa feuille de style pesent : la carte ne se charge qu'une fois une
// adresse saisie, pas a l'ouverture du formulaire.
const ProjectMap = lazy(() => import('@/components/ProjectMap').then((m) => ({ default: m.ProjectMap })))
import { computeProjectMetrics, perimeterWarning } from '@/lib/formulas'
import { buildingTypeLabels, type BuildingType } from '@/data/mock'
import { cn } from '@/lib/utils'
import { api, ApiError } from '@/lib/api'
import type { AggregationMode, ApiBatiment, ApiProject, DimensionSuivie, LicenceDuCompte, RoofType, SourcesDimensions } from '@/lib/api-types'
import { CLE_LICENCE, estLicenceEpuisee, libelleDuSolde, useLicence } from '@/lib/licence'
import { useVisite } from '@/stores/visite'
import { PlusDeDiagnostic } from '@/components/licence/PlusDeDiagnostic'

const buildingTypeOrder: BuildingType[] = ['LOGEMENT', 'VILLA', 'CHALET', 'SCOLAIRE', 'BUREAU', 'ADMINISTRATIF', 'INDUSTRIEL', 'HOTEL', 'COMMERCIAL', 'AUTRE']

const CANTONS = ['VD', 'GE', 'FR', 'NE', 'VS', 'BE', 'JU', 'ZH', 'LU', 'TI', 'SG', 'AG', 'GR', 'BL', 'BS', 'SO', 'TG', 'SZ', 'ZG', 'SH', 'AR', 'AI', 'NW', 'OW', 'UR', 'GL']

// Types d'habitation : seuls eux ont un « nombre d'appartements ».
const RESIDENTIAL: BuildingType[] = ['LOGEMENT', 'VILLA', 'CHALET']
const isResidential = (t: BuildingType) => RESIDENTIAL.includes(t)

// Bâtiment supplémentaire ajouté sur la même fiche (rempli auto depuis l'adresse).
interface ExtraBuilding {
  address: string
  postalCode: string
  city: string
  canton: string
  parcelNumber: string
  buildingType: BuildingType
  yearBuilt: Num
  renovationYear: Num
  nbApartments: Num
  nbFloors: Num
  builtArea: Num
  perimeter: Num
  floorArea: Num
  terrainArea: Num
}

const emptyBuilding = (): ExtraBuilding => ({
  address: '', postalCode: '', city: '', canton: 'VD', parcelNumber: '', buildingType: 'LOGEMENT',
  yearBuilt: '', renovationYear: '', nbApartments: '', nbFloors: '', builtArea: '', perimeter: '', floorArea: '', terrainArea: '',
})

type Num = number | ''

interface FormState {
  name: string
  address: string
  postalCode: string
  city: string
  canton: string
  buildingType: BuildingType
  roofType: '' | RoofType
  parcelNumber: string
  yearBuilt: Num
  renovationYear: Num
  nbApartments: Num
  nbFloors: Num
  floorHeight: Num
  nbStaircases: Num
  honoraryPct: Num
  reservePct: Num
  windowPct: number
  floorArea: Num
  builtArea: Num
  perimeter: Num
  /** Surface de façade relevée : repli du calcul par le périmètre (voir base-cfc/batiment.ts). */
  facadeArea: Num
  terrainArea: Num
}

/**
 * D'où vient la valeur d'un champ. Les mesures lues sur les plans ne se
 * laissent pas remplacer par les registres ; celles des registres et les
 * valeurs par défaut sont signalées, parce que les métrés en découlent. Une
 * saisie efface la provenance : la valeur est alors celle du diagnostiqueur.
 */
type Origine = 'plans' | 'registre' | 'defaut'

/**
 * Les sources des dimensions, telles que le formulaire les a connues : lues
 * sur les plans, reprises du registre, ou laissées par défaut. Une valeur
 * saisie à la main n'a pas d'origine ici et passe en « saisi au dossier ».
 */
function sourcesALaCreation(origines: Partial<Record<string, Origine>>, form: Record<string, unknown>): SourcesDimensions | undefined {
  const suivies: DimensionSuivie[] = ['floorArea', 'builtArea', 'facadeArea', 'perimeter', 'nbFloors', 'floorHeight', 'windowPct', 'nbApartments', 'nbStaircases']
  const sources: SourcesDimensions = {}
  for (const champ of suivies) {
    const v = form[champ]
    if (v === '' || v == null) continue
    const o = origines[champ]
    sources[champ] = { source: o === 'plans' ? 'plans' : o === 'registre' ? 'registre' : o === 'defaut' ? 'defaut' : 'saisie' }
  }
  return Object.keys(sources).length ? sources : undefined
}

/**
 * Les entrées d'un bâtiment saisi avec plusieurs adresses.
 *
 * La première est celle de la fiche, avec ses dimensions ; les suivantes sont
 * les adresses ajoutées. Quand le registre a déjà donné les entrées, on les
 * garde et on y ajoute celles qu'il ne connaissait pas.
 */
function entreesALaCreation(
  duRegistre: ApiBatiment[] | undefined,
  form: FormState,
  ajoutees: ExtraBuilding[],
): ApiBatiment[] {
  const nombre = (v: Num) => (v === '' ? null : v)
  const premiere: ApiBatiment = {
    id: 'b-1',
    adresse: form.address || null,
    floorArea: nombre(form.floorArea),
    builtArea: nombre(form.builtArea),
    nbFloors: nombre(form.nbFloors),
    nbApartments: nombre(form.nbApartments),
    nbStaircases: nombre(form.nbStaircases) ?? 1,
    yearBuilt: nombre(form.yearBuilt),
  }
  const base = duRegistre && duRegistre.length > 0 ? duRegistre : [premiere]
  const connues = new Set(base.map((b) => (b.adresse ?? '').trim().toLowerCase()))
  const autres = ajoutees
    .filter((b) => !connues.has(b.address.trim().toLowerCase()))
    .map((b, i): ApiBatiment => ({
      id: `b-${base.length + i + 1}`,
      adresse: b.address,
      floorArea: nombre(b.floorArea),
      builtArea: nombre(b.builtArea),
      nbFloors: nombre(b.nbFloors),
      nbApartments: nombre(b.nbApartments),
      nbStaircases: 1,
      yearBuilt: nombre(b.yearBuilt),
    }))
  return [...base, ...autres]
}

/**
 * Les entrées du registre, en bâtiments du dossier.
 *
 * Le dossier recalcule plancher, emprise, logements, cages et étages depuis ses
 * bâtiments (lib/base-cfc/batiments.ts). On ne les envoie donc que si la fiche
 * porte encore leur cumul : une valeur lue sur les plans ou corrigée à la main
 * passe avant, et les bâtiments l'écraseraient sans le dire.
 */
function batimentsALaCreation(liste: EntreeRegistre[] | undefined, form: FormState): ApiBatiment[] | undefined {
  if (!liste || liste.length < 2) return undefined
  const batiments: ApiBatiment[] = liste.map((e, i) => ({
    id: `b-${e.egid ?? i}`,
    adresse: e.adresse ?? null,
    egid: e.egid ?? null,
    floorArea: e.floorArea ?? null,
    builtArea: e.builtArea ?? null,
    nbFloors: e.nbFloors ?? null,
    nbApartments: e.nbApartments ?? null,
    nbStaircases: 1,
    yearBuilt: e.yearBuilt ?? null,
  }))
  const c = cumulerLesBatiments(batiments)
  const pareil = (a: number | null, b: Num) => (a || 0) === (b === '' ? 0 : b)
  const intact = pareil(c.floorArea, form.floorArea) && pareil(c.builtArea, form.builtArea)
    && pareil(c.nbApartments, form.nbApartments) && pareil(c.nbStaircases, form.nbStaircases)
    && pareil(c.nbFloors, form.nbFloors)
  return intact ? batiments : undefined
}

/** Les champs des métrés dont une valeur des registres déclenche l'avertissement. */
const CHAMPS_DES_METRES: { key: keyof FormState; label: string }[] = [
  { key: 'builtArea', label: 'surface bâtie' },
  { key: 'perimeter', label: 'périmètre' },
  { key: 'floorArea', label: 'surface de plancher' },
  { key: 'nbFloors', label: 'étages' },
]

function Provenance({ origine }: { origine?: Origine }) {
  if (!origine) return null
  const style = {
    plans: 'bg-[#0167EA]/10 text-[#0167EA]',
    registre: 'bg-amber-100 text-amber-800',
    defaut: 'bg-neutral-900/[0.05] text-muted-foreground',
  }[origine]
  const libelle = { plans: 'plans', registre: 'registre', defaut: 'par défaut' }[origine]
  return <span className={cn('ml-1.5 rounded-full px-1.5 py-px align-middle text-[10px] font-medium', style)}>{libelle}</span>
}

// Champs requis par étape : c'est ce qui déclenche la notification avant de passer à la suite.
const REQUIRED: Record<number, { key: keyof FormState; label: string }[]> = {
  1: [
    { key: 'name', label: 'Nom du diagnostic' },
    { key: 'address', label: 'Adresse' },
    { key: 'postalCode', label: 'Code postal' },
    { key: 'city', label: 'Ville' },
    { key: 'canton', label: 'Canton' },
    { key: 'yearBuilt', label: 'Année de construction' },
    { key: 'nbApartments', label: "Nombre d'appartements" },
    { key: 'nbFloors', label: "Nombre d'étages" },
  ],
  2: [
    { key: 'floorArea', label: 'Surface de plancher' },
    { key: 'builtArea', label: 'Surface bâtie' },
    { key: 'perimeter', label: 'Périmètre' },
  ],
}

/**
 * Champs facultatifs dont l'absence se confirme avant de passer à la suite.
 *
 * Ils ne bloquent pas : ils changent ce que Diagly peut calculer. Sans année
 * de rénovation, l'âge des ouvrages est celui du bâtiment d'origine ; sans
 * type de toiture, la surface de toiture n'est pas présumée. Mieux vaut
 * demander une fois que livrer un diagnostic bâti sur un oubli.
 */
const FACULTATIFS: Record<number, { key: keyof FormState; label: string; pourquoi: string }[]> = {
  1: [
    { key: 'renovationYear', label: 'Année de rénovation', pourquoi: 'sans elle, les ouvrages sont vieillis depuis la construction' },
    { key: 'roofType', label: 'Type de toiture', pourquoi: 'sans lui, la surface de toiture n’est pas présumée' },
  ],
  2: [
    { key: 'terrainArea', label: 'Surface du terrain', pourquoi: 'elle sert aux aménagements extérieurs' },
  ],
}

const isEmpty = (v: unknown) => v === '' || v === null || v === undefined

/**
 * La création d'un diagnostic, derrière la licence du compte.
 *
 * Créer un diagnostic en utilise un (server/src/lib/licence.ts). Un compte qui
 * n'en a plus le lit ici, avant de remplir quoi que ce soit, et avant qu'une
 * lecture de plans ou de document par l'IA ne tourne pour rien. Le serveur
 * refuse de toute façon : si le solde ne se lit pas (réseau), l'assistant
 * s'ouvre et c'est lui qui tranchera.
 */
export function ProjectNew() {
  const licence = useLicence()
  const navigate = useNavigate()
  // Une fois l'assistant ouvert, il le reste : le dernier diagnostic du compte
  // part pendant la création, et le solde relu à ce moment-là ne doit pas
  // refermer l'écran sous les mains de qui est en train de créer.
  const [admis, setAdmis] = useState(false)
  if (!admis && (licence.data?.peutCreer || licence.isError)) setAdmis(true)

  // La visite « Créer un diagnostic » désigne les boutons de l'assistant : sans
  // diagnostic disponible il n'y a pas d'assistant, et l'écran dit lui-même quoi faire.
  const ferme = !admis && !!licence.data
  const visiteEnCours = useVisite((s) => s.visite)
  const quitterLaVisite = useVisite((s) => s.quitter)
  useEffect(() => {
    if (ferme && visiteEnCours === 'creation') quitterLaVisite()
  }, [ferme, visiteEnCours, quitterLaVisite])

  if (admis) return <AssistantDeCreation licence={licence.data} />
  if (!licence.data) {
    return (
      <div className="flex items-center justify-center py-32 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-5 w-5" /></Button>
        <h1 className="text-2xl font-bold">Nouveau diagnostic</h1>
      </div>
      <PlusDeDiagnostic licence={licence.data} />
    </div>
  )
}

function AssistantDeCreation({ licence }: { licence: LicenceDuCompte | undefined }) {
  // La création d'un diagnostic travaille en bleu Diagly, comme l'éditeur du
  // relevé qui la suit (index.css, .editeur-diagnostic) : ses étapes et ses
  // boutons restaient noirs, la couleur principale du reste de l'app.
  useEffect(() => {
    document.documentElement.classList.add('editeur-diagnostic')
    return () => document.documentElement.classList.remove('editeur-diagnostic')
  }, [])
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const operationId = searchParams.get('operationId')
  const [step, setStep] = useState(1)
  const [error, setError] = useState<string | null>(null)
  // Bâtiments supplémentaires ajoutés sur la même fiche (multi-bâtiments).
  const [extras, setExtras] = useState<ExtraBuilding[]>([])
  /**
   * Plusieurs adresses sont d'abord les entrées d'un même bâtiment
   * (Champrilly 16-18-20) : un seul dossier, un seul relevé. Des bâtiments
   * vraiment distincts (un portefeuille de régie) se choisissent exprès, et
   * reçoivent chacun leur dossier.
   */
  const [regroupement, setRegroupement] = useState<'entrees' | 'distincts'>('entrees')
  const aggregationMode: AggregationMode = 'PER_BUILDING'
  const [stepError, setStepError] = useState<string | null>(null)
  /** Étape dont on demande confirmation des oublis, et étapes déjà confirmées. */
  const [demandeOubli, setDemandeOubli] = useState<number | null>(null)
  const [confirmees, setConfirmees] = useState<Set<number>>(new Set())
  const [errors, setErrors] = useState<Set<string>>(new Set())

  const [enriching, setEnriching] = useState(false)
  const [enrichNote, setEnrichNote] = useState<string | null>(null)
  /**
   * Les entrées que le registre a trouvées pour l'adresse (Champrilly 16-18-20),
   * et celle de l'adresse choisie. La fiche reçoit leur cumul.
   */
  const [entrees, setEntrees] = useState<{ liste: EntreeRegistre[]; choisie?: string } | null>(null)

  /**
   * Le point de départ : des plans (recommandé), les valeurs publiques ou
   * personnelles, un document ou un CECB. Tant qu'il n'est pas choisi,
   * l'écran propose les quatre. Une lecture relue pré-remplit le formulaire ;
   * un document ou un CECB apporte aussi des relevés, et des plans leurs
   * fichiers, rangés dans le dossier une fois créé.
   */
  const [depart, setDepart] = useState<Depart | null>(null)
  const [importPret, setImportPret] = useState<ImportPret | null>(null)
  const [progression, setProgression] = useState<string | null>(null)
  const [origines, setOrigines] = useState<Partial<Record<keyof FormState, Origine>>>({ floorHeight: 'defaut', windowPct: 'defaut' })

  const [form, setForm] = useState<FormState>({
    name: '', address: '', postalCode: '', city: '', canton: 'VD',
    buildingType: 'LOGEMENT', roofType: '', parcelNumber: '',
    yearBuilt: '', renovationYear: '', nbApartments: '', nbFloors: '', floorHeight: 2.7, nbStaircases: 1,
    honoraryPct: 12, reservePct: 5, windowPct: 0.30,
    floorArea: '', builtArea: '', perimeter: '', facadeArea: '', terrainArea: '',
  })

  const n = (v: Num) => (v === '' ? 0 : v)

  const metrics = computeProjectMetrics({
    perimeter: n(form.perimeter), nbFloors: n(form.nbFloors), floorHeight: n(form.floorHeight),
    builtArea: n(form.builtArea), floorArea: n(form.floorArea), windowPct: form.windowPct, nbApartments: n(form.nbApartments),
    facadeArea: n(form.facadeArea),
  })

  const create = useMutation({
    mutationFn: async (): Promise<{ kind: 'single'; projectId: string; releves: number; plansManquants: number } | { kind: 'multi'; operationId: string }> => {
      const num = (v: Num) => (v === '' ? undefined : v)
      const primary = {
        name: form.name,
        address: form.address,
        postalCode: form.postalCode || undefined,
        city: form.city,
        canton: form.canton,
        parcelNumber: form.parcelNumber || undefined,
        buildingType: form.buildingType,
        roofType: form.roofType || undefined,
        yearBuilt: num(form.yearBuilt),
        renovationYear: num(form.renovationYear),
        nbApartments: num(form.nbApartments),
        nbFloors: num(form.nbFloors),
        floorHeight: num(form.floorHeight),
        nbStaircases: num(form.nbStaircases),
        floorArea: num(form.floorArea),
        builtArea: num(form.builtArea),
        facadeArea: num(form.facadeArea),
        terrainArea: num(form.terrainArea),
        perimeter: num(form.perimeter),
        windowPct: form.windowPct * 100, // form 0-1, API attend 0-100
        // Les typologies lues sur les plans : le formulaire n'a pas de champ pour elles.
        apartmentTypes: importPret?.plans?.champs.apartmentTypes,
        // Les éléments comptés sur les plans (portes, fenêtres…) : ils donnent la
        // quantité des ouvrages comptés dès le premier relevé.
        comptages: importPret?.plans && Object.keys(importPret.plans.comptages).length ? importPret.plans.comptages : undefined,
        honoraryPct: num(form.honoraryPct),
        reservePct: num(form.reservePct),
        // D'où vient chaque dimension : le rapport cite la source de chaque métré.
        sources: sourcesALaCreation(origines, form as unknown as Record<string, unknown>),
        // Les entrées du registre, tant que la fiche porte encore leur cumul.
        batiments: batimentsALaCreation(entrees?.liste, form),
        // Un fichier importé apporte l'EGID et, pour un CECB, l'étiquette.
        egid: importPret?.batiment.egid?.slice(0, 20) || undefined,
        ...(importPret ? champsEnergie(importPret) : {}),
      }
      const validExtras = extras.filter(b => b.address && b.city)

      // Les entrées d'un même bâtiment : un seul dossier, qui les porte.
      if (validExtras.length > 0 && regroupement === 'entrees') {
        primary.batiments = entreesALaCreation(primary.batiments, form, validExtras)
      }

      // Des bâtiments distincts : un regroupement (invisible) + un dossier chacun.
      if (validExtras.length > 0 && regroupement === 'distincts') {
        const grp = await api.operations.create({ name: form.name, aggregationMode })
        const opId = grp.operation.id
        const principal = await api.projects.create({ ...primary, operationId: opId })
        await creerReleves(principal.project)
        await rangerLesPlans(principal.project.id)
        for (let i = 0; i < validExtras.length; i++) {
          const b = validExtras[i]
          await api.projects.create({
            name: b.address || `Bâtiment ${i + 2}`,
            address: b.address,
            postalCode: b.postalCode || undefined,
            city: b.city,
            canton: b.canton,
            parcelNumber: b.parcelNumber || undefined,
            operationId: opId,
            buildingType: b.buildingType,
            yearBuilt: num(b.yearBuilt),
            renovationYear: num(b.renovationYear),
            nbApartments: num(b.nbApartments),
            nbFloors: num(b.nbFloors),
            floorArea: num(b.floorArea),
            builtArea: num(b.builtArea),
            terrainArea: num(b.terrainArea),
            perimeter: num(b.perimeter),
          })
        }
        return { kind: 'multi', operationId: opId }
      }

      // Bâtiment unique (éventuellement rattaché à un groupe existant via l'URL).
      const res = await api.projects.create({ ...primary, operationId: operationId ?? undefined })
      const releves = await creerReleves(res.project)
      const plansManquants = await rangerLesPlans(res.project.id)
      return { kind: 'single', projectId: res.project.id, releves, plansManquants }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: CLE_LICENCE })
      if (data.kind === 'multi') {
        navigate(`/app/diagnostics-multi/${data.operationId}`)
      } else if (operationId) {
        queryClient.invalidateQueries({ queryKey: ['operation', operationId] })
        navigate(`/app/diagnostics-multi/${operationId}`)
      } else if (data.plansManquants) {
        // Le dossier s'ouvre quand même, sur ses Métrés, où il suffit d'ajouter
        // ceux qui manquent.
        navigate(`/app/metres/${data.projectId}`, { state: { plansManquants: data.plansManquants } })
      } else {
        // Avec des relevés importés, on ouvre le diagnostic pour les vérifier.
        navigate(data.releves ? `/app/projects/${data.projectId}/diagnostic` : `/app/projects/${data.projectId}`)
      }
    },
    onSettled: () => setProgression(null),
    onError: (err) => {
      // Une création à plusieurs bâtiments a pu en créer une partie : le solde et la liste ont bougé.
      queryClient.invalidateQueries({ queryKey: CLE_LICENCE })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      if (estLicenceEpuisee(err)) setError('Votre compte n’a plus de diagnostic disponible : ce diagnostic n’a pas pu être créé. Commandez des diagnostics ou contactez le support, puis revenez le créer.')
      else setError(err instanceof ApiError ? err.message : 'Erreur de création')
    },
  })

  /**
   * Le nombre de diagnostics que cette création utilise : un par dossier créé.
   * Des entrées d'un même bâtiment n'en font qu'un ; des bâtiments distincts,
   * un chacun.
   */
  const besoin = 1 + (regroupement === 'distincts' ? extras.filter(b => b.address && b.city).length : 0)
  const manque = !!licence && !licence.illimite && licence.solde < besoin

  /**
   * Les relevés d'un fichier importé : le diagnostic d'abord, puis chaque
   * relevé, quatre à la fois. Un relevé refusé n'arrête pas les autres.
   */
  async function creerReleves(projet: ApiProject): Promise<number> {
    if (!importPret?.releves.length) return 0
    setProgression('Création du diagnostic…')
    const { diagnostic } = await api.projects.createDiagnostic(projet.id, {})
    const base = await queryClient.fetchQuery({ queryKey: ['base-cfc'], queryFn: () => api.cfc.base(), staleTime: 60 * 60 * 1000 })
    const items = relevesPourLeDiagnostic(importPret, base, projet)
    let faits = 0
    for (let i = 0; i < items.length; i += 4) {
      const lot = items.slice(i, i + 4)
      const res = await Promise.allSettled(lot.map((it) => api.diagnostics.createItem(diagnostic.id, it)))
      faits += res.filter((x) => x.status === 'fulfilled').length
      setProgression(`Création des relevés ${Math.min(i + 4, items.length)}/${items.length}…`)
    }
    return faits
  }

  /**
   * Les plans déposés au départ, rangés dans l'onglet Plans du dossier : un
   * fichier, un plan, sous son nom d'origine. Un envoi refusé n'arrête ni les
   * autres ni l'ouverture du dossier ; on compte seulement ceux qui manquent,
   * pour le dire.
   */
  async function rangerLesPlans(projectId: string): Promise<number> {
    const fichiers = importPret?.plans?.fichiers ?? []
    let manquants = 0
    for (let i = 0; i < fichiers.length; i++) {
      setProgression(`Rangement des plans ${i + 1}/${fichiers.length}…`)
      try { await api.plans.upload(projectId, fichiers[i]) } catch { manquants++ }
    }
    if (fichiers.length) queryClient.invalidateQueries({ queryKey: ['plans', projectId] })
    return manquants
  }

  /** Une lecture relue pré-remplit le formulaire ; rien n'est encore créé. */
  const appliquerImport = (imp: ImportPret) => {
    const b = imp.batiment
    const nombre = (v: number | null | undefined): Num => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : '')
    const canton = b.canton?.trim().toUpperCase()
    // Les mesures lues sur les plans passent après le reste : ce sont elles
    // que les métrés doivent prendre. Les typologies n'ont pas de champ dans
    // le formulaire ; elles partent avec la création.
    const mesures = Object.fromEntries(
      Object.entries(imp.plans?.champs ?? {}).filter(([k, v]) => k !== 'apartmentTypes' && v !== undefined),
    ) as Partial<FormState>
    setOrigines((prev) => ({ ...prev, ...Object.fromEntries(Object.keys(mesures).map((k) => [k, 'plans' as const])) }))
    setForm((prev) => ({
      ...prev,
      name: b.nom?.trim() || [b.adresse, b.localite].filter(Boolean).join(', ') || prev.name,
      address: b.adresse?.trim() || prev.address,
      postalCode: b.npa?.trim() || prev.postalCode,
      city: b.localite?.trim() || prev.city,
      canton: canton && CANTONS.includes(canton) ? canton : prev.canton,
      buildingType: b.type ?? prev.buildingType,
      yearBuilt: nombre(b.anneeConstruction) || prev.yearBuilt,
      renovationYear: nombre(b.anneeRenovation) || prev.renovationYear,
      nbApartments: nombre(b.nbLogements) || prev.nbApartments,
      nbFloors: nombre(b.nbEtages) || prev.nbFloors,
      nbStaircases: nombre(b.nbCages) || prev.nbStaircases,
      floorArea: nombre(b.surfacePlancher) || prev.floorArea,
      builtArea: nombre(b.surfaceBatie) || prev.builtArea,
      terrainArea: nombre(b.surfaceTerrain) || prev.terrainArea,
      perimeter: nombre(b.perimetre) || prev.perimeter,
      ...mesures,
    }))
    setErrors(new Set())
    setImportPret(imp)
    setStep(1)
  }

  const clearError = (...keys: string[]) =>
    setErrors(prev => {
      if (!keys.some(k => prev.has(k))) return prev
      const next = new Set(prev)
      keys.forEach(k => next.delete(k))
      return next
    })

  const update = (field: keyof FormState, value: string | number) => {
    setForm(prev => ({ ...prev, [field]: value }))
    setOrigines(prev => {
      if (!prev[field]) return prev
      const suite = { ...prev }
      delete suite[field]
      return suite
    })
    clearError(field as string)
  }
  const updateNum = (field: keyof FormState, raw: string) =>
    update(field, raw === '' ? '' : Number(raw))

  // Sélection d'une adresse : on remplit adresse/NPA/ville/canton, puis on
  // enrichit avec les registres (parcelle, terrain, année, surface bâtie…).
  const handleAddressSelect = async (sel: AddressSelection) => {
    setForm(prev => ({
      ...prev,
      address: sel.address || prev.address,
      postalCode: sel.postalCode || prev.postalCode,
      city: sel.city || prev.city,
      canton: sel.canton || prev.canton,
    }))
    clearError('address', 'postalCode', 'city', 'canton')
    setEnrichNote(null)
    setEntrees(null)
    if (sel.east == null || sel.north == null) return

    setEnriching(true)
    try {
      const info = await fetchRegistryInfo(sel.east, sel.north)
      // Ce que le registre propose, champ par champ, avec son nom pour la note.
      const proposes: [keyof FormState, string | number | undefined, string][] = [
        ['parcelNumber', info.parcelNumber, `parcelle n°${info.parcelNumber}`],
        ['terrainArea', info.terrainArea, 'terrain'],
        ['yearBuilt', info.yearBuilt, 'année'],
        ['builtArea', info.builtArea, 'surface bâtie'],
        ['perimeter', info.perimeter, info.perimeterEstimated ? 'périmètre (déduit de l’emprise)' : 'périmètre'],
        ['floorArea', info.floorArea, info.floorAreaEstimated ? 'surface de plancher (estimée)' : 'surface de plancher'],
        ['buildingType', info.buildingType, 'type de bâtiment'],
        ['nbFloors', info.nbFloors, 'étages'],
        ['nbApartments', info.nbApartments, 'logements'],
        ['nbStaircases', info.nbStaircases, 'cages'],
      ]
      // Une mesure lue sur les plans ne cède pas la place à une estimation du
      // registre : il ne complète que ce que les plans n'ont pas donné.
      const retenus = proposes.filter(([k, v]) => v !== undefined && v !== null && v !== '' && origines[k] !== 'plans')
      const gardes = proposes.filter(([k, v]) => v !== undefined && v !== null && origines[k] === 'plans').length

      setForm(prev => ({ ...prev, ...Object.fromEntries(retenus.map(([k, v]) => [k, v])) }))
      setOrigines(prev => ({ ...prev, ...Object.fromEntries(retenus.map(([k]) => [k, 'registre' as const])) }))
      clearError('yearBuilt', 'nbApartments', 'nbFloors', 'floorArea', 'builtArea', 'perimeter')
      if (info.entrees) setEntrees({ liste: info.entrees, choisie: info.egid })
      const immeuble = info.entrees
        ? `Immeuble à ${info.entrees.length} entrées (${info.entrees.map(e => e.adresse ?? e.egid).join(', ')}) : surfaces, logements et cages cumulés. `
        : ''
      setEnrichNote(
        retenus.length
          ? `${immeuble}Pré-rempli automatiquement (registre fédéral RegBL + cadastre) : ${retenus.map(([, , l]) => l).join(', ')}. Vérifiez et ajustez si besoin.${gardes ? ' Les mesures lues sur vos plans sont gardées.' : ''}`
          : gardes
            ? 'Adresse trouvée. Les mesures lues sur vos plans sont gardées.'
            : 'Adresse trouvée, mais aucune donnée registre disponible pour ce bâtiment.',
      )
    } catch {
      setEnrichNote(null)
    } finally {
      setEnriching(false)
    }
  }

  /**
   * Ne garder que l'entrée de l'adresse choisie, quand le diagnostic ne porte
   * que sur elle. Le périmètre du bloc ne vaut pas pour une entrée mitoyenne :
   * il redevient une estimation depuis l'emprise.
   */
  const garderLEntreeSeule = () => {
    const e = entrees?.liste.find(x => x.egid === entrees.choisie)
    if (!e) return
    const valeurs: Partial<Record<keyof FormState, number | ''>> = {
      builtArea: e.builtArea ?? '',
      floorArea: e.floorArea ?? '',
      nbFloors: e.nbFloors ?? '',
      nbApartments: e.nbApartments ?? '',
      nbStaircases: 1,
      perimeter: e.builtArea ? Math.round(4.3 * Math.sqrt(e.builtArea)) : '',
    }
    // Ce qui vient des plans reste.
    const retenus = (Object.keys(valeurs) as (keyof FormState)[]).filter(k => origines[k] !== 'plans')
    setForm(prev => ({ ...prev, ...Object.fromEntries(retenus.map(k => [k, valeurs[k]])) }))
    setOrigines(prev => ({ ...prev, ...Object.fromEntries(retenus.map(k => [k, 'registre' as const])) }))
    setEntrees(null)
    setEnrichNote(`Seule l'entrée ${e.adresse ?? e.egid} est retenue. Le périmètre est déduit de son emprise : vérifiez-le.`)
  }

  const addExtra = () => setExtras(p => [...p, emptyBuilding()])
  const updateExtra = (i: number, patch: Partial<ExtraBuilding>) =>
    setExtras(p => p.map((b, idx) => (idx === i ? { ...b, ...patch } : b)))
  const removeExtra = (i: number) => setExtras(p => p.filter((_, idx) => idx !== i))

  /**
   * Remonte au champ et y pose le curseur.
   *
   * Un message en bas de page qui nomme un champ resté en haut oblige à le
   * chercher : sur cet écran, il y en a vingt. On va le chercher pour lui.
   */
  const allerAuChamp = (key: string) => {
    const el = document.getElementById(`champ-${key}`)
      ?? document.querySelector<HTMLElement>(`[data-champ="${key}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    // Le temps que le défilement s'achève : donner le focus avant le ramènerait.
    window.setTimeout(() => el.querySelector('input')?.focus() ?? el.focus?.(), 400)
  }

  const validateStep = (s: number): boolean => {
    const required = (REQUIRED[s] ?? []).filter(f => f.key !== 'nbApartments' || isResidential(form.buildingType))
    const missing = required.filter(f => isEmpty(form[f.key]))
    if (missing.length > 0) {
      setErrors(new Set(missing.map(m => m.key as string)))
      setStepError(`Merci de compléter : ${missing.map(m => m.label).join(', ')}.`)
      allerAuChamp(missing[0].key as string)
      return false
    }
    setStepError(null)
    return true
  }

  /** Les facultatifs restés vides sur cette étape, s'il en reste. */
  const facultatifsVides = (s: number) =>
    (FACULTATIFS[s] ?? []).filter(f => isEmpty(form[f.key]))

  const avancer = () => {
    if (step < 3) setStep(step + 1)
    else if (manque) setError(`Cette création demande ${besoin} diagnostics, un par bâtiment, et votre compte en a ${licence?.solde ?? 0}. Retirez des bâtiments, ou commandez des diagnostics avant de la lancer.`)
    else { setError(null); create.mutate() }
  }

  const goNext = () => {
    if (!validateStep(step)) return
    // Les oublis ne bloquent pas, ils se confirment, et une seule fois.
    if (!confirmees.has(step) && facultatifsVides(step).length > 0) { setDemandeOubli(step); return }
    avancer()
  }

  const errCls = (key: keyof FormState) =>
    errors.has(key as string) ? 'border-red-400 focus-visible:ring-red-300' : ''

  /** Les champs des métrés qui tiennent encore une valeur des registres publics. */
  const depuisLeRegistre = CHAMPS_DES_METRES
    .filter((c) => origines[c.key] === 'registre' && !isEmpty(form[c.key]))
    .map((c) => c.label)

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-5 w-5" /></Button>
        <div>
          <h1 className="text-2xl font-bold">{operationId ? 'Ajouter un bâtiment' : 'Nouveau diagnostic'}</h1>
          <p className="text-muted-foreground">
            {!depart
              ? 'Comment voulez-vous commencer ?'
              : depart !== 'zero' && !importPret
                ? (depart === 'plans' ? 'À partir des plans' : depart === 'cecb' ? 'À partir d’un certificat énergétique' : 'À partir d’un document')
                : `Étape ${step} sur 3${operationId ? " · rattaché à l'opération" : ''}`}
          </p>
        </div>
      </div>

      {!depart && <ChoixDepart onChoisir={setDepart} />}
      {depart === 'plans' && !importPret && (
        <ImportPlans onRetour={() => setDepart(null)} onPret={appliquerImport} />
      )}
      {(depart === 'document' || depart === 'cecb') && !importPret && (
        <ImportFichier source={depart} onRetour={() => setDepart(null)} onPret={appliquerImport} />
      )}

      {(depart === 'zero' || importPret) && <>
      {importPret && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-sm">
          {importPret.plans ? (
            <p className="min-w-0 text-blue-900">
              Pré-rempli depuis vos plans ({importPret.fichier}). Les mesures lues portent la mention « plans » ; vérifiez chaque champ. En choisissant l’adresse dans la liste proposée, les registres fédéraux complètent l’année et la parcelle sans remplacer vos mesures. Les plans rejoindront le dossier, dans Métrés.
            </p>
          ) : (
            <p className="min-w-0 text-blue-900">
              Pré-rempli depuis « {importPret.fichier} ». Vérifiez chaque champ ; en choisissant l’adresse dans la liste proposée, les registres fédéraux complètent le reste.
              {importPret.releves.length > 0 && ` ${importPret.releves.length} relevé${importPret.releves.length > 1 ? 's' : ''} seront créés avec le diagnostic.`}
            </p>
          )}
          <button className="shrink-0 text-xs font-medium text-blue-700 hover:underline" onClick={() => setImportPret(null)}>
            {importPret.plans ? 'Changer de plans' : 'Changer de fichier'}
          </button>
        </div>
      )}

      {/* Sur iPad debout (variante « tablette »), les étapes s'empilent, reliées
          par un trait vertical : en ligne, elles s'étalaient sur toute la largeur. */}
      <div className="flex items-center gap-2 mb-6 tablette:flex-col tablette:items-start tablette:gap-0">
        {[1, 2, 3].map(s => (
          <Fragment key={s}>
            <div className="flex shrink-0 items-center gap-2 tablette:gap-3">
              <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${s < step ? 'bg-green-500 text-white' : s === step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                {s < step ? <Check className="h-4 w-4" /> : s}
              </div>
              <span className={`hidden text-sm sm:inline ${s === step ? 'font-medium' : 'text-muted-foreground'}`}>
                {s === 1 ? 'Informations' : s === 2 ? 'Surfaces' : 'Récapitulatif'}
              </span>
            </div>
            {s < 3 && <div className="h-0.5 w-6 shrink-0 bg-muted mx-1 sm:w-12 tablette:mx-0 tablette:ml-[15px] tablette:h-4 tablette:w-0.5" />}
          </Fragment>
        ))}
      </div>

      {step === 1 && (
        <>
        <Card data-visite="formulaire">
          <CardHeader><CardTitle>Informations du diagnostic</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 items-end gap-4">
              <div className="col-span-2" data-visite="nom">
                <label className="text-sm font-medium mb-1 block">Nom du diagnostic</label>
                <Input id="champ-name" value={form.name} onChange={e => update('name', e.target.value)} placeholder="Ex: Rénovation Résidence du Lac" className={errCls('name')} />
              </div>
              <div className="col-span-2" data-visite="adresse" data-champ="address">
                <label className="text-sm font-medium mb-1 block">Adresse</label>
                <AddressAutocomplete
                  value={form.address}
                  onChange={v => update('address', v)}
                  onSelect={handleAddressSelect}
                  invalid={errors.has('address')}
                />
                {enriching ? (
                  <p className="text-xs text-primary mt-1 flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />Récupération des infos du bâtiment…
                  </p>
                ) : enrichNote ? (
                  <p className="text-xs text-emerald-700 mt-1">
                    {enrichNote}
                    {entrees && (
                      <button type="button" onClick={garderLEntreeSeule} className="ml-1 underline hover:text-emerald-900">
                        Ne garder que {entrees.liste.find(e => e.egid === entrees.choisie)?.adresse ?? "l'entrée choisie"}
                      </button>
                    )}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground mt-1">Commencez à taper, puis choisissez l'adresse : NPA, ville, canton, parcelle, terrain, année et surface se remplissent automatiquement.</p>
                )}
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Code postal</label>
                <Input id="champ-postalCode" value={form.postalCode} onChange={e => update('postalCode', e.target.value)} placeholder="1006" maxLength={4} className={errCls('postalCode')} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Ville</label>
                <Input id="champ-city" value={form.city} onChange={e => update('city', e.target.value)} placeholder="Lausanne" className={errCls('city')} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Canton</label>
                <Select id="champ-canton" value={form.canton} onChange={e => update('canton', e.target.value)} className={errCls('canton')}>
                  {CANTONS.map(c => <option key={c}>{c}</option>)}
                </Select>
              </div>

              {/* La carte, posée juste après la localisation.
                  Une adresse choisie dans une liste remplit sept champs d'un coup, et
                  rien ne dit qu'elle désigne le bon bâtiment : deux entrées voisines
                  portent souvent le même numéro. La carte répond à cette question au
                  moment où elle se pose, avant que le diagnostiqueur ne se déplace. */}
              {form.address.trim() && form.city.trim() && (
                <div className="col-span-2" data-visite="carte">
                  <label className="text-sm font-medium mb-1 block">Emplacement</label>
                  <div className="relative h-56 overflow-hidden rounded-xl border sm:h-64">
                    <Suspense fallback={
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-slate-400">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </div>
                    }>
                      <ProjectMap
                        address={form.address}
                        postalCode={form.postalCode}
                        city={form.city}
                        canton={form.canton}
                      />
                    </Suspense>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Vérifiez que le repère tombe sur le bâtiment à diagnostiquer.
                  </p>
                </div>
              )}
              <div>
                <label className="text-sm font-medium mb-1 block">Année de construction</label>
                <Input id="champ-yearBuilt" type="number" value={form.yearBuilt} onChange={e => updateNum('yearBuilt', e.target.value)} placeholder="Ex: 1980" className={errCls('yearBuilt')} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Année de rénovation</label>
                <Input id="champ-renovationYear" type="number" value={form.renovationYear} onChange={e => updateNum('renovationYear', e.target.value)} placeholder="Si déjà rénové" />
              </div>
              <div className="col-span-2">
                <label className="text-sm font-medium mb-1 block">Type de bâtiment</label>
                <Select
                  value={form.buildingType}
                  onChange={e => {
                    const t = e.target.value as BuildingType
                    update('buildingType', t)
                    if (!isResidential(t)) update('nbApartments', '')
                  }}
                >
                  {buildingTypeOrder.map(t => <option key={t} value={t}>{buildingTypeLabels[t]}</option>)}
                </Select>
              </div>
              <div className="col-span-2">
                <label className="text-sm font-medium mb-1 block">Type de toiture<Provenance origine={origines.roofType} /></label>
                <Select id="champ-roofType" value={form.roofType} onChange={e => update('roofType', e.target.value)}>
                  <option value="">Non précisé</option>
                  <option value="PLATE">Plate</option>
                  <option value="PENTE">En pente</option>
                  <option value="MIXTE">Mixte</option>
                </Select>
                <p className="text-[11px] text-muted-foreground mt-1">Sert au calcul de la surface de toiture. Si non précisé, elle n'est pas présumée.</p>
              </div>
              {isResidential(form.buildingType) && (
                <div>
                  <label className="text-sm font-medium mb-1 block">Nombre d'appartements<Provenance origine={origines.nbApartments} /></label>
                  <Input id="champ-nbApartments" type="number" value={form.nbApartments} onChange={e => updateNum('nbApartments', e.target.value)} placeholder="Ex: 12" className={errCls('nbApartments')} />
                </div>
              )}
              <div>
                <label className="text-sm font-medium mb-1 block">Nombre d'etages<Provenance origine={origines.nbFloors} /></label>
                <Input id="champ-nbFloors" type="number" value={form.nbFloors} onChange={e => updateNum('nbFloors', e.target.value)} placeholder="Ex: 4" className={errCls('nbFloors')} />
                <p className="text-[11px] text-muted-foreground mt-1">
                  {origines.nbFloors === 'plans'
                    ? 'Lu sur les plans : niveaux hors sol, rez compris.'
                    : 'Valeur du registre fédéral : combles ou sous-sol parfois comptés, ajustez si besoin.'}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Hauteur d'etage (m)<Provenance origine={origines.floorHeight} /></label>
                <Input type="number" step="0.1" value={form.floorHeight} onChange={e => updateNum('floorHeight', e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Nombre de cages<Provenance origine={origines.nbStaircases} /></label>
                <Input type="number" value={form.nbStaircases} onChange={e => updateNum('nbStaircases', e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Honoraires (%)</label>
                <Input type="number" value={form.honoraryPct} onChange={e => updateNum('honoraryPct', e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Reserve (%)</label>
                <Input type="number" value={form.reservePct} onChange={e => updateNum('reservePct', e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        {!operationId && extras.length > 0 && (
          <Card>
            <CardHeader><CardTitle>{regroupement === 'entrees' ? 'Autres entrées' : 'Bâtiments supplémentaires'}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {extras.map((b, i) => (
                <ExtraBuildingCard key={i} index={i} value={b} onChange={(patch) => updateExtra(i, patch)} onRemove={() => removeExtra(i)} />
              ))}

              {extras.some(b => b.address && b.city) && (
                <div className="pt-3 border-t">
                  <p className="text-sm font-medium mb-1">Ces adresses sont…</p>
                  <p className="text-xs text-muted-foreground mb-2">
                    {regroupement === 'entrees'
                      ? 'Un seul dossier et un seul relevé sur site. Une entrée qui diffère reçoit son exception pendant la visite.'
                      : 'Un dossier et un relevé par bâtiment.'}
                  </p>
                  <div className="inline-flex rounded-lg bg-muted p-1">
                    {([['entrees', 'Les entrées d’un bâtiment'], ['distincts', 'Des bâtiments distincts']] as const).map(([v, label]) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setRegroupement(v)}
                        className={cn('px-4 py-1.5 rounded-md text-sm font-medium transition-colors', regroupement === v ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}
                      >{label}</button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {!operationId && (
          <Button type="button" variant="outline" className="w-full" onClick={addExtra}>
            <Plus className="mr-2 h-4 w-4" />Ajouter une adresse
          </Button>
        )}
        </>
      )}

      {step === 2 && (
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Surfaces</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {/* Redit ici, au moment où les surfaces se relisent : c'est d'elles
                  que partent tous les métrés, et l'avertissement de la carte de
                  départ est loin. */}
              {depuisLeRegistre.length > 0 && (
                <div className="flex gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <p>
                    <span className="font-medium">Repris des registres : {depuisLeRegistre.join(', ')}.</span> {AVERTISSEMENT_VALEURS_PUBLIQUES}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1 block">Surface de plancher (m2)<Provenance origine={origines.floorArea} /></label>
                  <Input id="champ-floorArea" type="number" value={form.floorArea} onChange={e => updateNum('floorArea', e.target.value)} placeholder="Ex: 1800" className={errCls('floorArea')} />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Surface batie (m2)<Provenance origine={origines.builtArea} /></label>
                  <Input id="champ-builtArea" type="number" value={form.builtArea} onChange={e => updateNum('builtArea', e.target.value)} placeholder="Ex: 450" className={errCls('builtArea')} />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Perimetre (ml)<Provenance origine={origines.perimeter} /></label>
                  <Input id="champ-perimeter" type="number" value={form.perimeter} onChange={e => updateNum('perimeter', e.target.value)} placeholder="Ex: 90" className={errCls('perimeter')} />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Surface terrain (m2)</label>
                  <Input id="champ-terrainArea" type="number" value={form.terrainArea} onChange={e => updateNum('terrainArea', e.target.value)} placeholder="Ex: 800" />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-sm font-medium mb-1 block">Surface de façade (m2)<Provenance origine={origines.facadeArea} /></label>
                  <Input type="number" value={form.facadeArea} onChange={e => updateNum('facadeArea', e.target.value)} placeholder="Facultatif" />
                  <p className="text-[11px] text-muted-foreground mt-1">Les métrés la calculent du périmètre, des étages et de la hauteur d’étage ; cette valeur sert de repli.</p>
                </div>
                <div className="col-span-2">
                  <label className="text-sm font-medium mb-1 block">Pourcentage fenetres : {Math.round(form.windowPct * 100)}%<Provenance origine={origines.windowPct} /></label>
                  <input type="range" min="10" max="60" value={form.windowPct * 100} onChange={e => update('windowPct', +e.target.value / 100)}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer" />
                  <div className="flex justify-between text-xs text-muted-foreground"><span>10%</span><span>60%</span></div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Calculs automatiques</CardTitle>
              {metrics.facade === 0 && (
                <p className="text-xs text-muted-foreground">
                  Renseignez les surfaces ci-dessus pour calculer façade, fenêtres, toitures et échafaudage.
                </p>
              )}
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Facade', value: metrics.facade, unit: 'm2' },
                  { label: 'Fenetres', value: metrics.windows, unit: 'm2' },
                  // Tant que le type de toiture n'est pas précisé, on affiche les deux
                  // hypothèses comme telles : elles ne servent à aucun chiffrage.
                  { label: 'Toiture (si plate)', value: metrics.flatRoof, unit: 'm2, à préciser' },
                  { label: 'Toiture (si en pente)', value: metrics.slopedRoof, unit: 'm2, à préciser' },
                  { label: 'Echafaudage', value: metrics.scaffolding, unit: 'm2' },
                  { label: 'Communs', value: metrics.commons, unit: 'm2' },
                  { label: 'Carrelage SDB', value: metrics.tilesBathrooms, unit: 'm2' },
                  { label: 'Carrelage cuisine', value: metrics.tilesKitchens, unit: 'm2' },
                  { label: 'Portes palières', value: metrics.landingDoors, unit: 'pce' },
                  { label: 'Portes intérieures', value: metrics.interiorDoors, unit: 'pce' },
                ].map(m => (
                  <div key={m.label} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                    <span className="text-sm">{m.label}</span>
                    <span className={cn('text-sm font-semibold', m.value > 0 ? '' : 'text-muted-foreground font-normal')}>
                      {m.value > 0 ? `${m.value.toFixed(0)} ${m.unit}` : 'n.c.'}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {step === 3 && (
        <Card>
          <CardHeader><CardTitle>Récapitulatif</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <h4 className="font-medium">Informations generales</h4>
                <div className="space-y-1 text-sm">
                  <p><span className="text-muted-foreground">Nom :</span> {form.name}</p>
                  <p><span className="text-muted-foreground">Adresse :</span> {form.address}, {form.postalCode} {form.city} ({form.canton})</p>
                  <p><span className="text-muted-foreground">Année :</span> {form.yearBuilt}{form.renovationYear ? `, rénové en ${form.renovationYear}` : ''}</p>
                  <p><span className="text-muted-foreground">Type :</span> <Badge variant="secondary">{buildingTypeLabels[form.buildingType]}</Badge></p>
                  {form.parcelNumber && <p><span className="text-muted-foreground">Parcelle :</span> n°{form.parcelNumber}</p>}
                  <p><span className="text-muted-foreground">Appartements :</span> {form.nbApartments}</p>
                  <p><span className="text-muted-foreground">Etages :</span> {form.nbFloors}</p>
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="font-medium">Surfaces</h4>
                <div className="space-y-1 text-sm">
                  <p><span className="text-muted-foreground">Plancher :</span> {form.floorArea} m2</p>
                  <p><span className="text-muted-foreground">Batie :</span> {form.builtArea} m2</p>
                  <p><span className="text-muted-foreground">Facade :</span> {metrics.facade.toFixed(0)} m2</p>
                  <p><span className="text-muted-foreground">Fenetres :</span> {metrics.windows.toFixed(0)} m2 ({Math.round(form.windowPct * 100)}%)</p>
                  <p><span className="text-muted-foreground">Terrain :</span> {form.terrainArea} m2</p>
                  <p><span className="text-muted-foreground">Perimetre :</span> {form.perimeter} ml</p>
                </div>
              </div>
            </div>
            {importPret?.plans && importPret.plans.fichiers.length > 0 && (
              <p className="border-t pt-3 text-sm text-muted-foreground">
                {importPret.plans.fichiers.length > 1
                  ? `${importPret.plans.fichiers.length} plans rejoindront le dossier, dans Métrés.`
                  : 'Le plan rejoindra le dossier, dans Métrés.'}
              </p>
            )}
            {/* Ce que la création engage : un diagnostic du compte, et une adresse qui ne se change plus. */}
            <p className="border-t pt-3 text-sm text-muted-foreground" data-visite="creation-engagement">
              {licence && !licence.illimite && (
                <>Cette création utilise {besoin > 1 ? `${besoin} diagnostics, un par bâtiment` : '1 diagnostic'} ({libelleDuSolde(licence).toLowerCase()}).{' '}</>
              )}
              Vérifiez l’adresse : une fois le diagnostic créé, elle ne se modifie plus que par le support.
            </p>
          </CardContent>
        </Card>
      )}

      {stepError && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />{stepError}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex justify-between">
        <Button variant="outline" disabled={create.isPending} onClick={() => step > 1 ? setStep(step - 1) : (setImportPret(null), setDepart(null))}>
          <ArrowLeft className="mr-2 h-4 w-4" />{step > 1 ? 'Précédent' : 'Point de départ'}
        </Button>
        <Button disabled={create.isPending} onClick={goNext} className={cn(step === 3 && 'min-w-44')}>
          {step < 3
            ? <>Suivant<ArrowRight className="ml-2 h-4 w-4" /></>
            : create.isPending
              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{progression ?? 'Création…'}</>
              : <><Check className="mr-2 h-4 w-4" />Créer le diagnostic</>}
        </Button>
      </div>
      </>}

      {/*
        Les oublis se confirment, ils ne bloquent pas.

        Ces champs-là ne sont pas obligatoires, mais leur absence change ce que
        Diagly peut calculer, et on ne s'en aperçoit qu'au chiffrage. Demander
        une fois, en disant ce qu'on y perd, coûte moins cher que de refaire un
        diagnostic bâti sur un oubli.
      */}
      <Dialog open={demandeOubli !== null} onOpenChange={(o) => { if (!o) setDemandeOubli(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              {facultatifsVides(demandeOubli ?? 1).length > 1 ? 'Deux champs sont restés vides' : 'Un champ est resté vide'}
            </DialogTitle>
          </DialogHeader>
          <p className="mt-1 text-sm text-muted-foreground">
            Rien ne vous oblige à les remplir. Voici seulement ce que Diagly ne pourra pas en déduire.
          </p>
          <ul className="mt-3 space-y-2">
            {facultatifsVides(demandeOubli ?? 1).map((f) => (
              <li key={String(f.key)} className="rounded-lg bg-muted/60 px-3 py-2">
                <p className="text-sm font-medium">{f.label}</p>
                <p className="text-xs text-muted-foreground">{f.pourquoi}</p>
              </li>
            ))}
          </ul>
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => {
                const premier = facultatifsVides(demandeOubli ?? 1)[0]
                setDemandeOubli(null)
                // Après la fermeture : la boîte verrouille le défilement tant
                // qu'elle est là, et le champ ne viendrait pas.
                if (premier) window.setTimeout(() => allerAuChamp(premier.key as string), 80)
              }}
            >
              Compléter
            </Button>
            <Button
              onClick={() => {
                setConfirmees((c) => new Set(c).add(demandeOubli ?? 1))
                setDemandeOubli(null)
                avancer()
              }}
            >
              Continuer sans
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ---------- Carte d'un bâtiment supplémentaire (auto-rempli depuis l'adresse) ----------

function ExtraBuildingCard({ index, value, onChange, onRemove }: {
  index: number
  value: ExtraBuilding
  onChange: (patch: Partial<ExtraBuilding>) => void
  onRemove: () => void
}) {
  const [enriching, setEnriching] = useState(false)
  // Garde-fou : les données de registre couvrent parfois un îlot entier, pas le bâtiment.
  const perimetreDouteux = perimeterWarning(Number(value.perimeter) || null, Number(value.builtArea) || null)

  const onSelect = async (sel: AddressSelection) => {
    onChange({
      address: sel.address || value.address,
      postalCode: sel.postalCode || '',
      city: sel.city || '',
      canton: sel.canton || value.canton,
    })
    if (sel.east == null || sel.north == null) return
    setEnriching(true)
    try {
      const tout = await fetchRegistryInfo(sel.east, sel.north)
      // Un bâtiment supplémentaire est une adresse : pas le cumul de l'immeuble,
      // que le premier bâtiment porte peut-être déjà.
      const info = { ...tout, ...tout.entrees?.find(e => e.egid === tout.egid) }
      onChange({
        parcelNumber: info.parcelNumber ?? value.parcelNumber,
        terrainArea: info.terrainArea ?? '',
        yearBuilt: info.yearBuilt ?? '',
        builtArea: info.builtArea ?? '',
        perimeter: info.perimeter ?? '',
        floorArea: info.floorArea ?? '',
        nbFloors: info.nbFloors ?? '',
        nbApartments: info.nbApartments ?? '',
        buildingType: (info.buildingType as BuildingType) ?? value.buildingType,
      })
    } catch {
      /* réseau : on ignore */
    } finally {
      setEnriching(false)
    }
  }

  const setNum = (k: keyof ExtraBuilding) => (e: React.ChangeEvent<HTMLInputElement>) =>
    onChange({ [k]: e.target.value === '' ? '' : Number(e.target.value) } as Partial<ExtraBuilding>)

  return (
    <div className="rounded-lg border p-4 space-y-3 bg-muted/20">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Bâtiment {index + 2}</span>
        <Button type="button" variant="ghost" size="icon" onClick={onRemove} className="h-8 w-8 text-muted-foreground hover:text-red-600">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div>
        <label className="text-sm font-medium mb-1 block">Adresse</label>
        <AddressAutocomplete value={value.address} onChange={(v) => onChange({ address: v })} onSelect={onSelect} />
        {enriching && (
          <p className="text-xs text-primary mt-1 flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" />Récupération des infos…</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium mb-1 block">Code postal</label>
          <Input value={value.postalCode} onChange={(e) => onChange({ postalCode: e.target.value })} placeholder="1006" maxLength={4} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Ville</label>
          <Input value={value.city} onChange={(e) => onChange({ city: e.target.value })} placeholder="Lausanne" />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Canton</label>
          <Select value={value.canton} onChange={(e) => onChange({ canton: e.target.value })}>
            {CANTONS.map(c => <option key={c}>{c}</option>)}
          </Select>
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Année</label>
          <Input type="number" value={value.yearBuilt} onChange={setNum('yearBuilt')} placeholder="Ex: 1980" />
        </div>
        <div className="col-span-2">
          <label className="text-sm font-medium mb-1 block">Type de bâtiment</label>
          <Select
            value={value.buildingType}
            onChange={(e) => {
              const t = e.target.value as BuildingType
              onChange(isResidential(t) ? { buildingType: t } : { buildingType: t, nbApartments: '' })
            }}
          >
            {buildingTypeOrder.map(t => <option key={t} value={t}>{buildingTypeLabels[t]}</option>)}
          </Select>
        </div>
        {isResidential(value.buildingType) && (
          <div>
            <label className="text-sm font-medium mb-1 block">Appartements</label>
            <Input type="number" value={value.nbApartments} onChange={setNum('nbApartments')} placeholder="Ex: 12" />
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium mb-1 block">Surface bâtie (m²)</label>
          <Input type="number" value={value.builtArea} onChange={setNum('builtArea')} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Surface plancher (m²)</label>
          <Input type="number" value={value.floorArea} onChange={setNum('floorArea')} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Périmètre (ml)</label>
          <Input type="number" value={value.perimeter} onChange={setNum('perimeter')} />
          {perimetreDouteux && <p className="mt-1 text-[11px] text-amber-700">{perimetreDouteux}</p>}
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Terrain (m²)</label>
          <Input type="number" value={value.terrainArea} onChange={setNum('terrainArea')} />
        </div>
      </div>
    </div>
  )
}
