/**
 * L'administration de Finalyn : ce qui ne se fait pas depuis un compte client.
 *
 * Trois gestes, dans l'ordre où ils reviennent :
 * - confirmer une commande, ce qui crédite le compte du client ;
 * - voir un compte, lui accorder des diagnostics ou lui ouvrir un abonnement ;
 * - changer l'adresse d'un diagnostic, que son propriétaire ne peut plus
 *   modifier lui-même (c'est ce qu'on fait quand il écrit au support).
 * Et de quoi les contrôler : le journal de ces gestes, et qui a accès.
 *
 * La page n'apparaît dans le menu que pour un administrateur Finalyn, et ne
 * s'ouvre que si la double authentification de son compte est en place ; le
 * serveur refuse de toute façon les autres (server/src/routes/admin.ts).
 */
import { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, Check, ClipboardList, Loader2, MapPin, ScrollText, Search, ShieldAlert, ShieldCheck, Users, X,
} from 'lucide-react'
import { Button, Card, CardContent, Input, Select } from '@/components/ui'
import { api } from '@/lib/api'
import { CLE_LICENCE, dateLongue, libelleAbonnement, libelleDuSolde, useLicence } from '@/lib/licence'
import { Contenu } from '@/components/licence/DiagnosticsDuCompte'
import { BOUTON_PLEIN } from '@/components/licence/styles'
import { CANTONS } from '@/lib/partenaires'
import { cn, formatPrixUnitaire } from '@/lib/utils'
import type { CommandeAdmin, CompteAdmin, CompteAvecDroit, DiagnosticAdmin, LigneJournalAdmin } from '@/lib/api-types'

type IdSection = 'commandes' | 'comptes' | 'adresse' | 'journal'

const SECTIONS: { id: IdSection; label: string; icon: typeof Users }[] = [
  { id: 'commandes', label: 'Commandes', icon: ClipboardList },
  { id: 'comptes', label: 'Comptes', icon: Users },
  { id: 'adresse', label: 'Adresse d’un diagnostic', icon: MapPin },
  { id: 'journal', label: 'Journal et accès', icon: ScrollText },
]

