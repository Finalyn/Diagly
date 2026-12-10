import { lazy, Suspense, useEffect, useState, type HTMLAttributes, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Loader2, AlertCircle, AlertTriangle, Plus, X } from 'lucide-react'
import { Button, Input, Select } from '@/components/ui'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { AddressAutocomplete, type AddressSelection } from '@/components/AddressAutocomplete'
import { fetchRegistryInfo, type EntreeRegistre } from '@/lib/geoadmin'
import { cumulerLesBatiments } from '@/lib/base-cfc/batiments'
import { ChoixDepart, ImportFichier, type Depart } from '@/components/demarrage/Demarrage'
import { ImportPlans } from '@/components/demarrage/ImportPlans'
import { AVERTISSEMENT_VALEURS_PUBLIQUES, champsEnergie, lignesDeLaVariante, relevesACreer, type ImportPret } from '@/lib/demarrage'

// Leaflet et sa feuille de style pesent : la carte ne se charge qu'une fois une
// adresse saisie, pas a l'ouverture du formulaire.
const ProjectMap = lazy(() => import('@/components/ProjectMap').then((m) => ({ default: m.ProjectMap })))
import { perimeterWarning } from '@/lib/formulas'
import { buildingTypeLabels, type BuildingType } from '@/data/mock'
import { cn } from '@/lib/utils'
import { api, ApiError } from '@/lib/api'
import type { AggregationMode, ApiBaseCfc, ApiBatiment, ApiDiagnosticItem, ApiProject, DimensionSuivie, LicenceDuCompte, RoofType, SourcesDimensions } from '@/lib/api-types'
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
  /** L'EGID de l'entrée, quand un certificat le donne. */
  egid?: string | null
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
  egidPremiere?: string | null,
): ApiBatiment[] {
  const nombre = (v: Num) => (v === '' ? null : v)
  const premiere: ApiBatiment = {
    id: 'b-1',
    adresse: form.address || null,
    egid: egidPremiere ?? null,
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
      egid: b.egid ?? null,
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
  { key: 'builtArea', label: 'emprise' },
  { key: 'perimeter', label: 'périmètre' },
  { key: 'floorArea', label: 'surface de plancher' },
  { key: 'nbFloors', label: 'étages' },
]

/** D'où vient une valeur, dit en clair à côté de son nom. */
const PROVENANCE: Record<Origine, string> = { plans: 'lu sur les plans', registre: 'registre', defaut: 'par défaut' }

/**
 * Une section du formulaire : son titre et une phrase à gauche, ses champs à
 * droite. Sur un téléphone, l'un au-dessus de l'autre.
 */
function Section({ titre, texte, children, ...rest }: { titre: string; texte?: string; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  return (
    <section className="grid gap-x-12 gap-y-4 border-t py-8 md:grid-cols-[14rem_minmax(0,1fr)]" {...rest}>
      <div>
        <h2 className="text-[15px] font-semibold">{titre}</h2>
        {texte && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{texte}</p>}
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  )
}

/**
 * Un champ : son nom, sa provenance à droite si elle n'est pas la saisie, la
 * valeur, et une aide au besoin. `champ` donne l'ancre où ramener le curseur
 * quand il manque (allerAuChamp).
 */
function Champ({ champ, label, origine, unite, aide, className, children, ...rest }: {
  champ?: string
  label: string
  origine?: Origine
  unite?: string
  aide?: string
  className?: string
  children: ReactNode
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <div id={champ ? `champ-${champ}` : undefined} className={className} {...rest}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        {origine && <span className="text-[11px] text-muted-foreground">{PROVENANCE[origine]}</span>}
      </div>
      <div className="relative">
        {children}
        {unite && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{unite}</span>}
      </div>
      {aide && <p className="mt-1.5 text-xs text-muted-foreground">{aide}</p>}
    </div>
  )
}

/** Les champs de nombre, sans les flèches du navigateur. */
const NOMBRE = 'tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'

/*
 * Une seule page, sans étapes : l'adresse, le bâtiment, ses dimensions et les
 * réglages, puis « Créer le diagnostic ». Choisie dans la liste, l'adresse
 * remplit le reste depuis les registres ; on relit au lieu de saisir.
 */

// Champs requis : c'est ce qui déclenche la notification avant la création.
const REQUIRED: Record<number, { key: keyof FormState; label: string }[]> = {
  1: [
    { key: 'address', label: 'Adresse' },
    { key: 'postalCode', label: 'Code postal' },
    { key: 'city', label: 'Ville' },
    { key: 'canton', label: 'Canton' },
    { key: 'name', label: 'Nom du diagnostic' },
    { key: 'yearBuilt', label: 'Année de construction' },
    { key: 'nbFloors', label: "Nombre d'étages" },
    { key: 'nbApartments', label: 'Nombre de logements' },
    { key: 'builtArea', label: 'Emprise' },
    { key: 'floorArea', label: 'Surface de plancher' },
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
    { key: 'terrainArea', label: 'Surface du terrain', pourquoi: 'elle sert aux aménagements extérieurs' },
  ],
}

/** « Un champ est resté vide », « Deux champs sont restés vides »… */
function champsRestesVides(n: number) {
  if (n <= 1) return 'Un champ est resté vide'
  const mots = ['', '', 'Deux', 'Trois']
  return `${mots[n] ?? n} champs sont restés vides`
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
  /** L'adresse ne se trouve pas dans la liste : la fiche s'ouvre quand même, à remplir. */
  const [saisieLibre, setSaisieLibre] = useState(false)
  /** Code postal, ville et canton, repliés une fois l'adresse choisie, rouverts pour les corriger. */
  const [corrigerLieu, setCorrigerLieu] = useState(false)
  /** Le nom suit l'adresse tant qu'on ne l'a pas écrit soi-même. */
  const [nomSaisi, setNomSaisi] = useState(false)
  /** Les réglages rares (hauteur d'étage, vitrages, honoraires…), résumés en une ligne tant qu'on ne les ouvre pas. */
  const [reglagesOuverts, setReglagesOuverts] = useState(false)

  /**
   * Le point de départ : des plans (recommandé), les valeurs publiques ou
   * personnelles, ou un certificat énergétique. Tant qu'il n'est pas choisi,
   * l'écran propose les trois. Une lecture relue pré-remplit le formulaire ;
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
        primary.batiments = entreesALaCreation(primary.batiments, form, validExtras, importPret?.entrees?.[0]?.egid ?? importPret?.batiment.egid)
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
    if (!importPret?.releves.length && !importPret?.conseil?.aCreer.length) return 0
    setProgression('Création du diagnostic…')
    const { diagnostic } = await api.projects.createDiagnostic(projet.id, {})
    const base = await queryClient.fetchQuery({ queryKey: ['base-cfc'], queryFn: () => api.cfc.base(), staleTime: 60 * 60 * 1000 })
    const aCreer = relevesACreer(importPret, base, projet)
    const crees: { item: ApiDiagnosticItem; mesureIds: string[] }[] = []
    for (let i = 0; i < aCreer.length; i += 4) {
      const lot = aCreer.slice(i, i + 4)
      const res = await Promise.allSettled(lot.map((r) => api.diagnostics.createItem(diagnostic.id, r.item)))
      res.forEach((x, j) => {
        if (x.status !== 'fulfilled') return
        crees.push({ item: x.value.item, mesureIds: lot[j].mesureIds })
        // Une amélioration retenue (isolation périphérique) rend inutile la
        // réparation du même ouvrage : le devis ne compte que l'amélioration.
        if (lot[j].ameliore) void api.diagnostics.updateItem(x.value.item.id, { improvementReplaces: [x.value.item.id] }).catch(() => undefined)
      })
      setProgression(`Création des relevés ${Math.min(i + 4, aCreer.length)}/${aCreer.length}…`)
    }
    await creerLesVariantes(projet, crees, base)
    return crees.length
  }

  /**
   * Les variantes du rapport de conseil que le diagnostiqueur n'a pas retenues
   * deviennent des variantes du dossier : seulement leurs écarts avec la
   * variante retenue. Une variante refusée n'arrête pas les autres.
   */
  async function creerLesVariantes(projet: ApiProject, crees: { item: ApiDiagnosticItem; mesureIds: string[] }[], base: ApiBaseCfc) {
    const conseil = importPret?.conseil
    if (!conseil?.aCreer.length) return
    for (let i = 0; i < conseil.aCreer.length; i++) {
      const v = conseil.aCreer[i]
      setProgression(`Création des variantes ${i + 1}/${conseil.aCreer.length}…`)
      try {
        const { variant } = await api.variants.create(projet.id, {
          name: `${v.nom} (CECB)`.slice(0, 120),
          description: (v.description || null)?.slice(0, 4000) ?? null,
        })
        const lignes = lignesDeLaVariante(v, importPret!.releves, crees, base, projet, importPret!.fichier)
        for (const l of lignes) await api.variants.addLine(variant.id, l).catch(() => undefined)
      } catch { /* la variante se recrée à la main, dans l'onglet Variantes */ }
    }
    queryClient.invalidateQueries({ queryKey: ['variants', projet.id] })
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
    if (b.nom?.trim()) setNomSaisi(true)
    // Un certificat qui liste plusieurs EGID : les entrées d'un même bâtiment.
    // La première est l'adresse de la fiche, les suivantes les adresses
    // ajoutées, à compléter si le certificat ne les donne pas.
    const entreesLues = imp.entrees ?? []
    if (entreesLues.length > 1) {
      if (entreesLues[0].adresse) setForm((prev) => ({ ...prev, address: entreesLues[0].adresse!.trim() }))
      setExtras(entreesLues.slice(1).map((e) => ({
        ...emptyBuilding(),
        address: e.adresse?.trim() ?? '',
        postalCode: b.npa?.trim() ?? '',
        city: b.localite?.trim() ?? '',
        canton: canton && CANTONS.includes(canton) ? canton : 'VD',
        buildingType: b.type ?? 'LOGEMENT',
        egid: e.egid,
      })))
      setRegroupement('entrees')
    }
    setErrors(new Set())
    setImportPret(imp)
  }

  const clearError = (...keys: string[]) =>
    setErrors(prev => {
      if (!keys.some(k => prev.has(k))) return prev
      const next = new Set(prev)
      keys.forEach(k => next.delete(k))
      return next
    })

  const update = (field: keyof FormState, value: string | number) => {
    if (field === 'name') setNomSaisi(true)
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
      // Le nom suit l'adresse tant qu'on ne l'a pas écrit : on le change ensuite si on veut.
      name: nomSaisi ? prev.name : [sel.address, sel.city].filter(Boolean).join(', ') || prev.name,
      address: sel.address || prev.address,
      postalCode: sel.postalCode || prev.postalCode,
      city: sel.city || prev.city,
      canton: sel.canton || prev.canton,
    }))
    setCorrigerLieu(false)
    clearError('name', 'address', 'postalCode', 'city', 'canton')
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
          ? `${immeuble}Repris des registres fédéraux : relisez les valeurs marquées « registre ».${gardes ? ' Les mesures lues sur vos plans sont gardées.' : ''}`
          : gardes
            ? 'Adresse trouvée. Les mesures lues sur vos plans sont gardées.'
            : 'Adresse trouvée, mais les registres n’ont rien sur ce bâtiment : remplissez la fiche.',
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
    // Après le rendu : le champ peut s'ouvrir au même moment (le lieu replié).
    window.setTimeout(() => {
      const el = document.getElementById(`champ-${key}`)
        ?? document.querySelector<HTMLElement>(`[data-champ="${key}"]`)
      if (!el) return
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      // Le temps que le défilement s'achève : donner le focus avant le ramènerait.
      window.setTimeout(() => {
        const champ = el.matches('input, select, textarea') ? el : el.querySelector<HTMLElement>('input, select, textarea')
        champ?.focus({ preventScroll: true })
      }, 400)
    }, 0)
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

  /** Lance la création, si le compte a encore de quoi la faire. */
  const avancer = () => {
    if (manque) setError(`Cette création demande ${besoin} diagnostics, un par bâtiment, et votre compte en a ${licence?.solde ?? 0}. Retirez des bâtiments, ou commandez des diagnostics avant de la lancer.`)
    else { setError(null); create.mutate() }
  }

  const creer = () => {
    // Sans adresse, la liste de tout ce qui manque ne dit pas par où commencer.
    if (!form.address.trim()) {
      setErrors(new Set(['address']))
      setStepError('Choisissez d’abord l’adresse dans la liste : elle remplit le reste.')
      allerAuChamp('address')
      return
    }
    if (!validateStep(1)) return
    // Les oublis ne bloquent pas, ils se confirment, et une seule fois.
    if (!confirmees.has(1) && facultatifsVides(1).length > 0) { setDemandeOubli(1); return }
    avancer()
  }

  const errCls = (key: keyof FormState) =>
    errors.has(key as string) ? 'border-red-400 focus-visible:ring-red-300' : ''

  /** Code postal, localité et canton : repliés en une ligne, sauf pour les corriger. */
  const lieuOuvert = corrigerLieu || saisieLibre || ['postalCode', 'city', 'canton'].some(k => errors.has(k))
  // Garde-fou : les données de registre couvrent parfois un îlot entier, pas le bâtiment.
  const perimetreDouteux = perimeterWarning(n(form.perimeter) || null, n(form.builtArea) || null)

  /** Les champs des métrés qui tiennent encore une valeur des registres publics. */
  const depuisLeRegistre = CHAMPS_DES_METRES
    .filter((c) => origines[c.key] === 'registre' && !isEmpty(form[c.key]))
    .map((c) => c.label)

  return (
    <div className="max-w-4xl mx-auto">
      <header className="mb-8">
        <button
          type="button"
          onClick={() => (depart ? (setImportPret(null), setDepart(null)) : navigate(-1))}
          disabled={create.isPending}
          className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />{depart ? 'Point de départ' : 'Retour'}
        </button>
        <h1 className="text-2xl font-semibold tracking-tight">{operationId ? 'Ajouter un bâtiment' : 'Nouveau diagnostic'}</h1>
        <p className="mt-1 text-muted-foreground">
          {!depart
            ? 'Comment voulez-vous commencer ?'
            : importPret
              ? (importPret.plans
                ? `Pré-rempli depuis vos plans (${importPret.fichier}) : vérifiez chaque valeur.`
                : `Pré-rempli depuis « ${importPret.fichier} » : vérifiez chaque valeur.`)
              : depart === 'zero'
                ? 'À partir de l’adresse, avec les valeurs publiques ou les vôtres.'
                : depart === 'plans' ? 'À partir des plans' : depart === 'cecb' ? 'À partir d’un certificat énergétique' : 'À partir d’un document'}
        </p>
      </header>

      {!depart && <ChoixDepart onChoisir={setDepart} />}
      {depart === 'plans' && !importPret && (
        <ImportPlans onRetour={() => setDepart(null)} onPret={appliquerImport} />
      )}
      {depart === 'cecb' && !importPret && (
        <ImportFichier onRetour={() => setDepart(null)} onPret={appliquerImport} />
      )}

      {(depart === 'zero' || importPret) && <>
        <Section
          titre="Adresse"
          texte="Choisie dans la liste, elle situe le bâtiment au registre fédéral, qui remplit le reste."
          data-visite="adresse"
        >
          <div data-champ="address">
            <AddressAutocomplete
              autoFocus={!importPret}
              value={form.address}
              onChange={v => update('address', v)}
              onSelect={handleAddressSelect}
              invalid={errors.has('address')}
              placeholder="Rue et numéro, localité"
            />
          </div>

          {enriching && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />Lecture des registres fédéraux…
            </p>
          )}
          {!enriching && enrichNote && (
            <p className="text-sm text-muted-foreground">
              {enrichNote}
              {entrees && (
                <button type="button" onClick={garderLEntreeSeule} className="ml-1 font-medium text-primary hover:underline">
                  Ne garder que {entrees.liste.find(e => e.egid === entrees.choisie)?.adresse ?? "l'entrée choisie"}
                </button>
              )}
            </p>
          )}

          {lieuOuvert ? (
            <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_minmax(0,6rem)] gap-3">
              <Champ champ="postalCode" label="NPA">
                <Input value={form.postalCode} onChange={e => update('postalCode', e.target.value)} placeholder="1006" maxLength={4} className={errCls('postalCode')} />
              </Champ>
              <Champ champ="city" label="Localité">
                <Input value={form.city} onChange={e => update('city', e.target.value)} placeholder="Lausanne" className={errCls('city')} />
              </Champ>
              <Champ champ="canton" label="Canton">
                <Select value={form.canton} onChange={e => update('canton', e.target.value)} className={errCls('canton')}>
                  {CANTONS.map(c => <option key={c}>{c}</option>)}
                </Select>
              </Champ>
            </div>
          ) : form.city.trim() ? (
            <p className="text-sm text-muted-foreground">
              {[form.postalCode, form.city].filter(Boolean).join(' ')}, {form.canton}
              {form.parcelNumber && ` · parcelle n°${form.parcelNumber}`}
              <button type="button" onClick={() => setCorrigerLieu(true)} className="ml-2 font-medium text-primary hover:underline">Corriger</button>
            </p>
          ) : !enriching && (
            <button type="button" onClick={() => setSaisieLibre(true)} className="text-sm font-medium text-primary hover:underline">
              Adresse introuvable ? La saisir à la main
            </button>
          )}

          {/* Une adresse choisie dans une liste remplit la fiche d'un coup, et
              rien ne dit qu'elle désigne le bon bâtiment : deux entrées voisines
              portent souvent le même numéro. La carte répond à cette question au
              moment où elle se pose, avant que le diagnostiqueur ne se déplace. */}
          {form.address.trim() && form.city.trim() && (
            <div data-visite="carte">
              <div className="relative h-56 overflow-hidden rounded-xl border sm:h-64">
                <Suspense fallback={
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin" />
                  </div>
                }>
                  <ProjectMap address={form.address} postalCode={form.postalCode} city={form.city} canton={form.canton} />
                </Suspense>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Vérifiez que le repère tombe sur le bâtiment à diagnostiquer.</p>
            </div>
          )}
        </Section>

        <Section
          titre="Bâtiment"
          texte="Repris des registres quand l’adresse y figure. Corrigez ce que vous savez mieux."
          data-visite="fiche"
        >
          <Champ champ="name" label="Nom du diagnostic" data-visite="nom">
            <Input value={form.name} onChange={e => update('name', e.target.value)} placeholder="Ex : Résidence du Lac" className={errCls('name')} />
          </Champ>
          <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
            <Champ label="Type" className="col-span-2 sm:col-span-1">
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
            </Champ>
            <Champ champ="yearBuilt" label="Construit en" origine={origines.yearBuilt}>
              <Input type="number" inputMode="numeric" value={form.yearBuilt} onChange={e => updateNum('yearBuilt', e.target.value)} placeholder="1980" className={cn(NOMBRE, errCls('yearBuilt'))} />
            </Champ>
            <Champ champ="renovationYear" label="Rénové en">
              <Input type="number" inputMode="numeric" value={form.renovationYear} onChange={e => updateNum('renovationYear', e.target.value)} placeholder="Jamais" className={NOMBRE} />
            </Champ>
            <Champ
              champ="nbFloors"
              label="Étages"
              origine={origines.nbFloors}
            >
              <Input type="number" inputMode="numeric" value={form.nbFloors} onChange={e => updateNum('nbFloors', e.target.value)} placeholder="4" className={cn(NOMBRE, errCls('nbFloors'))} />
            </Champ>
            {isResidential(form.buildingType) && (
              <Champ champ="nbApartments" label="Logements" origine={origines.nbApartments}>
                <Input type="number" inputMode="numeric" value={form.nbApartments} onChange={e => updateNum('nbApartments', e.target.value)} placeholder="12" className={cn(NOMBRE, errCls('nbApartments'))} />
              </Champ>
            )}
            <Champ champ="roofType" label="Toiture" origine={origines.roofType}>
              <Select value={form.roofType} onChange={e => update('roofType', e.target.value)}>
                <option value="">À préciser</option>
                <option value="PLATE">Plate</option>
                <option value="PENTE">En pente</option>
                <option value="MIXTE">Mixte</option>
              </Select>
            </Champ>
          </div>
        </Section>

        <Section titre="Dimensions" texte="Les métrés en partent. Vos mesures valent mieux que les estimations publiques.">
          <div className="grid grid-cols-2 gap-x-4 gap-y-5">
            <Champ champ="builtArea" label="Emprise" unite="m²" origine={origines.builtArea}>
              <Input type="number" inputMode="decimal" value={form.builtArea} onChange={e => updateNum('builtArea', e.target.value)} placeholder="450" className={cn(NOMBRE, 'pr-10', errCls('builtArea'))} />
            </Champ>
            <Champ champ="floorArea" label="Surface de plancher" unite="m²" origine={origines.floorArea}>
              <Input type="number" inputMode="decimal" value={form.floorArea} onChange={e => updateNum('floorArea', e.target.value)} placeholder="1800" className={cn(NOMBRE, 'pr-10', errCls('floorArea'))} />
            </Champ>
            <Champ champ="perimeter" label="Périmètre" unite="m" origine={origines.perimeter}>
              <Input type="number" inputMode="decimal" value={form.perimeter} onChange={e => updateNum('perimeter', e.target.value)} placeholder="90" className={cn(NOMBRE, 'pr-10', errCls('perimeter'))} />
            </Champ>
            <Champ champ="terrainArea" label="Terrain" unite="m²" origine={origines.terrainArea}>
              <Input type="number" inputMode="decimal" value={form.terrainArea} onChange={e => updateNum('terrainArea', e.target.value)} placeholder="800" className={cn(NOMBRE, 'pr-10')} />
            </Champ>
          </div>
          {perimetreDouteux && (
            <p className="flex gap-2 text-xs leading-relaxed text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{perimetreDouteux}
            </p>
          )}
          {/* Redit sous les valeurs qu'il concerne : c'est d'elles que partent tous les métrés. */}
          {depuisLeRegistre.length > 0 && (
            <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span>Repris des registres : {depuisLeRegistre.join(', ')}. {AVERTISSEMENT_VALEURS_PUBLIQUES}</span>
            </p>
          )}
        </Section>

        {/* Les réglages qu'on change rarement : une ligne qui les résume, et on
            les ouvre au besoin. */}
        <Section titre="Réglages" texte="Valeurs par défaut, tant que vous n’avez pas mieux.">
          {reglagesOuverts ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
              <Champ label="Hauteur d’étage" unite="m" origine={origines.floorHeight}>
                <Input type="number" inputMode="decimal" step="0.1" value={form.floorHeight} onChange={e => updateNum('floorHeight', e.target.value)} className={cn(NOMBRE, 'pr-10')} />
              </Champ>
              <Champ label="Cages d’escalier" origine={origines.nbStaircases}>
                <Input type="number" inputMode="numeric" value={form.nbStaircases} onChange={e => updateNum('nbStaircases', e.target.value)} className={NOMBRE} />
              </Champ>
              <Champ label="Vitrages" unite="%" origine={origines.windowPct} aide="Part de la façade.">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={60}
                  value={Math.round(form.windowPct * 100)}
                  onChange={e => update('windowPct', Math.min(60, Math.max(0, Number(e.target.value) || 0)) / 100)}
                  className={cn(NOMBRE, 'pr-10')}
                />
              </Champ>
              <Champ label="Surface de façade" unite="m²" origine={origines.facadeArea} aide="Calculée du périmètre si vide.">
                <Input type="number" inputMode="decimal" value={form.facadeArea} onChange={e => updateNum('facadeArea', e.target.value)} placeholder="Calculée" className={cn(NOMBRE, 'pr-10')} />
              </Champ>
              <Champ label="Honoraires" unite="%">
                <Input type="number" inputMode="decimal" value={form.honoraryPct} onChange={e => updateNum('honoraryPct', e.target.value)} className={cn(NOMBRE, 'pr-10')} />
              </Champ>
              <Champ label="Réserve" unite="%">
                <Input type="number" inputMode="decimal" value={form.reservePct} onChange={e => updateNum('reservePct', e.target.value)} className={cn(NOMBRE, 'pr-10')} />
              </Champ>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Étages de {String(form.floorHeight).replace('.', ',')} m, {form.nbStaircases || 1} cage{Number(form.nbStaircases) > 1 ? 's' : ''},{' '}
              {Math.round(form.windowPct * 100)} % de vitrages, honoraires {form.honoraryPct} %, réserve {form.reservePct} %.
              <button type="button" onClick={() => setReglagesOuverts(true)} className="ml-2 font-medium text-primary hover:underline">Modifier</button>
            </p>
          )}
        </Section>

        {!operationId && (
          <Section titre="Autres adresses" texte="Les autres entrées du même immeuble, ou d’autres bâtiments du mandat.">
            {extras.map((b, i) => (
              <ExtraBuildingCard key={i} index={i} value={b} onChange={(patch) => updateExtra(i, patch)} onRemove={() => removeExtra(i)} />
            ))}
            {extras.some(b => b.address && b.city) && (
              <div>
                <p className="mb-2 text-sm font-medium">Ces adresses sont…</p>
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
                <p className="mt-2 text-xs text-muted-foreground">
                  {regroupement === 'entrees'
                    ? 'Un seul dossier et un seul relevé sur site. Une entrée qui diffère reçoit son exception pendant la visite.'
                    : 'Un dossier et un relevé par bâtiment.'}
                </p>
              </div>
            )}
            <Button type="button" variant="outline" size="sm" onClick={addExtra}>
              <Plus className="mr-1.5 h-4 w-4" />Ajouter une adresse
            </Button>
          </Section>
        )}

        {/* Ce que la création engage, et le bouton. */}
        <div className="border-t pb-10 pt-6">
          {stepError && (
            <p className="mb-3 flex items-center gap-2 text-sm text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0" />{stepError}
            </p>
          )}
          {error && <p className="mb-3 text-sm text-red-700">{error}</p>}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-md text-sm text-muted-foreground" data-visite="creation-engagement">
              {licence && !licence.illimite && (
                <>Utilise {besoin > 1 ? `${besoin} diagnostics, un par bâtiment` : '1 diagnostic'} ({libelleDuSolde(licence).toLowerCase()}).{' '}</>
              )}
              {importPret?.plans && importPret.plans.fichiers.length > 0 && (
                <>{importPret.plans.fichiers.length > 1 ? `Les ${importPret.plans.fichiers.length} plans rejoindront` : 'Le plan rejoindra'} le dossier.{' '}</>
              )}
              {importPret && importPret.releves.length > 0 && (
                <>{importPret.releves.length} relevé{importPret.releves.length > 1 ? 's seront créés' : ' sera créé'} avec lui.{' '}</>
              )}
              L’adresse ne se modifie plus une fois le diagnostic créé.
            </p>
            <button
              type="button"
              disabled={create.isPending}
              onClick={creer}
              data-visite="creer"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0167EA] px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(1,103,234,0.7)] transition-colors hover:bg-[#0154c4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0167EA]/40 focus-visible:ring-offset-2 disabled:opacity-60 sm:min-w-52"
            >
              {create.isPending
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{progression ?? 'Création…'}</>
                : 'Créer le diagnostic'}
            </button>
          </div>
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
              {champsRestesVides(facultatifsVides(demandeOubli ?? 1).length)}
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
