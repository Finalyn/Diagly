import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Menu, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { NAV, type OutilNav } from './contenu'
import { FOCUS, LienSite } from './ui'
import { LANGUES_OUVERTES, tr } from '../i18n'
import { ChoixLangue } from './ChoixLangue'

/**
 * La barre du haut : une barre flottante, blanche et légèrement translucide,
 * aux coins arrondis, qui reste en haut de l'écran pendant la lecture. Le
 * logo et les ancres à gauche, le compte à droite.
 *
 * L'en-tête occupe 92 px de haut (12 + 64 + 16) : les hauts de page remontent
 * dessous de cette hauteur (-mt-[92px]). Autour de la barre, il laisse passer
 * les clics vers la page.
 *
 * Fonctionnalités ouvre, au survol ou par sa flèche, la liste des outils
 * (MenuOutils). Sous 1024 px, tout passe dans un menu, qu'Échap ou un choix
 * referment ; les outils y sont listés sous Fonctionnalités.
 */
export function Entete() {
  const [ouvert, setOuvert] = useState(false)
  const idMenu = useId()

  useEffect(() => {
    if (!ouvert) return
    const fermer = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    window.addEventListener('keydown', fermer)
    return () => window.removeEventListener('keydown', fermer)
  }, [ouvert])

  return (
    <header className="pointer-events-none sticky top-0 z-50 px-4 pb-4 pt-3 sm:px-6">
      <a href="#contenu" className={cn('pointer-events-auto sr-only rounded-lg bg-white px-4 py-2 text-[14px] font-medium focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50', FOCUS)}>{tr('Aller au contenu')}
      </a>
      <div className="pointer-events-auto mx-auto grid h-16 w-full max-w-[1040px] grid-cols-[auto_1fr] items-center gap-3 rounded-2xl bg-white/85 pl-4 pr-2 shadow-[0_0_0_1px_rgba(11,31,68,0.08),0_10px_30px_-14px_rgba(11,31,68,0.22)] backdrop-blur-xl sm:pl-5 sm:pr-2.5 lg:grid-cols-[auto_1fr_auto]">
        <LienSite to="/#haut" aria-label={tr('Diagly, accueil')} className={cn('flex min-h-11 shrink-0 items-center justify-self-start rounded-md', FOCUS)}>
          <img src="/diagly-logo.svg" alt="Diagly" width={101} height={32} className="h-8 w-auto" />
        </LienSite>

        <nav aria-label={tr('Le site')} className="hidden justify-self-start pl-3 lg:block">
          <ul className="flex items-center gap-0.5">
            {NAV.map((n) => n.outils ? <MenuOutils key={n.href} href={n.href} label={n.label} outils={n.outils} /> : (
              <li key={n.href}>
                <LienSite to={n.href} className={LIEN_BARRE}>
                  {tr(n.label)}
                </LienSite>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1 justify-self-end sm:gap-1.5">
          <ChoixLangue className="hidden md:block" />
          <LienSite to="/login" className={cn('hidden min-h-11 items-center whitespace-nowrap rounded-lg px-3 text-[15px] font-medium text-[#3f4654] hover:text-[#0b1f44] sm:inline-flex', FOCUS)}>{tr('Se connecter')}
          </LienSite>
          <LienSite
            to="/#demo"
            className={cn(
              'inline-flex min-h-11 items-center whitespace-nowrap rounded-xl bg-[#0167EA] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#0154c4] sm:px-[18px] sm:text-[15px]',
              FOCUS,
            )}
          >{tr('Réserver une démo')}
          </LienSite>
          <button
            type="button"
            onClick={() => setOuvert((o) => !o)}
            aria-expanded={ouvert}
            aria-controls={idMenu}
            aria-label={ouvert ? tr('Fermer le menu') : tr('Ouvrir le menu')}
            className={cn('flex h-11 w-11 items-center justify-center rounded-xl text-[#0b1f44] hover:bg-black/[0.05] lg:hidden', FOCUS)}
          >
            {ouvert ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <nav id={idMenu} aria-label={tr('Menu')} hidden={!ouvert} className="pointer-events-auto mx-auto mt-2 max-h-[calc(100dvh-104px)] w-full max-w-[1040px] overflow-y-auto rounded-2xl border border-black/[0.06] bg-white shadow-[0_12px_32px_-12px_rgba(15,23,42,0.22)] lg:hidden">
        <ul className="px-3 py-2">
          {NAV.map((n) => (
            <li key={n.href}>
              <LienSite to={n.href} onClick={() => setOuvert(false)} className={cn('flex min-h-12 items-center rounded-lg px-2 text-[16px] font-medium text-[#0b1f44]', FOCUS)}>
                {tr(n.label)}
              </LienSite>
              {n.outils && (
                <ul className="mb-2 grid grid-cols-2 gap-x-2 pl-2">
                  {n.outils.map((o) => (
                    <li key={o.href}>
                      <LienSite to={o.href} onClick={() => setOuvert(false)} className={cn('flex min-h-11 items-center rounded-lg px-2 text-[14px] text-[#4b5563]', FOCUS)}>
                        {tr(o.label)}
                      </LienSite>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
          <li className="sm:hidden">
            <LienSite to="/login" onClick={() => setOuvert(false)} className={cn('flex min-h-12 items-center rounded-lg px-2 text-[16px] font-medium text-[#0167EA]', FOCUS)}>{tr('Se connecter')}
            </LienSite>
          </li>
          {LANGUES_OUVERTES && (
            <li className="mt-1 px-2 pb-1 pt-3 text-[14.5px] text-[#4b5563] shadow-[inset_0_1px_0_rgba(11,31,68,0.08)] md:hidden">
              <ChoixLangue enLigne />
            </li>
          )}
        </ul>
      </nav>
    </header>
  )
}

const LIEN_BARRE = cn('block whitespace-nowrap rounded-lg px-3 py-2 text-[15px] font-medium text-[#3f4654] transition-colors hover:bg-[#eef4ff] hover:text-[#0b1f44]', FOCUS)

/**
 * Fonctionnalités et sa liste d'outils, sur ordinateur. Le mot mène à la
 * page ; le survol, ou la flèche à côté (clavier, écran tactile), ouvre la
 * liste. Elle se referme quand la souris ou le focus la quittent, sur Échap,
 * ou d'un clic ailleurs. La marge du haut du panneau fait partie de la zone
 * survolée : la souris peut descendre de la barre au panneau sans le fermer.
 */
function MenuOutils({ href, label, outils }: { href: string; label: string; outils: OutilNav[] }) {
  const [ouvert, setOuvert] = useState(false)
  const zone = useRef<HTMLLIElement>(null)
  const fleche = useRef<HTMLButtonElement>(null)
  const idPanneau = useId()

  useEffect(() => {
    if (!ouvert) return
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOuvert(false); fleche.current?.focus() } }
    const ailleurs = (e: PointerEvent) => { if (!zone.current?.contains(e.target as Node)) setOuvert(false) }
    window.addEventListener('keydown', echap)
    document.addEventListener('pointerdown', ailleurs)
    return () => { window.removeEventListener('keydown', echap); document.removeEventListener('pointerdown', ailleurs) }
  }, [ouvert])

  return (
    <li
      ref={zone}
      className="relative flex items-center"
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOuvert(true) }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOuvert(false) }}
      onBlur={(e) => { if (!zone.current?.contains(e.relatedTarget as Node)) setOuvert(false) }}
    >
      <LienSite to={href} className={cn(LIEN_BARRE, 'pr-1.5')}>{tr(label)}</LienSite>
      <button
        ref={fleche}
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-controls={idPanneau}
        aria-label={ouvert ? tr('Fermer la liste des fonctionnalités') : tr('Voir la liste des fonctionnalités')}
        className={cn('-ml-1 flex h-9 w-7 items-center justify-center rounded-lg text-[#3f4654] hover:text-[#0b1f44]', FOCUS)}
      >
        <ChevronDown className={cn('h-4 w-4 transition-transform duration-200', ouvert && 'rotate-180')} aria-hidden="true" />
      </button>

      <div id={idPanneau} hidden={!ouvert} className="absolute -left-3 top-full w-[560px] pt-5">
        <div className="rounded-2xl bg-white p-3 shadow-[0_0_0_1px_rgba(11,31,68,0.08),0_24px_60px_-24px_rgba(11,31,68,0.3)]">
          <ul className="grid grid-cols-2 gap-x-1">
            {outils.map((o) => (
              <li key={o.href}>
                <LienSite to={o.href} onClick={() => setOuvert(false)} className={cn('block rounded-xl px-4 py-3 transition-colors hover:bg-[#f5f7fa]', FOCUS)}>
                  <span className="block text-[15px] font-medium text-[#0b1220]">{tr(o.label)}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-[#6b7280]">{tr(o.detail)}</span>
                </LienSite>
              </li>
            ))}
          </ul>
          <div className="mt-2 px-4 pb-1 pt-3 shadow-[inset_0_1px_0_rgba(11,31,68,0.08)]">
            <LienSite to={href} onClick={() => setOuvert(false)} className={cn('inline-flex min-h-9 items-center rounded-md text-[14px] font-medium text-[#0167EA] hover:text-[#0154c4]', FOCUS)}>{tr('Toutes les fonctionnalités')}
            </LienSite>
          </div>
        </div>
      </div>
    </li>
  )
}
