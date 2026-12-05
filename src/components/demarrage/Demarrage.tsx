/**
 * Les quatre façons de commencer un diagnostic, et la relecture d'un fichier
 * lu par l'IA.
 *
 * Les plans d'architecte viennent en premier : c'est le départ recommandé,
 * parce que les métrés de chaque ouvrage partent de quelques chiffres du
 * bâtiment (périmètre, emprise, étages, hauteur d'étage, vitrages), et que des
 * plans à l'échelle les donnent mesurés (voir ImportPlans.tsx).
 *
 * Les valeurs publiques ou personnelles restent le chemin de toujours :
 * l'adresse, puis les registres fédéraux. La carte le dit sans détour : ces
 * valeurs sont des estimations, et les métrés qui en découlent aussi.
 *
 * Les deux derniers départs partent d'un fichier : un document quelconque
 * (ancien rapport, relevé Excel, état des lieux Word ou PDF) ou un certificat
 * énergétique CECB. L'IA en tire le bâtiment et les éléments ; rien n'est
 * créé avant que le diagnostiqueur ait relu, corrigé un article, un état, ou
 * décoché ce qu'il ne veut pas reprendre.
 */
import { useMemo, useRef, useState } from 'react'
import { PenLine, FileText, Zap, Upload, Loader2, AlertCircle, AlertTriangle, ArrowLeft, ArrowRight, RotateCcw, Ruler } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle, Select } from '@/components/ui'
import { api, ApiError } from '@/lib/api'
import { useBaseCfc } from '@/lib/base-cfc/requete'
import { buildingTypeLabels } from '@/data/mock'
import { cn } from '@/lib/utils'
import type { ApiBaseCfc, BatimentLu, ElementState, LectureCecb, LectureDocument, ModeMesureCecb, VarianteCecbLue } from '@/lib/api-types'
import {
  AVERTISSEMENT_VALEURS_PUBLIQUES, aUneAmelioration, chaineDeVariantes, lettreDeClasse,
  type ImportPret, type ReleveRetenu, type SourceImport,
} from '@/lib/demarrage'
import { ouvrageDeLArticle } from '@/lib/base-cfc/pont'
import { MENTION_CECB } from '@/lib/marque-cecb'

/** « zero » garde son nom d'origine : c'est le départ par les valeurs publiques ou personnelles. */
export type Depart = 'plans' | 'zero' | SourceImport

// ---------------------------------------------------------------- choix

interface Choix {
  id: Depart
  icone: typeof PenLine
  titre: string
  texte: string
  detail: string
  action: string
  recommande?: boolean
  /** Le détail est une mise en garde, à ne pas lire en passant. */
  avertissement?: boolean
}

const CHOIX: Choix[] = [
  {
    id: 'plans', icone: Ruler, titre: 'Commencer avec des plans', recommande: true,
    texte: 'Les plans d’architecte à l’échelle : étages, façades, coupe. En PDF ou en photos.',
    detail: 'L’IA y lit les mesures du bâtiment (périmètre, emprise, étages, hauteur d’étage, vitrages) : les métrés partent de vos plans, pas d’estimations. Les plans sont rangés dans le dossier.',
    action: 'Déposer les plans',
  },
  {
    id: 'zero', icone: PenLine, titre: 'Valeurs publiques ou personnelles',
    texte: 'Saisissez l’adresse : les registres fédéraux proposent l’année, les surfaces et les étages, que vous pouvez remplacer par vos propres valeurs.',
    detail: AVERTISSEMENT_VALEURS_PUBLIQUES, avertissement: true,
    action: 'Saisir l’adresse',
  },
  {
    id: 'document', icone: FileText, titre: 'Importer un document',
    texte: 'Un ancien rapport, un relevé Excel, un état des lieux Word ou PDF.',
    detail: 'Le bâtiment et les éléments décrits sont repris, avec leur état, pour être vérifiés sur place.',
    action: 'Choisir le fichier',
  },
  {
    id: 'cecb', icone: Zap, titre: 'Ajout via CECB Plus',
    texte: 'Le certificat énergétique cantonal (CECB®) du bâtiment, en PDF.',
    detail: 'Le bâtiment, l’étiquette énergétique et les éléments visés par les mesures. D’un rapport de conseil CECB Plus, vous choisissez la variante : ses mesures deviennent les relevés, les autres variantes des variantes du dossier.',
    action: 'Choisir le fichier',
  },
]

