import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { prefixe, tr } from '../i18n'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { typo } from './typo'

/**
 * Le vocabulaire du site public (accueil et page Fonctionnalités) : boutons,
 * liens d'une page à l'autre, en-tête de section, apparition au défilement.
 *
 * Tout ce qui revient d'une section à l'autre vit ici, pour que la page parle
 * une seule langue visuelle.
 */

/** L'anneau de focus de la page : bleu Diagly, décalé, visible au clavier seulement. */
export const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#0167EA]'

/**
 * Ce qui n'existe qu'en français (l'application, la connexion, le blog, la
 * gestion d'une démo) : depuis le site dans une autre langue, on y va par un
 * lien simple, hors du préfixe de langue que porte le routeur.
 */
const horsLangue = (to: string) => prefixe() !== '' && /^\/(login|register|forgot-password|app|blog|demo|commander)(?:[/?#]|$)/.test(to)

const BOUTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-medium transition-colors'

/**
 * Bouton principal : plein, bleu Diagly, plat, sans halo coloré (le halo faisait
 * « néon »), rectangulaire à coins légèrement arrondis. `to` pour une route, `href`
 * pour une ancre ou un lien externe.
 */
export function Bouton({ children, to, href, variante = 'plein', className }: {
  children: ReactNode
  to?: string
  href?: string
  variante?: 'plein' | 'contour' | 'clair'
  className?: string
}) {
  const styles = cn(
    BOUTON, FOCUS,
    variante === 'plein' && 'bg-[#0167EA] text-white shadow-[0_1px_2px_rgba(15,23,42,0.14)] hover:bg-[#0154c4]',
    variante === 'contour' && 'bg-white text-[#1d1d1f] ring-1 ring-inset ring-black/[0.12] hover:bg-[#f5f5f7]',
    variante === 'clair' && 'bg-white text-[#0b1220] hover:bg-white/90',
    className,
  )
  if (to && !horsLangue(to)) return <Link to={to} className={styles}>{children}</Link>
  return <a href={to ?? href} className={styles}>{children}</a>
}

/**
 * Un lien du site public. Vers une ancre de la page où l'on est déjà, c'est
 * une ancre ordinaire : le navigateur défile. Vers une autre page, c'est un
 * lien du routeur, et la page d'arrivée descend à l'ancre (useAncre). Une
 * adresse e-mail ou un site externe restent des liens simples.
 */
export function LienSite({ to, className, children, onClick, 'aria-label': ariaLabel }: {
  to: string
  className?: string
  children: ReactNode
  onClick?: () => void
  'aria-label'?: string
}) {
  const { pathname } = useLocation()
  if (/^(mailto:|tel:|https?:)/.test(to) || horsLangue(to)) return <a href={to} className={className} onClick={onClick} aria-label={ariaLabel}>{children}</a>
  const [chemin, ancre] = to.split('#')
  if (ancre !== undefined && (chemin === '' || chemin === pathname)) {
    return <a href={`#${ancre}`} className={className} onClick={onClick} aria-label={ariaLabel}>{children}</a>
  }
  return <Link to={to} className={className} onClick={onClick} aria-label={ariaLabel}>{children}</Link>
}

/** Lien texte suivi d'une flèche, pour l'action secondaire d'un bloc. */
export function LienFleche({ children, href, to, className }: { children: ReactNode; href?: string; to?: string; className?: string }) {
  const styles = cn('group inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-[#0167EA] hover:text-[#0154c4]', FOCUS, className)
  const contenu = <>{children}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></>
  return to ? <Link to={to} className={styles}>{contenu}</Link> : <a href={href} className={styles}>{contenu}</a>
}

/**
 * L'en-tête centré d'une section : un grand titre, puis une ligne de
 * sous-titre. La partie du titre qui porte la promesse passe en bleu
 * (Accent).
 */
export function EnTeteCentre({ titre, sousTitre, id, sombre, className }: {
  titre: ReactNode
  sousTitre?: ReactNode
  id?: string
  sombre?: boolean
  className?: string
}) {
  return (
    <Apparition className={cn('mx-auto flex max-w-3xl flex-col items-center text-center', className)}>
      <h2
        id={id}
        className={cn(
          'text-balance text-[clamp(2.1rem,4.6vw,3.4rem)] font-semibold leading-[1.06] tracking-[-0.04em]',
          sombre ? 'text-white' : 'text-[#0b1220]',
        )}
      >
        {typo(titre)}
      </h2>
      {sousTitre && (
        <p className={cn('mt-4 max-w-[38rem] text-pretty text-[15.5px] leading-[1.6]', sombre ? 'text-white/60' : 'text-[#6b7280]')}>
          {typo(sousTitre)}
        </p>
      )}
    </Apparition>
  )
}

/**
 * La partie d'un titre qui porte la promesse, en bleu Diagly. Elle passe à la
 * ligne d'un bloc plutôt que de laisser un mot bleu seul en fin de ligne.
 */
export function Accent({ children, clair }: { children: ReactNode; clair?: boolean }) {
  return <span className={cn('inline-block', clair ? 'text-[#a9cbff]' : 'text-[#0167EA]')}>{children}</span>
}

/**
 * La largeur commune des sections, avec la gouttière de 16 px sur téléphone.
 * `aligne` : la largeur de la barre du haut (1040 px, Entete.tsx) et du cadre
 * de la vidéo du héros ; le contenu commence alors au bord gauche de la barre
 * et finit à son bord droit. C'est la largeur des sections de l'accueil.
 */
export function Conteneur({ children, className, aligne }: { children: ReactNode; className?: string; aligne?: boolean }) {
  return <div className={cn('mx-auto w-full px-4 sm:px-6', aligne ? 'max-w-[1088px]' : 'max-w-[1200px] lg:px-8', className)}>{children}</div>
}

/**
 * Fait apparaître un bloc quand il entre à l'écran : un fondu et un léger
 * glissement vers le haut, une seule fois.
 *
 * Le mouvement réduit est respecté par la feuille de style (index.css) : il
 * ne reste alors que le fondu. Sans IntersectionObserver, le bloc est
 * simplement visible.
 */
export function Apparition({ children, className, delai = 0, as: Balise = 'div' }: {
  children: ReactNode
  className?: string
  delai?: number
  as?: 'div' | 'li' | 'article' | 'section'
}) {
  const ref = useRef<HTMLElement | null>(null)
  // La classe est posée sur l'élément lui-même : apparaître ne fait pas
  // redessiner la maquette qu'il contient.
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const o = new IntersectionObserver((entrees) => {
      if (entrees.some((e) => e.isIntersecting)) { el.classList.add('est-visible'); o.disconnect() }
    }, { rootMargin: '0px 0px -8% 0px' })
    o.observe(el)
    return () => o.disconnect()
  }, [])
  return (
    <Balise
      ref={(el: HTMLElement | null) => { ref.current = el }}
      className={cn(typeof IntersectionObserver !== 'undefined' && 'accueil-apparition', className)}
      style={delai ? { transitionDelay: `${delai}ms` } : undefined}
    >
      {children}
    </Balise>
  )
}

/**
 * Une maquette pour les lecteurs d'écran : une image décrite d'une phrase.
 * Son contenu, du faux texte d'interface, leur est caché.
 */
export function Maquette({ description, children, className }: { description: string; children: ReactNode; className?: string }) {
  return (
    <figure role="img" aria-label={tr(description)} className={cn('m-0', className)}>
      <div aria-hidden="true">{children}</div>
    </figure>
  )
}

/** La coche de Diagly : elle signale ce que fait l'IA, à la place de toute icône d'étincelle. */
export function MarqueIA({ className }: { className?: string }) {
  return <img src="/diagly-mark.svg" alt="" aria-hidden="true" className={cn('shrink-0', className)} />
}
