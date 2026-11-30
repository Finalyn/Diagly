import { useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ChevronDown, Globe } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LANGUES, LANGUES_OUVERTES, NOMS_LANGUES, langue, tr, type Langue } from '../i18n'
import { FOCUS } from './ui'

/**
 * Le choix de la langue du site : français, anglais, allemand, italien. Ce
 * sont de vrais liens, vers la même page dans l'autre langue : la page se
 * recharge, avec son dictionnaire (i18n).
 *
 * Deux formes : dans la barre du haut, un petit bouton (le globe et le code de
 * la langue) qui ouvre la liste ; `enLigne`, dans le menu du téléphone et le
 * pied de page, les quatre langues côte à côte.
 */

/** L'adresse de la page où l'on est, dans une autre langue. Le routeur donne le chemin sans le préfixe de langue. */
function adresse(chemin: string, l: Langue): string {
  return l === 'fr' ? chemin : `/${l}${chemin === '/' ? '' : chemin}`
}

/** Rien tant que les autres langues ne sont pas ouvertes (LANGUES_OUVERTES, i18n). */
export function ChoixLangue(props: { enLigne?: boolean; className?: string }) {
  return LANGUES_OUVERTES ? <Choix {...props} /> : null
}

function Choix({ enLigne = false, className }: { enLigne?: boolean; className?: string }) {
  const { pathname } = useLocation()
  const actuelle = langue()
  const [ouvert, setOuvert] = useState(false)
  const boite = useRef<HTMLDivElement>(null)
  const idListe = useId()

  // Un clic ailleurs ou Échap referment la liste.
  useEffect(() => {
    if (!ouvert) return
    const dehors = (e: MouseEvent) => { if (!boite.current?.contains(e.target as Node)) setOuvert(false) }
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('mousedown', dehors)
    window.addEventListener('keydown', touche)
    return () => { document.removeEventListener('mousedown', dehors); window.removeEventListener('keydown', touche) }
  }, [ouvert])

  if (enLigne) {
    return (
      <ul aria-label={tr('Langue du site')} className={cn('flex flex-wrap gap-x-4 gap-y-1', className)}>
        {LANGUES.map((l) => (
          <li key={l}>
            <a
              href={adresse(pathname, l)}
              hrefLang={l}
              lang={l}
              aria-current={l === actuelle ? 'true' : undefined}
              className={cn('inline-flex min-h-9 items-center rounded-sm', l === actuelle ? 'font-semibold text-[#0b1220]' : 'hover:text-[#0167EA]', FOCUS)}
            >
              {NOMS_LANGUES[l]}
            </a>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div ref={boite} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-controls={idListe}
        aria-label={tr('Langue du site')}
        className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-medium uppercase text-[#3f4654] hover:bg-[#eef4ff] hover:text-[#0b1f44]', FOCUS)}
      >
        <Globe className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
        {actuelle}
        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', ouvert && 'rotate-180')} aria-hidden="true" />
      </button>
      <ul id={idListe} hidden={!ouvert} className="absolute right-0 top-full z-10 mt-2 min-w-[9.5rem] rounded-xl bg-white p-1.5 shadow-[0_0_0_1px_rgba(11,31,68,0.08),0_18px_40px_-18px_rgba(11,31,68,0.35)]">
        {LANGUES.map((l) => (
          <li key={l}>
            <a
              href={adresse(pathname, l)}
              hrefLang={l}
              lang={l}
              aria-current={l === actuelle ? 'true' : undefined}
              className={cn('flex min-h-10 items-center rounded-lg px-3 text-[14.5px]', l === actuelle ? 'font-semibold text-[#0167EA]' : 'text-[#3f4654] hover:bg-[#eef4ff] hover:text-[#0b1f44]', FOCUS)}
            >
              {NOMS_LANGUES[l]}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