const message = (e: unknown) => (e instanceof Error && e.message ? e.message : 'L’opération a échoué. Réessayez.')

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`

/** La valeur tapée, une fois la frappe posée : une recherche par mot, pas par lettre. */
function usePose(valeur: string, delai = 300) {
  const [pose, setPose] = useState(valeur)
  useEffect(() => {
    const t = setTimeout(() => setPose(valeur), delai)
    return () => clearTimeout(t)
  }, [valeur, delai])
  return pose
}

export function Admin() {
  const licence = useLicence()
  const [params, setParams] = useSearchParams()
  const section = (SECTIONS.find((s) => s.id === params.get('s'))?.id ?? 'commandes') as IdSection

  if (licence.isLoading) {
    return <div className="flex justify-center py-32 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /></div>
  }
  if (!licence.data?.admin) return <Navigate to="/app" replace />
  if (!licence.data.adminDoubleAuth) return <DoubleAuthRequise />

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-xl font-bold">Administration</h1>
        <p className="text-sm text-muted-foreground">
          Les commandes à confirmer, les diagnostics de chaque compte et l’adresse d’un diagnostic. Chaque geste est écrit au journal.
        </p>
      </div>

      <nav className="flex gap-1 overflow-x-auto rounded-[20px] border border-black/[0.05] bg-neutral-100/70 p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Sections de l’administration">
        {SECTIONS.map((s) => {
          const on = s.id === section
          return (
            <button
              key={s.id}
              onClick={() => setParams({ s: s.id })}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'flex shrink-0 items-center gap-2.5 rounded-2xl px-4 py-2.5 text-[14.5px] font-semibold transition-all',
                on ? 'bg-white text-neutral-900 shadow-[0_1px_3px_rgba(0,0,0,0.12),0_1px_1px_rgba(0,0,0,0.04)]' : 'text-neutral-500 hover:text-neutral-900',
              )}
            >
              <s.icon className={cn('h-[19px] w-[19px] shrink-0 transition-colors', on ? 'text-blue-600' : 'text-neutral-400')} strokeWidth={1.9} />
              <span className="whitespace-nowrap">{s.label}</span>
            </button>
          )
        })}
      </nav>

      {section === 'commandes' && <Commandes />}
      {section === 'comptes' && (
        params.get('compte')
          ? <FicheCompte id={params.get('compte')!} onRetour={() => setParams({ s: 'comptes' })} />
          : <Comptes onOuvrir={(id) => setParams({ s: 'comptes', compte: id })} />
      )}
      {section === 'adresse' && <AdresseDUnDiagnostic />}
      {section === 'journal' && <JournalEtAcces onOuvrirCompte={(id) => setParams({ s: 'comptes', compte: id })} />}
    </div>
  )
}

/**
 * Un administrateur sans double authentification : la page reste fermée, et
 * dit quoi faire. Le serveur refuse de son côté (403).
 */
function DoubleAuthRequise() {
  // La licence est gardée en mémoire quelques dizaines de secondes, d'un
  // chargement à l'autre : on la relit en arrivant, pour que la page s'ouvre
  // dès que la double authentification vient d'être activée.
  const qc = useQueryClient()
  useEffect(() => { qc.invalidateQueries({ queryKey: CLE_LICENCE }) }, [qc])
  return (
    <div className="mx-auto max-w-xl py-10">
      <Card>
        <CardContent className="space-y-4 p-6">
          <ShieldAlert className="h-7 w-7 text-amber-600" strokeWidth={1.8} />
          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold">L’administration demande la double authentification</h1>
            <p className="text-sm text-muted-foreground">
              Cette page crédite des comptes : un mot de passe ne suffit pas à l’ouvrir. Activez la double authentification de votre compte, puis revenez ici.
            </p>
          </div>
          <Link to="/app/settings?s=securite" className="inline-block">
            <Button className={BOUTON_PLEIN}>Activer la double authentification</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}

function Chargement() {
  return <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement…</p>
}

function Erreur({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">{children}</p>
}

function Fait({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900" role="status">
      <Check className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  )
}

// ---------------------------------------------------------------- commandes

const OFFRE: Record<CommandeAdmin['offre'], string> = { UNITE: 'À l’unité', PRO: 'Abonnement Pro' }

/** Ce que la commande crédite, en clair. */
function ceQuElleCredite(c: Pick<CommandeAdmin, 'offre' | 'quantite'>): string {
  return c.offre === 'PRO'
    ? `${pluriel(c.quantite, 'diagnostic', 'diagnostics')} par mois pendant 12 mois`
    : pluriel(c.quantite, 'diagnostic', 'diagnostics')
}

function Commandes() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin', 'commandes'], queryFn: () => api.admin.commandes() })
  const [toutes, setToutes] = useState(false)
  const [info, setInfo] = useState<string | null>(null)

  if (q.isLoading) return <Chargement />
  if (q.isError || !q.data) return <Erreur>Les commandes n’ont pas pu être lues. {message(q.error)}</Erreur>

  const attente = q.data.commandes.filter((c) => c.statut === 'RECUE')
  const traitees = q.data.commandes.filter((c) => c.statut !== 'RECUE')
  const relire = () => {
    qc.invalidateQueries({ queryKey: ['admin'] })
    qc.invalidateQueries({ queryKey: CLE_LICENCE })
  }

  return (
    <div className="space-y-6">
      {info && <Fait>{info}</Fait>}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">À confirmer{attente.length > 0 && ` (${attente.length})`}</h2>
        {attente.length === 0
          ? <p className="text-sm text-muted-foreground">Aucune commande n’attend de confirmation.</p>
          : attente.map((c) => (
            <CommandeAConfirmer
              key={c.id}
              commande={c}
              mailConfigure={q.data.mailConfigured}
              onFait={(texte) => { setInfo(texte); relire() }}
            />
          ))}
      </section>

      {traitees.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Traitées</h2>
          <Card>
            <CardContent className="p-0">
              <ul className="divide-y divide-black/[0.06] text-sm">
                {(toutes ? traitees : traitees.slice(0, 8)).map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
                    <span className="font-medium tabular-nums">{c.reference}</span>
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                      {c.societe} · {ceQuElleCredite(c)}
                    </span>
                    <span className={cn('text-xs font-medium', c.statut === 'CONFIRMEE' ? 'text-emerald-700' : 'text-neutral-500')}>
                      {c.statut === 'CONFIRMEE' ? 'Confirmée' : 'Annulée'}
                      {c.traiteeLe && ` le ${dateLongue(c.traiteeLe)}`}
                    </span>
                    {c.compte && (
                      <Link to={`/app/admin?s=comptes&compte=${c.compte.id}`} className="text-xs font-medium text-blue-700 hover:underline">
                        Voir le compte
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          {traitees.length > 8 && (
            <button onClick={() => setToutes((v) => !v)} className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline">
              {toutes ? 'Réduire' : `Tout afficher (${traitees.length})`}
            </button>
          )}
        </section>
      )}
    </div>
  )
}

function CommandeAConfirmer({ commande: c, mailConfigure, onFait }: {
  commande: CommandeAdmin
  mailConfigure: boolean
  onFait: (texte: string) => void
}) {
  const [prevenir, setPrevenir] = useState(true)
  const [enCours, setEnCours] = useState<'confirmer' | 'annuler' | null>(null)
  const [aAnnuler, setAAnnuler] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const confirmer = async () => {
    setEnCours('confirmer'); setErreur(null)
    try {
      const r = await api.admin.confirmerCommande(c.id, prevenir && mailConfigure)
      const suite = !prevenir || !mailConfigure
        ? 'Le client n’a pas été prévenu par e-mail.'
        : r.prevenu ? 'Le client a été prévenu par e-mail.' : 'L’e-mail au client n’est pas parti : prévenez-le vous-même.'
      onFait(`Commande ${c.reference} confirmée : ${ceQuElleCredite(c)} sur le compte de ${c.compte?.nom ?? c.email}. ${suite}`)
    } catch (e) {
      setErreur(message(e)); setEnCours(null)
    }
  }

  const annuler = async () => {
    setEnCours('annuler'); setErreur(null)
    try {
      await api.admin.annulerCommande(c.id)
      onFait(`Commande ${c.reference} annulée. Rien n’a été crédité.`)
    } catch (e) {
      setErreur(message(e)); setEnCours(null)
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="font-semibold">
            <span className="tabular-nums">{c.reference}</span>
            <span className="ml-2 font-normal text-muted-foreground">{dateLongue(c.createdAt)}</span>
          </p>
          <p className="text-sm">
            {OFFRE[c.offre]} · <span className="font-semibold">{ceQuElleCredite(c)}</span>
            <span className="text-muted-foreground"> · {formatPrixUnitaire(c.prixUnitaire)} l’unité</span>
          </p>
        </div>

        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div><dt className="inline text-muted-foreground">Société : </dt><dd className="inline">{c.societe}</dd></div>
          <div><dt className="inline text-muted-foreground">Contact : </dt><dd className="inline">{c.nom}</dd></div>
          <div><dt className="inline text-muted-foreground">Adresse : </dt><dd className="inline">{c.adresse}, {c.npa} {c.localite}</dd></div>
          <div><dt className="inline text-muted-foreground">E-mail : </dt><dd className="inline break-all">{c.email}</dd></div>
          {c.telephone && <div><dt className="inline text-muted-foreground">Téléphone : </dt><dd className="inline">{c.telephone}</dd></div>}
          {c.referenceClient && <div><dt className="inline text-muted-foreground">Référence du client : </dt><dd className="inline">{c.referenceClient}</dd></div>}
        </dl>
        {c.message && <p className="rounded-lg bg-neutral-50 px-3 py-2 text-sm whitespace-pre-wrap">{c.message}</p>}

        {c.compte ? (
          <p className="text-sm">
            <span className="text-muted-foreground">Compte crédité : </span>
            <Link to={`/app/admin?s=comptes&compte=${c.compte.id}`} className="font-medium text-blue-700 hover:underline">
              {c.compte.nom}
            </Link>
            {c.compte.nom !== c.compte.email && <span className="text-muted-foreground"> ({c.compte.email})</span>}
          </p>
        ) : (
          <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-sm text-amber-900">
            Aucun compte Diagly n’utilise l’adresse {c.email}. La commande ne peut pas être confirmée tant que le client n’a pas créé son compte avec cette adresse. Vous pouvez aussi créditer un autre compte à la main, depuis l’onglet Comptes, puis annuler cette commande.
          </p>
        )}

        {erreur && <Erreur>{erreur}</Erreur>}

        <div className="flex flex-wrap items-center gap-3 border-t border-black/[0.06] pt-3">
          {aAnnuler ? (
            <>
              <span className="text-sm">Annuler cette commande ? Rien ne sera crédité.</span>
              <Button size="sm" variant="destructive" disabled={enCours !== null} onClick={annuler}>
                {enCours === 'annuler' && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}Oui, annuler
              </Button>
              <Button size="sm" variant="ghost" disabled={enCours !== null} onClick={() => setAAnnuler(false)}>Non</Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                className={BOUTON_PLEIN}
                disabled={!c.compte || enCours !== null}
                onClick={confirmer}
              >
                {enCours === 'confirmer' ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Check className="mr-2 h-3.5 w-3.5" />}
                Confirmer et créditer
              </Button>
              <label className={cn('flex items-center gap-2 text-sm', !mailConfigure && 'text-muted-foreground')}>
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-black/20"
                  checked={prevenir && mailConfigure}
                  disabled={!mailConfigure}
                  onChange={(e) => setPrevenir(e.target.checked)}
                />
                {mailConfigure ? 'Prévenir le client par e-mail' : 'E-mail non configuré : le client ne sera pas prévenu'}
              </label>
              <Button size="sm" variant="ghost" className="ml-auto text-muted-foreground" disabled={enCours !== null} onClick={() => setAAnnuler(true)}>
                <X className="mr-1.5 h-3.5 w-3.5" />Annuler la commande
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ------------------------------------------------------------------ comptes

function soldeDuCompte(c: Pick<CompteAdmin, 'illimite' | 'solde'>): string {
  if (c.illimite) return 'Sans limite'
  return String(c.solde)
}

function Comptes({ onOuvrir }: { onOuvrir: (id: string) => void }) {
  const [recherche, setRecherche] = useState('')
  const pose = usePose(recherche.trim())
  const q = useQuery({ queryKey: ['admin', 'comptes', pose], queryFn: () => api.admin.comptes(pose || undefined) })
  const comptes = q.data?.comptes ?? []

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Rechercher un compte : nom, e-mail, société"
          className="h-11 rounded-xl pl-10"
          aria-label="Rechercher un compte"
        />
      </div>

      {q.isLoading ? <Chargement /> : q.isError ? <Erreur>{message(q.error)}</Erreur> : comptes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun compte ne correspond.</p>
      ) : (
        <Card>
          <CardContent className="p-0">
            <ul className="divide-y divide-black/[0.06]">
              {comptes.map((c) => (
                <li key={c.id}>
                  <button onClick={() => onOuvrir(c.id)} className="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-neutral-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {c.nom}
                        {c.interne && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">Finalyn</span>}
                        {c.offert && !c.interne && <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-700">Offert</span>}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[c.nom !== c.email ? c.email : null, c.organisation ?? c.societe, pluriel(c.dossiers, 'diagnostic créé', 'diagnostics créés')].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={cn('text-sm font-semibold tabular-nums', !c.illimite && c.solde === 0 && 'text-amber-700')}>{soldeDuCompte(c)}</p>
                      {!c.illimite && <p className="text-[11px] text-muted-foreground">{c.solde > 1 ? 'disponibles' : 'disponible'}</p>}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {!pose && comptes.length >= 40 && (
        <p className="text-xs text-muted-foreground">Les 40 comptes les plus récents. Cherchez pour en trouver un autre.</p>
      )}
    </div>
  )
}

function FicheCompte({ id, onRetour }: { id: string; onRetour: () => void }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin', 'compte', id], queryFn: () => api.admin.compte(id) })
  const [erreur, setErreur] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [occupe, setOccupe] = useState<string | null>(null)

  /** Un geste sur le compte : on relit tout derrière, le solde du menu compris. */
  const agir = async (cle: string, geste: () => Promise<unknown>, fait: string) => {
    setOccupe(cle); setErreur(null); setInfo(null)
    try {
      await geste()
      setInfo(fait)
      await qc.invalidateQueries({ queryKey: ['admin'] })
      qc.invalidateQueries({ queryKey: CLE_LICENCE })
    } catch (e) {
      setErreur(message(e))
    } finally {
      setOccupe(null)
    }
  }

  const retour = (
    <button onClick={onRetour} className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" />Tous les comptes
    </button>
  )

  if (q.isLoading) return <div className="space-y-3">{retour}<Chargement /></div>
  if (q.isError || !q.data) return <div className="space-y-3">{retour}<Erreur>{message(q.error)}</Erreur></div>

  const { compte, licence, commandes } = q.data
  const enCours = licence.abonnements.filter((a) => a.enCours)

  return (
    <div className="space-y-4">
      {retour}

      <Card>
        <CardContent className="space-y-1 p-5">
          <p className="text-lg font-semibold">
            {compte.nom}
            {compte.interne && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 align-middle text-[11px] font-semibold text-blue-700">Finalyn</span>}
            {compte.offert && !compte.interne && <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 align-middle text-[11px] font-semibold text-neutral-700">Offert</span>}
          </p>
          <p className="text-sm text-muted-foreground">
            {[compte.nom !== compte.email ? compte.email : null, compte.organisation ?? compte.societe, `compte ouvert le ${dateLongue(compte.creeLe)}`].filter(Boolean).join(' · ')}
          </p>
          {compte.interne && (
            <p className="pt-1 text-sm text-muted-foreground">Compte de Finalyn : il crée des diagnostics sans les compter, quoi qu’on lui accorde ici.</p>
          )}
          {compte.offert && !compte.interne && (
            <p className="pt-1 text-sm text-muted-foreground">
              Compte offert : il crée des diagnostics sans les compter, quoi qu’on lui accorde ici. Il tient ce droit des réglages du serveur (COMPTES_SANS_LIMITE), pas d’un abonnement : pour y mettre fin, son adresse se retire de ce réglage.
            </p>
          )}
          {licence.partage && (
            <p className="pt-1 text-sm text-muted-foreground">Ce compte appartient à une organisation : ses diagnostics servent à tous ses membres.</p>
          )}
        </CardContent>
      </Card>

      {info && <Fait>{info}</Fait>}
      {erreur && <Erreur>{erreur}</Erreur>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardContent className="p-5">
            <Contenu
              licence={licence}
              actionLot={(lot) => (lot.restant > 0 && !lot.expire ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 shrink-0 px-2 text-xs text-muted-foreground"
                  disabled={occupe !== null}
                  onClick={() => {
                    if (!window.confirm(`Retirer ${pluriel(lot.restant, 'diagnostic', 'diagnostics')} de ce compte ?`)) return
                    agir(`lot-${lot.id}`, () => api.admin.retirerLot(lot.id), `${pluriel(lot.restant, 'diagnostic retiré', 'diagnostics retirés')}.`)
                  }}
                >
                  {occupe === `lot-${lot.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Retirer'}
                </Button>
              ) : null)}
            />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Accorder
            occupe={occupe !== null}
            onAccorder={(quantite, note) => agir('accorder', () => api.admin.accorder(compte.id, { quantite, note: note || undefined }), `${pluriel(quantite, 'diagnostic accordé', 'diagnostics accordés')}.`)}
          />

          <Card>
            <CardContent className="space-y-3 p-5">
              <p className="text-sm font-semibold">Abonnement</p>
              {enCours.length === 0 && <p className="text-sm text-muted-foreground">Aucun abonnement en cours.</p>}
              {enCours.map((a) => (
                <div key={a.id} className="space-y-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-sm text-blue-900">
                  <p>{libelleAbonnement(a)}. Ouvert le {dateLongue(a.debut)}.{a.note ? ` ${a.note}` : ''}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={occupe !== null}
                    onClick={() => {
                      if (!window.confirm('Arrêter cet abonnement ? Plus aucun mois ne sera crédité, et ce qu’il a crédité sans être utilisé est retiré.')) return
                      agir(`abo-${a.id}`, () => api.admin.arreterAbonnement(a.id), 'Abonnement arrêté.')
                    }}
                  >
                    {occupe === `abo-${a.id}` && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}Arrêter
                  </Button>
                </div>
              ))}
              <OuvrirAbonnement
                occupe={occupe !== null}
                onOuvrir={(parMois, mois, note) => agir('abonnement', () => api.admin.ouvrirAbonnement(compte.id, { parMois, mois, note: note || undefined }), 'Abonnement ouvert, premier mois crédité.')}
              />
            </CardContent>
          </Card>

          {commandes.length > 0 && (
            <Card>
              <CardContent className="space-y-2 p-5">
                <p className="text-sm font-semibold">Commandes</p>
                <ul className="divide-y divide-black/[0.06] text-sm">
                  {commandes.map((c) => (
                    <li key={c.id} className="flex items-center gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium tabular-nums">{c.reference}</p>
                        <p className="truncate text-xs text-muted-foreground">{dateLongue(c.createdAt)} · {ceQuElleCredite(c)}</p>
                      </div>
                      <span className={cn('shrink-0 text-xs font-medium', c.statut === 'CONFIRMEE' ? 'text-emerald-700' : c.statut === 'RECUE' ? 'text-amber-700' : 'text-neutral-500')}>
                        {c.statut === 'CONFIRMEE' ? 'Confirmée' : c.statut === 'RECUE' ? 'À confirmer' : 'Annulée'}
                      </span>
                    </li>
                  ))}
                </ul>
                {commandes.some((c) => c.statut === 'RECUE') && (
                  <Link to="/app/admin?s=commandes" className="text-xs font-medium text-blue-700 hover:underline">Confirmer depuis l’onglet Commandes</Link>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Solde lu à l’instant : {libelleDuSolde(licence).replace(/^./, (c) => c.toLowerCase())}.
      </p>
    </div>
  )
}

function Accorder({ occupe, onAccorder }: { occupe: boolean; onAccorder: (quantite: number, note: string) => void }) {
  const [quantite, setQuantite] = useState('1')
  const [note, setNote] = useState('')
  const n = Number(quantite)
  const valide = Number.isInteger(n) && n >= 1 && n <= 500

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <div>
          <p className="text-sm font-semibold">Accorder des diagnostics</p>
          <p className="text-xs text-muted-foreground">Sans échéance. Sert aussi à créditer une commande réglée hors du site.</p>
        </div>
        <form
          className="space-y-2"
          onSubmit={(e) => { e.preventDefault(); if (valide) { onAccorder(n, note.trim()); setNote('') } }}
        >
          <div className="flex items-center gap-2">
            <Input
              type="number" min={1} max={500} inputMode="numeric"
              value={quantite}
              onChange={(e) => setQuantite(e.target.value)}
              className="w-24"
              aria-label="Nombre de diagnostics à accorder"
            />
            <span className="text-sm text-muted-foreground">{n > 1 ? 'diagnostics' : 'diagnostic'}</span>
          </div>
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Note (facultatif) : pourquoi, pour qui" aria-label="Note" />
          <Button type="submit" size="sm" disabled={!valide || occupe}>Accorder</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function OuvrirAbonnement({ occupe, onOuvrir }: {
  occupe: boolean
  onOuvrir: (parMois: number | null, mois: number | null, note: string) => void
}) {
  const [ouvert, setOuvert] = useState(false)
  const [sansLimite, setSansLimite] = useState(false)
  const [parMois, setParMois] = useState('3')
  const [sansTerme, setSansTerme] = useState(false)
  const [mois, setMois] = useState('12')
  const [note, setNote] = useState('')

  const nParMois = Number(parMois)
  const nMois = Number(mois)
  const valide = (sansLimite || (Number.isInteger(nParMois) && nParMois >= 1 && nParMois <= 1000))
    && (sansTerme || (Number.isInteger(nMois) && nMois >= 1 && nMois <= 120))

  if (!ouvert) {
    return <Button size="sm" variant="outline" disabled={occupe} onClick={() => setOuvert(true)}>Ouvrir un abonnement</Button>
  }

  return (
    <form
      className="space-y-3 border-t border-black/[0.06] pt-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!valide) return
        onOuvrir(sansLimite ? null : nParMois, sansTerme ? null : nMois, note.trim())
        setOuvert(false); setNote('')
      }}
    >
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <Input type="number" min={1} max={1000} inputMode="numeric" value={parMois} disabled={sansLimite} onChange={(e) => setParMois(e.target.value)} className="w-24" aria-label="Diagnostics par mois" />
          <span className="text-sm text-muted-foreground">par mois</span>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 rounded border-black/20" checked={sansLimite} onChange={(e) => setSansLimite(e.target.checked)} />
          Sans limite de diagnostics
        </label>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <Input type="number" min={1} max={120} inputMode="numeric" value={mois} disabled={sansTerme} onChange={(e) => setMois(e.target.value)} className="w-24" aria-label="Durée en mois" />
          <span className="text-sm text-muted-foreground">mois, à compter d’aujourd’hui</span>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 rounded border-black/20" checked={sansTerme} onChange={(e) => setSansTerme(e.target.checked)} />
          Sans terme
        </label>
      </div>
      <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Note (facultatif) : offre, accord" aria-label="Note" />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!valide || occupe}>Ouvrir l’abonnement</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOuvert(false)}>Fermer</Button>
      </div>
    </form>
  )
}

// -------------------------------------------------------------- diagnostics

const adresseEnLigne = (d: Pick<DiagnosticAdmin, 'address' | 'postalCode' | 'city' | 'canton'>) =>
  [d.address, [d.postalCode, d.city].filter(Boolean).join(' '), d.canton].filter(Boolean).join(', ')

function AdresseDUnDiagnostic() {
  const qc = useQueryClient()
  const [recherche, setRecherche] = useState('')
  const pose = usePose(recherche.trim())
  const assez = pose.length >= 2
  const q = useQuery({
    queryKey: ['admin', 'diagnostics', pose],
    queryFn: () => api.admin.diagnostics(pose),
    enabled: assez,
  })
  const [choisi, setChoisi] = useState<DiagnosticAdmin | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const diagnostics = q.data?.diagnostics ?? []

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Le propriétaire d’un diagnostic ne peut plus en changer l’adresse : il écrit au support, et le changement se fait ici.
      </p>

      {info && <Fait>{info}</Fait>}

      {choisi ? (
        <ChangerAdresse
          diagnostic={choisi}
          onFerme={() => setChoisi(null)}
          onFait={(texte) => {
            setInfo(texte); setChoisi(null)
            qc.invalidateQueries({ queryKey: ['admin', 'diagnostics'] })
            qc.invalidateQueries({ queryKey: ['projects'] })
            qc.invalidateQueries({ queryKey: ['project'] })
          }}
        />
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={recherche}
              onChange={(e) => { setRecherche(e.target.value); setInfo(null) }}
              placeholder="Rechercher un diagnostic : nom, adresse, localité, e-mail du propriétaire"
              className="h-11 rounded-xl pl-10"
              aria-label="Rechercher un diagnostic"
            />
          </div>

          {!assez ? null : q.isLoading ? <Chargement /> : q.isError ? <Erreur>{message(q.error)}</Erreur> : diagnostics.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun diagnostic ne correspond.</p>
          ) : (
            <Card>
              <CardContent className="p-0">
                <ul className="divide-y divide-black/[0.06]">
                  {diagnostics.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{d.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[adresseEnLigne(d) || 'Sans adresse', d.proprietaire.nom !== d.proprietaire.email ? `${d.proprietaire.nom} (${d.proprietaire.email})` : d.proprietaire.email].join(' · ')}
                        </p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => { setChoisi(d); setInfo(null) }}>Changer l’adresse</Button>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

function ChangerAdresse({ diagnostic: d, onFerme, onFait }: {
  diagnostic: DiagnosticAdmin
  onFerme: () => void
  onFait: (texte: string) => void
}) {
  const [f, setF] = useState({ address: d.address, postalCode: d.postalCode ?? '', city: d.city, canton: d.canton })
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const set = (champ: keyof typeof f, valeur: string) => setF((v) => ({ ...v, [champ]: valeur }))
  const valide = f.address.trim() !== '' && f.city.trim() !== '' && f.canton.trim() !== ''
  const change = f.address.trim() !== d.address || f.postalCode.trim() !== (d.postalCode ?? '') || f.city.trim() !== d.city || f.canton !== d.canton

  const enregistrer = async () => {
    setEnCours(true); setErreur(null)
    try {
      const r = await api.admin.changerAdresse(d.id, {
        address: f.address.trim(), postalCode: f.postalCode.trim(), city: f.city.trim(), canton: f.canton,
      })
      onFait(`Adresse de « ${d.name} » changée : ${adresseEnLigne({ ...r.project, postalCode: r.project.postalCode ?? null })}.`)
    } catch (e) {
      setErreur(message(e)); setEnCours(false)
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div>
          <p className="font-semibold">{d.name}</p>
          <p className="text-sm text-muted-foreground">
            {d.proprietaire.nom !== d.proprietaire.email ? `${d.proprietaire.nom} (${d.proprietaire.email})` : d.proprietaire.email}
            {' · '}adresse actuelle : {adresseEnLigne(d) || 'aucune'}
          </p>
        </div>

        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (valide && change) enregistrer() }}>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="admin-adresse">Rue et numéro</label>
            <Input id="admin-adresse" value={f.address} maxLength={255} onChange={(e) => set('address', e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-[120px_minmax(0,1fr)_120px]">
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="admin-npa">NPA</label>
              <Input id="admin-npa" value={f.postalCode} maxLength={10} inputMode="numeric" onChange={(e) => set('postalCode', e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="admin-localite">Localité</label>
              <Input id="admin-localite" value={f.city} maxLength={150} onChange={(e) => set('city', e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="admin-canton">Canton</label>
              <Select id="admin-canton" value={f.canton} onChange={(e) => set('canton', e.target.value)}>
                {[...new Set([d.canton, ...CANTONS])].filter(Boolean).map((c) => <option key={c}>{c}</option>)}
              </Select>
            </div>
          </div>

          <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-sm text-amber-900">
            Les données tirées de l’ancienne adresse (coordonnées, identifiants du registre, contraintes du terrain) sont effacées : la fiche les relit pour la nouvelle à sa prochaine ouverture. Les dimensions et le relevé déjà saisis restent tels quels.
          </p>

          {erreur && <Erreur>{erreur}</Erreur>}

          <div className="flex gap-2">
            <Button
              type="submit"
              className={BOUTON_PLEIN}
              disabled={!valide || !change || enCours}
            >
              {enCours && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Changer l’adresse
            </Button>
            <Button type="button" variant="ghost" disabled={enCours} onClick={onFerme}>Fermer</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}


// ---------------------------------------------------------- journal et accès

const ACTION: Record<LigneJournalAdmin['action'], string> = {
  COMMANDE_CONFIRMEE: 'Commande confirmée',
  COMMANDE_ANNULEE: 'Commande annulée',
  DIAGNOSTICS_ACCORDES: 'Diagnostics accordés',
  DIAGNOSTICS_RETIRES: 'Diagnostics retirés',
  ABONNEMENT_OUVERT: 'Abonnement ouvert',
  ABONNEMENT_ARRETE: 'Abonnement arrêté',
  ADRESSE_CHANGEE: 'Adresse changée',
}

const dateEtHeure = (iso: string) =>
  new Date(iso).toLocaleString('fr-CH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/**
 * De quoi contrôler l'administration elle-même : qui peut l'ouvrir, qui crée
 * sans compter, et tout ce qui y a été fait. Rien ne se modifie ici.
 */
function JournalEtAcces({ onOuvrirCompte }: { onOuvrirCompte: (id: string) => void }) {
  const acces = useQuery({ queryKey: ['admin', 'acces'], queryFn: () => api.admin.acces() })
  const journal = useQuery({ queryKey: ['admin', 'journal'], queryFn: () => api.admin.journal() })

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-5">
            <div>
              <p className="text-sm font-semibold">Qui ouvre l’administration</p>
              <p className="text-xs text-muted-foreground">Les comptes de Finalyn. Sans double authentification, la page leur reste fermée.</p>
            </div>
            {acces.isLoading ? <Chargement /> : acces.isError || !acces.data ? <Erreur>{message(acces.error)}</Erreur> : (
              <>
                <ListeDeDroits comptes={acces.data.administrateurs} onOuvrirCompte={onOuvrirCompte} vide="Aucun compte." avecDoubleAuth />
                {acces.data.adminsSansCompte.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Adresses prévues sans compte : {acces.data.adminsSansCompte.join(', ')}. Elles sont réservées : personne ne peut les inscrire par mot de passe.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-5">
            <div>
              <p className="text-sm font-semibold">Qui crée sans compter</p>
              <p className="text-xs text-muted-foreground">Les comptes offerts par les réglages du serveur, en plus de ceux de Finalyn. Un abonnement sans limite se voit sur la fiche du compte.</p>
            </div>
            {acces.isLoading ? <Chargement /> : acces.isError || !acces.data ? <Erreur>{message(acces.error)}</Erreur> : (
              <>
                <ListeDeDroits comptes={acces.data.sansLimite} onOuvrirCompte={onOuvrirCompte} vide="Aucun compte offert." />
                {acces.data.sansLimiteSansCompte.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Adresses prévues sans compte : {acces.data.sansLimiteSansCompte.join(', ')}. Elles sont réservées : personne ne peut les inscrire par mot de passe.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3 p-5">
          <div>
            <p className="text-sm font-semibold">Journal</p>
            <p className="text-xs text-muted-foreground">Chaque geste fait ici, du plus récent au plus ancien. Rien ne s’y modifie ni ne s’en efface.</p>
          </div>
          {journal.isLoading ? <Chargement /> : journal.isError || !journal.data ? <Erreur>{message(journal.error)}</Erreur> : journal.data.lignes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun geste pour l’instant.</p>
          ) : (
            <ul className="divide-y divide-black/[0.06] text-sm" data-essai="journal">
              {journal.data.lignes.map((l) => (
                <li key={l.id} className="space-y-0.5 py-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-medium">
                      {ACTION[l.action] ?? l.action}
                      <span className="font-normal text-muted-foreground"> · </span>
                      {l.compteId
                        ? <button onClick={() => onOuvrirCompte(l.compteId!)} className="font-normal text-blue-700 hover:underline">{l.cible}</button>
                        : <span className="font-normal">{l.cible}</span>}
                    </p>
                    <p className="shrink-0 text-xs tabular-nums text-muted-foreground">{dateEtHeure(l.createdAt)}</p>
                  </div>
                  <p className="text-[13px] text-neutral-700">{l.detail}</p>
                  <p className="text-xs text-muted-foreground">Par {l.auteurEmail}{l.ip ? ` · ${l.ip}` : ''}</p>
                </li>
              ))}
            </ul>
          )}
          {journal.data && journal.data.lignes.length >= 200 && (
            <p className="text-xs text-muted-foreground">Les 200 gestes les plus récents.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function ListeDeDroits({ comptes, onOuvrirCompte, vide, avecDoubleAuth = false }: {
  comptes: CompteAvecDroit[]
  onOuvrirCompte: (id: string) => void
  vide: string
  /** Dire si la double authentification est en place : elle conditionne l'accès. */
  avecDoubleAuth?: boolean
}) {
  if (comptes.length === 0) return <p className="text-sm text-muted-foreground">{vide}</p>
  return (
    <ul className="divide-y divide-black/[0.06] text-sm">
      {comptes.map((c) => (
        <li key={c.id} className="space-y-0.5 py-2">
          <button onClick={() => onOuvrirCompte(c.id)} className="block max-w-full truncate text-left font-medium hover:underline">{c.nom}</button>
          <p className="text-xs text-muted-foreground">
            {[
              c.nom !== c.email ? c.email : null,
              avecDoubleAuth ? (c.parReglage ? 'par les réglages du serveur' : 'par le rôle ADMIN') : null,
              c.vuLe ? `vu le ${dateLongue(c.vuLe)}` : 'jamais vu',
            ].filter(Boolean).join(' · ')}
          </p>
          {avecDoubleAuth && (
            c.doubleAuth
              ? <p className="flex items-center gap-1 text-xs font-medium text-emerald-700"><ShieldCheck className="h-3.5 w-3.5 shrink-0" />Double authentification en place</p>
              : <p className="flex items-center gap-1 text-xs font-medium text-amber-700"><ShieldAlert className="h-3.5 w-3.5 shrink-0" />Sans double authentification : l’administration lui reste fermée</p>
          )}
        </li>
      ))}
    </ul>
  )
}