export function ChoixDepart({ onChoisir }: { onChoisir: (d: Depart) => void }) {
  return (
    <div className="space-y-3">
      {/* Deux par deux : sur quatre colonnes, dans la largeur du formulaire,
          les textes tenaient sur des colonnes de quelques mots. Sur iPad debout
          (« tablette »), les départs s'empilent : à côté du menu, même deux
          colonnes restaient trop étroites. */}
      <div className="grid gap-3 md:grid-cols-2 tablette:grid-cols-1" data-visite="creation-departs">
        {CHOIX.map((c) => (
          <button
            key={c.id}
            data-visite={`depart-${c.id}`}
            onClick={() => onChoisir(c.id)}
            className={cn(
              'group flex flex-col rounded-2xl border bg-card p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_40px_-16px_rgba(0,0,0,0.18)]',
              c.recommande ? 'border-[#0167EA]/25 hover:border-[#0167EA]/50' : 'border-black/[0.08] hover:border-blue-200',
            )}
          >
            <span className="flex items-start justify-between gap-3">
              <span className={cn(
                'flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
                c.recommande ? 'bg-[#0167EA]/10 text-[#0167EA]' : 'bg-neutral-900/[0.04] text-muted-foreground group-hover:bg-blue-50 group-hover:text-blue-600',
              )}>
                <c.icone className="h-5 w-5" strokeWidth={1.6} />
              </span>
              {c.recommande && (
                <span className="rounded-full bg-[#0167EA]/10 px-2 py-0.5 text-[11px] font-medium text-[#0167EA]">Recommandé</span>
              )}
            </span>
            <span className="mt-4 text-base font-semibold">{c.titre}</span>
            <span className="mt-1 text-sm text-muted-foreground">{c.texte}</span>
            {c.avertissement ? (
              <span className="mt-3 flex gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>{c.detail}</span>
              </span>
            ) : (
              <span className="mt-3 border-t border-black/[0.06] pt-3 text-xs text-muted-foreground">{c.detail}</span>
            )}
            <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-foreground">
              {c.action}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        ))}
      </div>
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <img src="/diagly-mark.svg" alt="" className="h-3.5 w-3.5" />
        Les fichiers sont lus par l’assistant Diagly. Vous relisez tout avant que le diagnostic soit créé.
      </p>
    </div>
  )
}

// ---------------------------------------------------------------- import

type Lecture =
  | { source: 'document'; fichier: string; data: LectureDocument }
  | { source: 'cecb'; fichier: string; data: LectureCecb }

