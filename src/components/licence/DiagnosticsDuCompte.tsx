/**
 * Les diagnostics du compte, dans les réglages : ce qui reste à créer, d'où
 * cela vient, et ce qui a été créé.
 *
 * Le solde d'abord, en grand : c'est la seule question qu'on vient poser ici.
 * Dessous, l'abonnement et les commandes en attente, puis les deux listes qui
 * expliquent le chiffre : ce qui a été crédité, ce qui a été créé.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  abonnementEnCours, dateLongue, libelleAbonnement, origineDuLot, useLicence,
} from '@/lib/licence'
import type { EtatLicence } from '@/lib/api-types'

const dateCourte = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-CH', { day: 'numeric', month: 'short', year: 'numeric' })

export function DiagnosticsDuCompte() {
  const { data, isLoading, isError } = useLicence()
  if (isLoading) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement…</p>
  if (isError || !data) return <p className="text-sm text-red-700">Le solde n’a pas pu être lu. Réessayez dans un instant.</p>
  return <Contenu licence={data} />
}

/** Séparé du chargement : c'est aussi ce que l'administration montre d'un compte. */
export function Contenu({ licence, actionLot }: {
  licence: EtatLicence
  /** Administration : un geste par lot (retirer ce qui reste). */
  actionLot?: (lot: EtatLicence['lots'][number]) => React.ReactNode
}) {
  const abonnement = abonnementEnCours(licence)
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[34px] font-semibold leading-none tracking-tight" data-visite="solde-reglages">
          {licence.illimite ? 'Sans limite' : licence.solde}
        </p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {licence.illimite
            ? 'Ce compte crée des diagnostics sans les compter.'
            : `diagnostic${licence.solde > 1 ? 's' : ''} disponible${licence.solde > 1 ? 's' : ''}${licence.partage ? ', pour tous les membres de l’organisation' : ''}`}
        </p>
      </div>

      {abonnement && (
        <p className="rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-sm text-blue-900">
          Abonnement : {libelleAbonnement(abonnement).replace(/^./, (c) => c.toLowerCase())}.
          {abonnement.prochainCredit && ` Prochain crédit le ${dateLongue(abonnement.prochainCredit)}.`}
        </p>
      )}

      {licence.commandesEnAttente.map((c) => (
        <p key={c.reference} className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-sm text-amber-900">
          Commande {c.reference} du {dateLongue(c.createdAt)} : en attente de confirmation par Diagly.
          Ses diagnostics seront disponibles dès qu’elle est confirmée.
        </p>
      ))}

      <Liste
        titre="Ce qui a été crédité"
        vide="Rien n’a encore été crédité sur ce compte."
        lignes={licence.lots.map((l) => ({
          cle: l.id,
          gauche: origineDuLot(l),
          detail: [
            dateCourte(l.createdAt),
            l.expireLe ? (l.expire ? `échu le ${dateCourte(l.expireLe)}` : `valable jusqu’au ${dateCourte(l.expireLe)}`) : null,
            l.note,
          ].filter(Boolean).join(' · '),
          droite: `${l.expire ? 0 : l.restant} sur ${l.quantite}`,
          terne: l.expire || l.restant === 0,
          action: actionLot?.(l),
        }))}
      />

      <Liste
        titre="Diagnostics créés"
        vide="Aucun diagnostic n’a encore été créé depuis que le compte les compte."
        lignes={licence.decomptes.map((d) => ({
          cle: d.projectId,
          gauche: d.nom,
          detail: [dateCourte(d.createdAt), d.adresse, licence.partage ? d.auteur : null].filter(Boolean).join(' · '),
          lien: `/app/projects/${d.projectId}`,
        }))}
      />
    </div>
  )
}

interface LigneDeListe {
  cle: string
  gauche: string
  detail: string
  droite?: string
  terne?: boolean
  lien?: string
  action?: React.ReactNode
}

/** Une liste courte, qui se déplie : six lignes disent l'essentiel. */
function Liste({ titre, vide, lignes }: { titre: string; vide: string; lignes: LigneDeListe[] }) {
  const [tout, setTout] = useState(false)
  const montrees = tout ? lignes : lignes.slice(0, 6)
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titre}</p>
      {lignes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{vide}</p>
      ) : (
        <ul className="divide-y divide-black/[0.06] text-sm">
          {montrees.map((l) => (
            <li key={l.cle} className={cn('flex items-center gap-3 py-2', l.terne && 'text-muted-foreground')}>
              <div className="min-w-0 flex-1">
                {l.lien
                  ? <Link to={l.lien} className="block truncate font-medium hover:underline">{l.gauche}</Link>
                  : <p className="truncate font-medium">{l.gauche}</p>}
                <p className="truncate text-xs text-muted-foreground">{l.detail}</p>
              </div>
              {l.droite && <span className="shrink-0 tabular-nums">{l.droite}</span>}
              {l.action}
            </li>
          ))}
        </ul>
      )}
      {lignes.length > 6 && (
        <button onClick={() => setTout((v) => !v)} className="mt-1 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline">
          {tout ? 'Réduire' : `Tout afficher (${lignes.length})`}
        </button>
      )}
    </div>
  )
}
