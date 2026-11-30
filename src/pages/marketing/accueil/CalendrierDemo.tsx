import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { heureLisible, type JourLibre } from './creneaux'
import { REGIONS, langue, tr } from '../i18n'

/**
 * Le calendrier de réservation d'une démo, sur l'accueil, en étapes et sur
 * une seule colonne. D'abord deux semaines, pas un mois : c'est court, et le
 * bloc de la démo reste bas. Des chiffres, foncés pour les jours libres, gris
 * pour les autres, et un point sous aujourd'hui ; les flèches passent aux deux
 * semaines suivantes. Le jour choisi, ses heures libres prennent la place des
 * jours, avec de quoi revenir. Choisir une heure passe la main à la fenêtre
 * des coordonnées (sections/Demo.tsx).
 *
 * Les jours et les heures viennent du serveur (routes/vitrine.ts). Le
 * déplacement d'une démo garde son propre choix, en bande de jours
 * (ChoixDuCreneau).
 */

// Les dates s'écrivent dans la langue de la page.
const court = (date: string) => new Intl.DateTimeFormat(REGIONS[langue()], { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(versDate(date))
const jourLong = (date: string) => new Intl.DateTimeFormat(REGIONS[langue()], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(versDate(date))
/** « Lun », « Mar »… : le 5 janvier 2026 est un lundi. */
const jourCourt = (i: number) => majuscule(new Intl.DateTimeFormat(REGIONS[langue()], { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 5 + i))).replace('.', ''))
// « 2026-11-11 » : la date du jour en Suisse, comme celles des créneaux.
const AUJOURD_HUI = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' })
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const versDate = (date: string) => new Date(`${date}T12:00:00Z`)
const versTexte = (d: Date) => d.toISOString().slice(0, 10)
const jourLisible = (date: string) => majuscule(jourLong(date))
/** La date, décalée de n jours. */
const plus = (date: string, n: number) => { const d = versDate(date); d.setUTCDate(d.getUTCDate() + n); return versTexte(d) }
/** Le lundi de la semaine d'une date. */
const lundiDe = (date: string) => plus(date, -((versDate(date).getUTCDay() + 6) % 7))

export function CalendrierDemo({ jours, jour, onJour, onHeure }: {
  jours: JourLibre[]
  /** Le jour choisi, « 2026-11-25 », ou rien : les deux semaines s'affichent. */
  jour: string | null
  onJour: (date: string | null) => void
  onHeure: (heure: string) => void
}) {
  const libres = new Map(jours.map((j) => [j.date, j]))
  const dates = jours.map((j) => j.date).sort()
  // Les quinzaines, à partir du lundi du premier jour libre ; on ne feuillette que celles qui ont un jour libre.
  const quinzaines: string[] = []
  if (dates.length) {
    for (let debut = lundiDe(dates[0]); debut <= dates[dates.length - 1]; debut = plus(debut, 14)) {
      const fin = plus(debut, 14)
      if (dates.some((d) => d >= debut && d < fin)) quinzaines.push(debut)
    }
  }
  const [page, setPage] = useState(0)
  const debut = quinzaines[Math.min(page, quinzaines.length - 1)] ?? AUJOURD_HUI.format(new Date())
  // Les démos ont lieu en semaine : on ne montre le samedi et le dimanche que s'il y a un créneau.
  const colonnes = dates.some((d) => versDate(d).getUTCDay() % 6 === 0) ? 7 : 5
  const choisi = jour ? libres.get(jour) ?? null : null
  const aujourdhui = AUJOURD_HUI.format(new Date())

  const fleche = 'flex h-9 w-9 items-center justify-center rounded-full text-[#4b5563] transition-colors hover:bg-black/[0.04] hover:text-[#0b1220] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent'
  const anneau = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0167EA]'
  // La même hauteur aux deux étapes : passer des jours aux heures ne déplace pas la page.
  const cadre = 'min-h-[13.25rem]'

  // Deuxième étape : les heures du jour choisi, sous la même barre que les jours.
  if (choisi) {
    return (
      <div className={cadre}>
        <div className="grid grid-cols-[2.25rem_1fr_2.25rem] items-center">
          <button type="button" onClick={() => onJour(null)} aria-label={tr('Revenir au calendrier')} className={cn(fleche, anneau)}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="text-center text-[15px] font-medium text-[#0b1220]">{jourLisible(choisi.date)}</p>
        </div>
        <div className="mt-4 grid grid-cols-5 gap-1.5">
          {choisi.heures.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => onHeure(h)}
              className={cn('flex h-9 items-center justify-center rounded-lg text-[13px] tabular-nums text-[#0b1220] shadow-[inset_0_0_0_1px_rgba(11,31,68,0.1)] transition-colors hover:bg-[#0167EA] hover:text-white hover:shadow-none', anneau)}
            >
              {heureLisible(h)}
            </button>
          ))}
        </div>
      </div>
    )
  }

  // Première étape : deux semaines, du lundi au vendredi (ou au dimanche).
  const cases = Array.from({ length: 14 }, (_, i) => i).filter((i) => i % 7 < colonnes).map((i) => plus(debut, i))
  const dernier = cases[cases.length - 1]

  return (
    <div className={cadre}>
      <div className="grid grid-cols-[2.25rem_1fr_2.25rem] items-center">
        <button type="button" className={cn(fleche, anneau)} onClick={() => setPage((p) => p - 1)} disabled={page === 0} aria-label={tr('Deux semaines précédentes')}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-center text-[15px] font-medium text-[#0b1220]">{tr('Du {debut} au {fin}', { debut: court(debut), fin: court(dernier) })}</p>
        <button type="button" className={cn(fleche, anneau)} onClick={() => setPage((p) => p + 1)} disabled={page >= quinzaines.length - 1} aria-label={tr('Deux semaines suivantes')}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className={cn('mt-4 grid gap-y-1.5 text-center', colonnes === 7 ? 'grid-cols-7' : 'grid-cols-5')}>
        {Array.from({ length: colonnes }, (_, i) => jourCourt(i)).map((s) => (
          <span key={s} aria-hidden="true" className="pb-1 text-[12px] font-medium text-[#6b7280]">{s}</span>
        ))}
        {cases.map((date) => {
          const n = Number(date.slice(8))
          // Le point d'aujourd'hui, sous le chiffre.
          const point = date === aujourdhui && <span aria-hidden="true" className="absolute bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-current" />
          if (!libres.has(date)) {
            return <span key={date} className="relative flex h-11 items-center justify-center text-[15px] tabular-nums text-[#c4c9d1]">{n}{point}</span>
          }
          return (
            <span key={date} className="flex justify-center">
              <button
                type="button"
                onClick={() => onJour(date)}
                aria-label={jourLisible(date)}
                className={cn('relative flex h-11 w-11 items-center justify-center rounded-full bg-[#eef4fe] text-[15px] font-medium tabular-nums text-[#0167EA] transition-colors hover:bg-[#0167EA] hover:text-white', anneau)}
              >
                {n}{point}
              </button>
            </span>
          )
        })}
      </div>
    </div>
  )
}
