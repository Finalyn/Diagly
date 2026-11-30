import { REGIONS, langue, tr } from '../i18n'

/** Les créneaux de démo, tels que le serveur les donne (routes/vitrine.ts). */

export interface JourLibre {
  /** « 2026-10-28 ». */
  date: string
  /** Les débuts libres, « 08:00 »… */
  heures: string[]
}

export interface Creneau {
  date: string
  heure: string
}

/** « 9 h 30 » : l'heure comme on l'écrit en Suisse romande ; « 09:30 » dans les autres langues du site. */
export const heureLisible = (h: string) => (langue() === 'fr' ? `${Number(h.slice(0, 2))} h ${h.slice(3)}` : h)

const longue = () => new Intl.DateTimeFormat(REGIONS[langue()], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Zurich' })

/** « Mardi 28 octobre à 10 h 00 ». */
export function creneauLisible(c: Creneau): string {
  const jour = longue().format(new Date(`${c.date}T12:00:00Z`)).replace(/^(\p{L}+),/u, '$1')
  return tr('{jour} à {heure}', { jour: `${jour.charAt(0).toUpperCase()}${jour.slice(1)}`, heure: heureLisible(c.heure) })
}
