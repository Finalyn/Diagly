import { useEffect, useState } from 'react'
import { useIsMutating, onlineManager } from '@tanstack/react-query'
import { WifiOff, RefreshCw, AlertTriangle, X, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { queryClient } from '@/lib/query-client'
import type { ApiDiagnosticItem } from '@/lib/api-types'
import type { Operation } from '@/lib/hors-ligne/operations'
import { useFileEnvoi, ignorerRefus, relancerEnvoi } from '@/lib/hors-ligne/file-envoi'

const saisies = (n: number) => `${n} saisie${n > 1 ? 's' : ''}`

/** Ce qu'est une saisie en attente, en clair : « Ajout : Fenêtres ». */
function libelle(op: Operation): string {
  const releves = queryClient.getQueryData<{ items: ApiDiagnosticItem[] }>(['diagnostic-items', op.diagnosticId])?.items
  const connu = releves?.find((r) => r.id === op.releveId)?.cfcLabel
  const nom = (op.type !== 'supprimer' ? op.corps.cfcLabel : undefined) || connu || 'un relevé'
  const quoi = op.type === 'creer' ? 'Ajout' : op.type === 'modifier' ? 'Modification' : 'Suppression'
  return `${quoi} : ${nom}`
}

const quand = (ms: number) =>
  new Date(ms).toLocaleString('fr-CH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/**
 * Bandeau d'état réseau / envoi pour le travail hors-ligne (chantier, sous-sol) :
 *  - Hors-ligne : prévient, et dit combien de saisies sont gardées sur l'appareil.
 *  - De retour en ligne avec des saisies en attente : « Envoi de… ».
 *  - Connecté mais serveur injoignable (sous-sol avec une barre de réseau) :
 *    le dit, plutôt qu'un « Envoi… » qui tournerait sans fin.
 *  - Une saisie refusée par le serveur : le dit, avec la raison, jusqu'à ce
 *    qu'on ferme le bandeau. Elle a quitté l'écran ; sans ce message, on
 *    croirait l'avoir perdue sans raison.
 *  - En ligne et rien en attente : masqué.
 *
 * Ne comptent que les saisies gardées sur l'appareil (la file des relevés) et
 * les requêtes mises en pause faute de réseau. Une requête ordinaire en cours,
 * en ligne, n'en est pas une : comptée, elle faisait clignoter « Envoi de 1
 * saisie » à chaque enregistrement, sur n'importe quel écran.
 *
 * Le bandeau s'ouvre : il dit quelles saisies attendent, depuis quand, et
 * relance l'envoi sans attendre l'essai suivant.
 */
export function OfflineIndicator() {
  const [online, setOnline] = useState(onlineManager.isOnline())
  const [ouvert, setOuvert] = useState(false)
  const enPause = useIsMutating({ predicate: (m) => m.state.isPaused })
  const { enAttente, saisies: liste, injoignable, refus } = useFileEnvoi()
  const pending = enAttente + enPause

  useEffect(() => onlineManager.subscribe((isOnline) => setOnline(isOnline)), [])
  // Plus rien en attente : le détail se referme avec le bandeau, et ne se
  // rouvrira pas tout seul à la prochaine saisie.
  if (pending === 0 && ouvert) setOuvert(false)

  if (refus.length > 0) {
    return (
      <div className="flex shrink-0 items-start gap-2 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p className="min-w-0 flex-1">
          {refus.length === 1
            ? `Une saisie n'a pas été acceptée par le serveur : ${refus[0].raison}`
            : `${refus.length} saisies n'ont pas été acceptées par le serveur. ${refus[refus.length - 1].raison}`}
        </p>
        <button type="button" onClick={ignorerRefus} aria-label="Fermer" className="shrink-0 rounded p-0.5 hover:bg-red-100">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    )
  }

  if (online && pending === 0) return null

  const ambre = !online || (injoignable && enAttente > 0)
  const message = !online
    ? <>Hors-ligne{pending > 0 ? ` : ${saisies(pending)} gardée${pending > 1 ? 's' : ''} sur l'appareil, envoi au retour du réseau` : ''}</>
    : injoignable && enAttente > 0
      ? <>Serveur injoignable : {saisies(enAttente)} gardée{enAttente > 1 ? 's' : ''} sur l'appareil, nouvel essai automatique</>
      : <>Envoi{pending > 0 ? ` de ${saisies(pending)}` : ''}…</>

  return (
    <div className={cn('shrink-0 text-xs font-medium', ambre ? 'bg-amber-50 text-amber-800' : 'bg-blue-50 text-blue-700')}>
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        disabled={liste.length === 0}
        aria-expanded={ouvert}
        className="flex w-full items-center justify-center gap-2 px-3 py-1.5 enabled:cursor-pointer"
      >
        {ambre
          ? <WifiOff className="h-3.5 w-3.5 shrink-0" />
          : <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />}
        <span>{message}</span>
        {liste.length > 0 && <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 transition-transform', ouvert && 'rotate-180')} />}
      </button>
      {ouvert && liste.length > 0 && (
        <div className="mx-auto max-w-lg px-3 pb-2.5">
          <ul className="divide-y divide-current/10 rounded-lg bg-white/70 font-normal">
            {liste.map((op) => (
              <li key={op.id} className="flex items-baseline justify-between gap-3 px-3 py-1.5">
                <span className="min-w-0 truncate text-foreground">{libelle(op)}</span>
                <span className="shrink-0 text-[11px] opacity-80">saisie le {quand(op.saisieLe)}</span>
              </li>
            ))}
          </ul>
          {online && (
            <button type="button" onClick={relancerEnvoi} className="mt-2 font-semibold underline-offset-2 hover:underline">
              Réessayer maintenant
            </button>
          )}
        </div>
      )}
    </div>
  )
}
