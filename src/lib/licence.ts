/**
 * La licence du compte, côté application.
 *
 * Créer un diagnostic en prend un sur le compte ; quand il n'en reste plus, la
 * création est refusée par le serveur (402), qui fait foi. Ici on lit le solde
 * pour le dire avant : dans le menu, à l'entrée de la création, dans les
 * réglages. Voir server/src/lib/licence.ts.
 */
import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/stores/auth'
import type { AbonnementDuCompte, EtatLicence } from '@/lib/api-types'

export const CLE_LICENCE = ['licence'] as const

export function useLicence() {
  const connecte = useAuth((s) => !!s.accessToken)
  return useQuery({
    queryKey: CLE_LICENCE,
    queryFn: () => api.licence.etat(),
    enabled: connecte,
    staleTime: 30_000,
  })
}

/** Le serveur vient de refuser une création faute de diagnostic disponible. */
export function estLicenceEpuisee(e: unknown): boolean {
  return e instanceof ApiError && e.status === 402
}

/** Le serveur vient de refuser un changement d'adresse : elle est verrouillée. */
export function estAdresseVerrouillee(e: unknown): boolean {
  return e instanceof ApiError && e.status === 403
    && (e.details as { code?: string } | null | undefined)?.code === 'ADRESSE_VERROUILLEE'
}

/** « 3 diagnostics disponibles », « Aucun diagnostic disponible », « Sans limite ». */
export function libelleDuSolde(l: Pick<EtatLicence, 'illimite' | 'solde'>): string {
  if (l.illimite) return 'Sans limite'
  if (l.solde <= 0) return 'Aucun diagnostic disponible'
  return `${l.solde} diagnostic${l.solde > 1 ? 's' : ''} disponible${l.solde > 1 ? 's' : ''}`
}

export const dateLongue = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' })

/** L'abonnement qui court, s'il y en a un : celui qui compte pour le compte. */
export function abonnementEnCours(l: Pick<EtatLicence, 'abonnements'>): AbonnementDuCompte | null {
  return l.abonnements.find((a) => a.enCours) ?? null
}

/** « 3 diagnostics par mois, jusqu'au 5 décembre 2027 ». */
export function libelleAbonnement(a: AbonnementDuCompte): string {
  const volume = a.parMois === null ? 'Sans limite de diagnostics' : `${a.parMois} diagnostic${a.parMois > 1 ? 's' : ''} par mois`
  return a.fin ? `${volume}, jusqu’au ${dateLongue(a.fin)}` : volume
}

/** D'où vient un lot, en clair. */
export function origineDuLot(l: { origine: string; mois: number | null; reference: string | null }): string {
  if (l.origine === 'ABONNEMENT') return `Abonnement, mois ${(l.mois ?? 0) + 1}`
  if (l.origine === 'COMMANDE') return l.reference ? `Commande ${l.reference}` : 'Commande'
  return 'Accordé par Diagly'
}