export function ImportFichier({ source, onRetour, onPret }: { source: SourceImport; onRetour: () => void; onPret: (imp: ImportPret) => void }) {
  const [lecture, setLecture] = useState<Lecture | null>(null)
  const [enCours, setEnCours] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [survol, setSurvol] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const lire = async (file: File) => {
    setErreur(null); setEnCours(file.name)
    try {
      if (source === 'cecb') {
        const r = await api.demarrage.cecb(file)
        if (!r.configured) throw new Error('La lecture par l’assistant n’est pas activée sur ce serveur.')
        if (!r.lecture) {
          throw new Error(r.tronque
            ? 'Le rapport est trop long pour être lu en une fois. Retirez les annexes qui ne décrivent ni le bâtiment ni les variantes.'
            : 'Le certificat n’a pas pu être lu. Vérifiez qu’il s’agit d’un PDF lisible, et non d’un scan flou.')
        }
        if (!r.lecture.estUnCertificat) throw new Error('Ce PDF ne ressemble pas à un certificat énergétique.')
        setLecture({ source: 'cecb', fichier: file.name, data: r.lecture })
      } else {
        const r = await api.demarrage.document(file)
        if (!r.configured) throw new Error('La lecture par l’assistant n’est pas activée sur ce serveur.')
        if (!r.lecture) throw new Error(r.tronque ? 'Le document est trop long pour être lu en une fois. Essayez avec la partie qui décrit le bâtiment.' : 'Le document n’a pas pu être lu.')
        if (!r.lecture.estUnBatiment) throw new Error('Ce document ne semble décrire aucun bâtiment.')
        setLecture({ source: 'document', fichier: file.name, data: r.lecture })
      }
    } catch (e) {
      setErreur(e instanceof ApiError || e instanceof Error ? e.message : 'Lecture impossible.')
    } finally { setEnCours(null) }
  }

  if (lecture) {
    return <Relecture lecture={lecture} onRecommencer={() => setLecture(null)} onPret={onPret} />
  }

  const accept = source === 'cecb' ? 'application/pdf,.pdf' : '.pdf,.docx,.xlsx,.xlsm,.csv,.txt'
  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-0 border-b border-black/[0.06] px-5 py-3.5">
        <CardTitle className="text-base">{source === 'cecb' ? 'Ajout via CECB Plus' : 'Importer un document'}</CardTitle>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {source === 'cecb'
            ? 'Le certificat énergétique cantonal (CECB®) ou le rapport de conseil CECB Plus, en PDF. Le bâtiment, l’étiquette et les mesures sont repris.'
            : 'Ancien rapport, relevé Excel, état des lieux Word ou PDF. Le bâtiment et les éléments décrits sont repris.'}
        </p>
      </CardHeader>
      <CardContent className="space-y-4 p-5">
        <div
          onDragOver={(e) => { e.preventDefault(); setSurvol(true) }}
          onDragLeave={() => setSurvol(false)}
          onDrop={(e) => { e.preventDefault(); setSurvol(false); const f = e.dataTransfer.files?.[0]; if (f && !enCours) lire(f) }}
          className={cn('flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors',
            survol ? 'border-blue-400 bg-blue-50/50' : 'border-black/[0.1] bg-neutral-50/50')}
        >
          {enCours ? (
            <>
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              <p className="mt-3 text-sm font-medium">Lecture de « {enCours} »</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {source === 'cecb'
                  ? 'L’assistant Diagly lit le certificat et le rapproche de votre base. Un rapport de conseil CECB Plus demande plusieurs minutes : vous pouvez rester sur cette page.'
                  : 'L’assistant Diagly lit le document et le rapproche de votre base. Quelques secondes, parfois une minute.'}
              </p>
            </>
          ) : (
            <>
              <Upload className="h-7 w-7 text-muted-foreground" strokeWidth={1.5} />
              <p className="mt-3 text-sm font-medium">Déposez le fichier ici</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {source === 'cecb' ? 'PDF, 12 Mo au plus' : 'PDF, Word (.docx), Excel (.xlsx), CSV. 12 Mo au plus.'}
              </p>
              <Button variant="outline" className="mt-4" onClick={() => input.current?.click()}>Choisir un fichier</Button>
            </>
          )}
          <input ref={input} type="file" accept={accept} className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) lire(f) }} />
        </div>
        {erreur && (
          <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{erreur}</p>
        )}
        {source === 'cecb' && <p className="text-[11px] leading-relaxed text-muted-foreground">{MENTION_CECB}</p>}
        <div className="flex justify-start">
          <Button variant="ghost" onClick={onRetour} disabled={!!enCours}><ArrowLeft className="h-4 w-4" />Changer de point de départ</Button>
        </div>
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------- relecture

const ETATS: { v: ElementState | ''; label: string }[] = [
  { v: '', label: 'Non évalué' }, { v: 'TRES_BON', label: 'Très bon' }, { v: 'BON', label: 'Bon' },
  { v: 'MOYEN', label: 'Moyen' }, { v: 'MAUVAIS', label: 'Mauvais' },
]

interface Ligne {
  cle: number
  source: string
  remarque: string | null
  annee: number | null
  articleId: string
  etapeNumero: number | null
  etat: ElementState | ''
  garder: boolean
  priorite?: string | null
  /** Rapport de conseil : la variante qui introduit la mesure, et la mesure. */
  variante?: string
  mesureId?: string
  mode?: ModeMesureCecb
  quantite?: number | null
  unite?: 'm2' | 'ml' | 'pce' | null
  element?: string | null
  cout?: number | null
}

const enReleve = (l: Ligne): ReleveRetenu => ({
  articleId: l.articleId, etapeNumero: l.etapeNumero!, etat: l.etat || null, remarque: l.remarque, annee: l.annee,
  source: l.source,
  ...(l.mesureId ? { mesureId: l.mesureId, mode: l.mode, quantite: l.quantite ?? null, unite: l.unite ?? null } : {}),
})
const chf = (n: number) => `${Math.round(n).toLocaleString('fr-CH')} CHF`

