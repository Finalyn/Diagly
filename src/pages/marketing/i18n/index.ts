/**
 * Les langues du site public : français (par défaut), anglais, allemand et
 * italien. L'application, elle, reste en français.
 *
 * La langue se lit dans l'adresse : rien pour le français (/offres), un
 * préfixe pour les autres (/en/offres, /de/offres, /it/offres). Le routeur
 * prend ce préfixe pour base (App.tsx) : les liens et les routes du site
 * n'ont pas à le connaître. Changer de langue recharge la page.
 *
 * Les textes restent écrits en français dans le code ; `tr` les traduit par
 * un dictionnaire dont la clé est la phrase française (en.json, de.json,
 * it.json). Une phrase absente du dictionnaire reste en français : rien ne
 * casse, et le build dit lesquelles manquent (scripts/prerendu.mjs).
 * `typo` (accueil/typo.ts) passe par `tr` : tout ce qui est affiché par
 * `typo` est donc traduit sans autre geste.
 *
 * Le dictionnaire d'une langue n'est chargé que si on la lit (main.tsx) ; le
 * build, lui, les charge tous (prerendu.tsx).
 */

/**
 * Les autres langues sont-elles ouvertes au public ? Faux tant que les
 * dictionnaires (en.json, de.json, it.json) ne sont pas complets et relus :
 * le site n'existe alors qu'en français, sans choix de langue, et une adresse
 * en /en, /de ou /it n'est pas reconnue comme une langue. Passer à vrai suffit
 * à tout rallumer (sélecteur, adresses, pré-rendu, hreflang).
 */
export const LANGUES_OUVERTES = false

export const LANGUES = ['fr', 'en', 'de', 'it'] as const
export type Langue = (typeof LANGUES)[number]

/** Le nom de chaque langue, dans sa langue. */
export const NOMS_LANGUES: Record<Langue, string> = { fr: 'Français', en: 'English', de: 'Deutsch', it: 'Italiano' }
/** La région qui sert à écrire les dates et les nombres. */
export const REGIONS: Record<Langue, string> = { fr: 'fr-CH', en: 'en-GB', de: 'de-CH', it: 'it-CH' }

type Dictionnaire = Record<string, string>
const DICTIONNAIRES: Partial<Record<Langue, Dictionnaire>> = {}

/** La langue imposée (au build, où il n'y a pas d'adresse à lire). */
let imposee: Langue | null = null
/** Le relevé des phrases passées par `tr`, quand il est ouvert (au build). */
let releve: Set<string> | null = null
/** Au contrôle du build : chaque phrase passée par `tr` est entourée de repères, pour voir celles qui n'y passent pas. */
let reperes = false

export function langueDuChemin(chemin: string): Langue {
  if (!LANGUES_OUVERTES) return 'fr'
  const m = /^\/(en|de|it)(?:\/|$)/.exec(chemin)
  return m ? (m[1] as Langue) : 'fr'
}

export function langue(): Langue {
  if (imposee) return imposee
  return typeof window === 'undefined' ? 'fr' : langueDuChemin(window.location.pathname)
}

export function imposerLangue(l: Langue | null) { imposee = l }
export function chargerDictionnaire(l: Langue, d: Dictionnaire) { DICTIONNAIRES[l] = d }
export function ouvrirReleve() { releve = new Set() }
export function fermerReleve(): string[] { const r = [...(releve ?? [])]; releve = null; return r }
export function poserReperes(v: boolean) { reperes = v }

/** Le préfixe d'adresse d'une langue : rien pour le français. */
export const prefixe = (l: Langue = langue()) => (l === 'fr' ? '' : `/${l}`)

/** La même page dans une autre langue : « /en/offres » en allemand donne « /de/offres ». */
export function cheminDansLangue(chemin: string, l: Langue): string {
  const sans = chemin.replace(/^\/(en|de|it)(?=\/|$)/, '') || '/'
  return l === 'fr' ? sans : `/${l}${sans === '/' ? '' : sans}`
}

/**
 * Traduit une phrase écrite en français. Les espaces du début et de la fin
 * sont gardés tels quels (ils comptent, entre deux morceaux d'une même
 * phrase). `valeurs` remplit les repères « {nom} » de la phrase.
 */
export function tr(fr: string, valeurs?: Record<string, string | number>): string {
  let s = fr
  const l = langue()
  if (l !== 'fr' || releve || reperes) {
    const debut = /^\s*/.exec(fr)?.[0] ?? ''
    const fin = debut.length === fr.length ? '' : /\s*$/.exec(fr)?.[0] ?? ''
    const cle = fr.slice(debut.length, fr.length - fin.length)
    if (cle) {
      releve?.add(cle)
      const traduction = l === 'fr' ? undefined : DICTIONNAIRES[l]?.[cle]
      if (reperes) s = `${debut}⟦${cle}⟧${fin}`
      else if (traduction !== undefined) s = debut + traduction + fin
    }
  }
  if (valeurs) for (const [nom, v] of Object.entries(valeurs)) s = s.split(`{${nom}}`).join(String(v))
  return s
}