function champsBatiment(b: BatimentLu): [string, string][] {
  const l: [string, string | number | null | undefined][] = [
    ['Nom', b.nom],
    ['Adresse', [b.adresse, [b.npa, b.localite].filter(Boolean).join(' '), b.canton && `(${b.canton})`].filter(Boolean).join(', ').replace(', (', ' (')],
    ['EGID', b.egid],
    ['Type', b.type ? buildingTypeLabels[b.type] : null],
    ['Construction', b.anneeConstruction],
    ['Rénovation', b.anneeRenovation],
    ['Logements', b.nbLogements],
    ['Étages', b.nbEtages],
    ['Cages d’escalier', b.nbCages],
    ['Surface de plancher', b.surfacePlancher != null ? `${b.surfacePlancher} m²` : null],
    ['Surface bâtie', b.surfaceBatie != null ? `${b.surfaceBatie} m²` : null],
    ['Terrain', b.surfaceTerrain != null ? `${b.surfaceTerrain} m²` : null],
    ['Périmètre', b.perimetre != null ? `${b.perimetre} m` : null],
  ]
  return l.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => [k, String(v)])
}

function Relecture({ lecture, onRecommencer, onPret }: { lecture: Lecture; onRecommencer: () => void; onPret: (imp: ImportPret) => void }) {
  const baseQuery = useBaseCfc()
  const base = baseQuery.data
  const [lignes, setLignes] = useState<Ligne[]>(() => {
    if (lecture.source === 'document') {
      return lecture.data.elements.map((e, i) => ({
        cle: i, source: e.source, remarque: e.remarque, annee: e.annee,
        articleId: e.articleId ?? '', etapeNumero: e.etapeNumero, etat: e.etat ?? '', garder: !!e.articleId,
      }))
    }
    if (lecture.data.variantes?.length) {
      // Toutes les mesures de toutes les variantes : celles de la variante
      // retenue s'affichent, les corrections valent aussi pour les autres.
      let cle = 0
      return lecture.data.variantes.flatMap((v) => v.mesures.map((m) => ({
        cle: cle++, source: m.label, remarque: m.remarque, annee: m.annee,
        articleId: m.articleId ?? '', etapeNumero: m.etapeNumero,
        // Remplacer quand même suppose un élément vu sain : bon, s'il n'est pas dit.
        etat: m.mode === 'MAUVAIS' ? 'MAUVAIS' as const : m.etat ?? (m.mode === 'REMPLACEMENT' ? 'BON' as const : ''),
        garder: !!m.articleId,
        variante: v.code, mesureId: m.id,
        // Un élément mauvais qu'on remplace, c'est l'état mauvais tout court.
        mode: m.mode === 'REMPLACEMENT' && m.etat === 'MAUVAIS' ? 'MAUVAIS' as const : m.mode, quantite: m.quantite, unite: m.unite, element: m.element, cout: m.cout,
      })))
    }
    return lecture.data.mesures.map((m, i) => ({
      cle: i, source: m.label, remarque: null, annee: null, priorite: m.priorite,
      articleId: m.articleId ?? '', etapeNumero: m.etapeNumero, etat: '', garder: !!m.articleId,
    }))
  })
  const variantes = useMemo(() => (lecture.source === 'cecb' ? lecture.data.variantes ?? [] : []), [lecture])
  const conseil = variantes.length > 0
  // Aucune variante n'est retenue d'office : c'est le choix du diagnostiqueur.
  const [retenue, setRetenue] = useState<string | null>(variantes.length === 1 ? variantes[0].code : null)
  const chaine = useMemo(() => (retenue ? chaineDeVariantes(variantes, retenue) : []), [variantes, retenue])
  // Les autres variantes à créer en variantes du dossier : d'office, celles qui
  // vont plus loin que la retenue (elles la reprennent).
  const [aCreer, setACreer] = useState<Set<string>>(new Set())
  const retenir = (code: string) => {
    setRetenue(code)
    setACreer(new Set(variantes.filter((v) => v.code !== code && chaineDeVariantes(variantes, v.code).includes(code)).map((v) => v.code)))
  }
  const poser = (cle: number, p: Partial<Ligne>) => setLignes((l) => l.map((x) => (x.cle === cle ? { ...x, ...p } : x)))

  const articles = useMemo(() => [...(base?.articles ?? [])].filter((a) => a.actif).sort((a, b) => a.cfcCode.localeCompare(b.cfcCode, 'fr', { numeric: true })), [base])
  const visibles = conseil ? lignes.filter((l) => l.variante && chaine.includes(l.variante)) : lignes
  const retenues = visibles.filter((l) => l.garder && l.articleId && l.etapeNumero)
  const champs = champsBatiment(lecture.data.batiment)
  const confiance = lecture.data.confiance

  const valider = () => onPret({
    source: lecture.source,
    fichier: lecture.fichier,
    batiment: lecture.data.batiment,
    energie: lecture.source === 'cecb' ? lecture.data.energie : null,
    mesures: lecture.source === 'cecb' ? lecture.data.mesures.map((m) => ({ label: m.label, priorite: m.priorite })) : [],
    confiance,
    releves: retenues.map(enReleve),
    entrees: lecture.source === 'cecb' && (lecture.data.entrees?.length ?? 0) > 1 ? lecture.data.entrees : undefined,
    conseil: conseil && retenue ? {
      retenue: { code: retenue, nom: variantes.find((v) => v.code === retenue)?.nom ?? `Variante ${retenue}` },
      variantes,
      aCreer: variantes.filter((v) => aCreer.has(v.code)).map((v) => {
        const sienne = chaineDeVariantes(variantes, v.code)
        return {
          code: v.code, nom: v.nom,
          description: [v.description, resumeDeVariante(v)].filter(Boolean).join(' '),
          mesures: lignes.filter((l) => l.variante && sienne.includes(l.variante) && l.garder && l.articleId && l.etapeNumero).map(enReleve),
        }
      }),
      remarques: lecture.source === 'cecb' ? lecture.data.remarques ?? [] : [],
    } : undefined,
  })
  const remarques = lecture.source === 'cecb' ? lecture.data.remarques ?? [] : []
  const entrees = lecture.source === 'cecb' ? lecture.data.entrees ?? [] : []

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 border-b border-black/[0.06] px-5 py-3.5">
          <div className="min-w-0">
            <CardTitle className="text-base">Ce que l’assistant a lu</CardTitle>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              « {lecture.fichier} »{confiance ? ` · lecture ${confiance === 'high' ? 'sûre' : confiance === 'medium' ? 'à vérifier' : 'incertaine'}` : ''}
            </p>
          </div>
          <Button size="sm" variant="ghost" className="shrink-0" onClick={onRecommencer}><RotateCcw className="h-3.5 w-3.5" />Autre fichier</Button>
        </CardHeader>
        <CardContent className="space-y-5 p-5">
          {lecture.source === 'document' && lecture.data.resume && <p className="text-sm text-muted-foreground">{lecture.data.resume}</p>}

          <section>
            <h3 className="mb-2 text-sm font-semibold">Bâtiment</h3>
            {champs.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune information sur le bâtiment. Vous la saisirez à l’étape suivante.</p>
            ) : (
              <dl className="grid gap-x-6 sm:grid-cols-2">
                {champs.map(([k, v]) => (
                  <div key={k} className="flex items-baseline justify-between gap-3 border-b border-black/[0.05] py-2 text-sm">
                    <dt className="text-muted-foreground">{k}</dt><dd className="text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            <p className="mt-2 text-xs text-muted-foreground">Ces valeurs pré-remplissent le formulaire, où vous les corrigez. En y choisissant l’adresse dans la liste proposée, les registres fédéraux complètent le reste.</p>
          </section>

          {entrees.length > 1 && (
            <section className="border-t border-black/[0.06] pt-5">
              <h3 className="mb-2 text-sm font-semibold">{entrees.length} entrées</h3>
              <ul className="space-y-1 text-sm">
                {entrees.map((e, i) => (
                  <li key={i} className="flex justify-between gap-3 border-b border-black/[0.05] py-1.5">
                    <span>{e.adresse ?? <span className="text-muted-foreground">Adresse à compléter</span>}</span>
                    {e.egid && <span className="text-muted-foreground">EGID {e.egid}</span>}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">Un seul bâtiment : un relevé pour l’ensemble, une exception par entrée qui diffère.</p>
            </section>
          )}

          {lecture.source === 'cecb' && <EtiquetteLue energie={lecture.data.energie} />}

          {remarques.length > 0 && (
            <section className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <p className="flex items-center gap-1.5 font-medium"><AlertTriangle className="h-4 w-4 text-amber-600" />À vérifier dans le rapport</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed">
                {remarques.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </section>
          )}
        </CardContent>
      </Card>

      {conseil && (
        <ChoixVariante variantes={variantes} retenue={retenue} onRetenir={retenir} aCreer={aCreer}
          onBasculer={(code) => setACreer((s) => { const n = new Set(s); if (n.has(code)) n.delete(code); else n.add(code); return n })} />
      )}

      {(!conseil || retenue) && <>

      <Card className="overflow-hidden">
        <CardHeader className="space-y-0 border-b border-black/[0.06] px-5 py-3.5">
          <CardTitle className="text-base">{conseil ? `Mesures de la variante ${retenue}` : lecture.source === 'cecb' ? 'Éléments visés par les mesures' : 'Éléments relevés'}</CardTitle>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {conseil
              ? 'Chaque mesure devient un relevé. Mauvais : l’élément est dégradé ou non isolé. Remplacer quand même : il est sain, l’état constaté reste au rapport. Amélioration : isolation, raccordement au chauffage à distance. Les éléments que la variante ne touche pas ne sont pas relevés.'
              : lecture.source === 'cecb'
              ? 'Chaque mesure recommandée désigne un élément existant. Il entre dans le diagnostic sans état, à vérifier sur place.'
              : 'Chaque élément devient un relevé du diagnostic, avec l’état indiqué par le document. Corrigez l’article ou l’état si besoin.'}
          </p>
        </CardHeader>
        <CardContent className="p-0">
          {baseQuery.isLoading ? (
            <div className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : visibles.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">Aucun élément trouvé dans le document.</p>
          ) : (
            <div className="divide-y divide-black/[0.05]">
              {visibles.map((l) => (
                <LigneElement key={l.cle} ligne={l} base={base} articles={articles} cecb={lecture.source === 'cecb'} onChange={(p) => poser(l.cle, p)} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      </>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {conseil && !retenue
            ? 'Choisissez la variante du rapport de conseil à reprendre.'
            : [
                retenues.length
                  ? `${retenues.length} mesure${retenues.length > 1 ? 's' : ''} deviendront des relevés du diagnostic.`
                  : 'Aucun relevé ne sera créé : seul le bâtiment est repris.',
                aCreer.size ? `${aCreer.size} variante${aCreer.size > 1 ? 's' : ''} du dossier ${aCreer.size > 1 ? 'seront créées' : 'sera créée'}.` : '',
              ].filter(Boolean).join(' ')}
        </p>
        <Button onClick={valider} disabled={conseil && !retenue}>
          Continuer avec ces données<ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

function LigneElement({ ligne: l, base, articles, cecb, onChange }: {
  ligne: Ligne; base: ApiBaseCfc | undefined; articles: ApiBaseCfc['articles']; cecb: boolean; onChange: (p: Partial<Ligne>) => void
}) {
  const article = base?.articles.find((a) => a.id === l.articleId)
  const etapes = (article?.etapes ?? []).map((e) => ({ numero: e.etapeNumero, nom: base?.etapes.find((x) => x.numero === e.etapeNumero)?.nom ?? `Étape ${e.etapeNumero}` }))
  return (
    <div className={cn('grid gap-3 px-5 py-3.5 md:items-center', l.mode ? 'md:grid-cols-[24px_minmax(0,1.1fr)_minmax(0,1.3fr)_190px]' : 'md:grid-cols-[24px_minmax(0,1.1fr)_minmax(0,1.4fr)_150px]', !l.garder && 'bg-neutral-50/60')}>
      <input type="checkbox" checked={l.garder} disabled={!l.articleId}
        onChange={(e) => onChange({ garder: e.target.checked })} className="h-4 w-4 accent-blue-600" aria-label="Reprendre cet élément" />
      <div className="min-w-0">
        <p className={cn('text-sm font-medium', !l.garder && 'text-muted-foreground')}>{l.source}</p>
        {(l.remarque || l.priorite || l.element || l.quantite != null) && (
          <p className="text-xs text-muted-foreground">{[
            l.priorite && `Priorité ${l.priorite}`,
            l.element,
            l.quantite != null && `${l.quantite.toLocaleString('fr-CH')} ${l.unite === 'm2' ? 'm²' : l.unite ?? ''}`.trim(),
            l.cout != null && `${chf(l.cout)} au rapport`,
            l.remarque,
          ].filter(Boolean).join(' · ')}</p>
        )}
        {!l.articleId && <p className="text-xs text-amber-700">Pas d’article correspondant : choisissez-en un pour le reprendre.</p>}
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] gap-2">
        <Select value={l.articleId} onChange={(e) => {
          const a = base?.articles.find((x) => x.id === e.target.value)
          const premiere = a?.etapes[0]?.etapeNumero ?? null
          onChange({ articleId: e.target.value, etapeNumero: a?.etapes.some((x) => x.etapeNumero === l.etapeNumero) ? l.etapeNumero : premiere, garder: !!e.target.value })
        }} className="h-9 text-xs">
          <option value="">Choisir un article…</option>
          {articles.map((a) => <option key={a.id} value={a.id}>{a.cfcCode} {a.nom}</option>)}
        </Select>
        <Select value={l.etapeNumero ?? ''} disabled={!article} onChange={(e) => onChange({ etapeNumero: Number(e.target.value) })} className="h-9 text-xs">
          {etapes.map((e) => <option key={e.numero} value={e.numero}>{e.nom}</option>)}
        </Select>
      </div>
      {l.mode ? (
        <TraitementMesure ligne={l} ameliorable={aUneAmelioration(article ? ouvrageDeLArticle(article, l.etapeNumero) : null)} onChange={onChange} />
      ) : cecb ? (
        <p className="text-xs text-muted-foreground md:text-right">À vérifier sur place</p>
      ) : (
        <Select value={l.etat} onChange={(e) => onChange({ etat: e.target.value as ElementState | '' })} className="h-9 text-xs">
          {ETATS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
        </Select>
      )}
    </div>
  )
}

/** Coût, subventions et classes d'une variante, en une phrase. */
function resumeDeVariante(v: VarianteCecbLue) {
  const classes = [v.classeEnveloppe && `enveloppe ${lettreDeClasse(v.classeEnveloppe)}`, v.classeGlobale && `globale ${lettreDeClasse(v.classeGlobale)}`, v.classeCo2 && `CO₂ ${lettreDeClasse(v.classeCo2)}`].filter(Boolean)
  return [
    v.cout != null && `Coût au rapport de conseil : ${chf(v.cout)}${v.subventions ? `, subventions ${chf(v.subventions)}` : ''}.`,
    classes.length > 0 && `Classes après travaux : ${classes.join(', ')}.`,
  ].filter(Boolean).join(' ')
}

/**
 * Le choix de la variante du rapport de conseil. Ses mesures, et celles des
 * variantes qu'elle reprend, deviennent les relevés ; les autres variantes
 * peuvent devenir des variantes du dossier, qui ne portent que leurs écarts.
 */
function ChoixVariante({ variantes, retenue, onRetenir, aCreer, onBasculer }: {
  variantes: VarianteCecbLue[]; retenue: string | null; onRetenir: (code: string) => void
  aCreer: Set<string>; onBasculer: (code: string) => void
}) {
  const autres = retenue ? variantes.filter((v) => v.code !== retenue) : []
  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-0 border-b border-black/[0.06] px-5 py-3.5">
        <CardTitle className="text-base">Variante du rapport de conseil</CardTitle>
        <p className="mt-0.5 text-sm text-muted-foreground">Choisissez la variante que le diagnostic reprend. Ses mesures pré-remplissent les relevés.</p>
      </CardHeader>
      <CardContent className="space-y-2 p-5">
        {variantes.map((v) => (
          <label key={v.code} className={cn('flex cursor-pointer gap-3 rounded-xl border px-4 py-3 transition-colors',
            retenue === v.code ? 'border-[#0167EA]/40 bg-[#0167EA]/[0.04]' : 'border-black/[0.08] hover:border-blue-200')}>
            <input type="radio" name="variante-cecb" checked={retenue === v.code} onChange={() => onRetenir(v.code)} className="mt-1 h-4 w-4 accent-blue-600" />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-sm font-medium">{v.nom}{v.reprend && <span className="font-normal text-muted-foreground"> · reprend la variante {v.reprend}</span>}</span>
                {v.cout != null && <span className="text-sm tabular-nums">{chf(v.cout)}</span>}
              </span>
              {v.description && <span className="mt-0.5 block text-xs text-muted-foreground">{v.description}</span>}
              <span className="mt-1 block text-xs text-muted-foreground">
                {[`${v.mesures.length} mesure${v.mesures.length > 1 ? 's' : ''}${v.reprend ? ' en plus' : ''}`,
                  [v.classeEnveloppe && `enveloppe ${lettreDeClasse(v.classeEnveloppe)}`, v.classeGlobale && `globale ${lettreDeClasse(v.classeGlobale)}`, v.classeCo2 && `CO₂ ${lettreDeClasse(v.classeCo2)}`].filter(Boolean).join(', '),
                ].filter(Boolean).join(' · ')}
              </span>
            </span>
          </label>
        ))}
        {autres.length > 0 && (
          <div className="border-t border-black/[0.06] pt-3">
            <p className="text-sm font-medium">Les autres variantes, en variantes du dossier</p>
            <p className="mb-2 text-xs text-muted-foreground">Elles ne portent que leurs écarts avec la variante {retenue}, chiffrés sur votre base. Vous les retrouvez dans l’onglet Variantes.</p>
            {autres.map((v) => (
              <label key={v.code} className="flex items-center gap-2 py-1 text-sm">
                <input type="checkbox" checked={aCreer.has(v.code)} onChange={() => onBasculer(v.code)} className="h-4 w-4 accent-blue-600" />
                {v.nom}
              </label>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

const MODES: { v: ModeMesureCecb; label: string }[] = [
  { v: 'MAUVAIS', label: 'Mauvais' },
  { v: 'REMPLACEMENT', label: 'Remplacer quand même' },
  { v: 'AMELIORATION', label: 'Amélioration' },
]

/**
 * Comment une mesure entre au diagnostic. Hors « Mauvais », l'état constaté
 * reste au rapport : une chaudière de 2014 remplacée n'est pas en mauvais état.
 */
function TraitementMesure({ ligne: l, ameliorable, onChange }: { ligne: Ligne; ameliorable: boolean; onChange: (p: Partial<Ligne>) => void }) {
  const mode = l.mode === 'AMELIORATION' && !ameliorable ? 'REMPLACEMENT' : l.mode!
  return (
    <div className="grid gap-1.5">
      <Select value={mode} onChange={(e) => {
        const m = e.target.value as ModeMesureCecb
        onChange({ mode: m, etat: m === 'MAUVAIS' ? 'MAUVAIS' : m === 'REMPLACEMENT' && (!l.etat || l.etat === 'MAUVAIS') ? 'BON' : l.etat })
      }} className="h-9 text-xs">
        {MODES.filter((m) => m.v !== 'AMELIORATION' || ameliorable).map((m) => <option key={m.v} value={m.v}>{m.label}</option>)}
      </Select>
      {mode !== 'MAUVAIS' && (
        <Select value={l.etat} onChange={(e) => onChange({ etat: e.target.value as ElementState | '' })} className="h-9 text-xs" aria-label="État constaté">
          {ETATS.filter((s) => mode === 'AMELIORATION' || (s.v && s.v !== 'MAUVAIS')).map((s) => <option key={s.v} value={s.v}>{s.v ? `État : ${s.label.toLowerCase()}` : 'État : non évalué'}</option>)}
        </Select>
      )}
    </div>
  )
}

function EtiquetteLue({ energie: e }: { energie: LectureCecb['energie'] }) {
  const lignes: [string, string | null][] = [
    ['Classe de l’enveloppe', lettreDeClasse(e.classEnvelope)],
    ['Classe globale', lettreDeClasse(e.classGlobal)],
    ['Surface de référence (SRE)', e.sre != null ? `${e.sre} m²` : null],
    ['Chauffage', e.consumptionHeat != null ? `${e.consumptionHeat} kWh/m²·an` : null],
    ['Électricité', e.consumptionElec != null ? `${e.consumptionElec} kWh/m²·an` : null],
    ['Agent énergétique', e.energyAgent ?? null],
    ['Année de référence', e.refYear != null ? String(e.refYear) : null],
    ['Date du certificat', e.dateCertificat && !Number.isNaN(new Date(e.dateCertificat).getTime()) ? new Date(e.dateCertificat).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' }) : null],
  ]
  const presentes = lignes.filter(([, v]) => v)
  return (
    <section className="border-t border-black/[0.06] pt-5">
      <h3 className="mb-2 text-sm font-semibold">Étiquette énergétique</h3>
      {presentes.length === 0 ? <p className="text-sm text-muted-foreground">Aucune donnée énergétique lisible.</p> : (
        <dl className="grid gap-x-6 sm:grid-cols-2">
          {presentes.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-3 border-b border-black/[0.05] py-2 text-sm">
              <dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-2 text-xs text-muted-foreground">Reprise dans l’onglet Étiquette énergétique du dossier.</p>
    </section>
  )
}
