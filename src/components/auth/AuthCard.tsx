import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { estAppNative } from '@/lib/plateforme'
import { cn } from '@/lib/utils'

/**
 * Coquille des écrans de connexion (connexion, création de compte, mot de
 * passe oublié, réinitialisation).
 *
 * Sur ordinateur, dans le navigateur : deux volets. À gauche le formulaire,
 * le logo en haut, les liens légaux en bas ; à droite un bloc aux coins
 * arrondis : des photos d'immeubles qui se succèdent en fondu,
 * et dessus les deux lignes du héros du
 * site. L'écran tient dans la fenêtre, sans défilement : si elle est trop
 * basse, seul le volet du formulaire défile.
 *
 * Sur téléphone, sur tablette et dans l'app iPhone/iPad : le formulaire seul,
 * comme avant. Sur téléphone, pas de cadre : il occupe l'écran comme dans une
 * app, sans carte coincée entre deux bords.
 */

/**
 * Les images du volet de droite, dans l'ordre : trois illustrations générées
 * avec Magnific (des immeubles à rénover, avant travaux, en plan large), mises
 * en ligne à la demande de Jack le 30 novembre 2026. À savoir : son compte
 * Magnific était alors en offre gratuite, qui réserve ces images à un usage
 * personnel. Pour en changer, mettre le fichier dans public/accueil/connexion/.
 */
const PHOTOS: { src: string; alt: string }[] = [
  { src: '/accueil/connexion/immeuble-1.webp', alt: 'Un immeuble d’habitation au bord d’un lac, à rénover.' },
  { src: '/accueil/connexion/immeuble-2.webp', alt: 'Un immeuble locatif des années 1970, à rénover, dans son quartier.' },
  { src: '/accueil/connexion/immeuble-3.webp', alt: 'Une maison de vieille ville à rénover, sur une rue pavée.' },
]
/** Le temps que reste une image, en millisecondes. */
const DUREE_PHOTO = 6500

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  // Les deux volets sont pour le site ; l'app n'a pas de vitrine.
  const volets = !estAppNative
  return (
    // Les marges de l'écran sont sur le bloc intérieur : posées ici, à côté de
    // safe-top et safe-sides (des classes hors des utilitaires, qui l'emportent),
    // elles étaient annulées, et sur iPhone le formulaire touchait les bords.
    <div className={cn('safe-sides relative flex min-h-dvh items-center justify-center overflow-x-hidden bg-gradient-to-b from-white to-[#eef0f3]', volets && 'lg:h-dvh lg:items-stretch lg:justify-start lg:overflow-hidden lg:bg-white lg:bg-none')}>
      <div className={cn('flex w-full items-center justify-center', volets && 'lg:relative lg:w-[46%] lg:shrink-0 lg:overflow-y-auto')}>
        <div className={cn('ecran-auth relative w-full max-w-md px-6 pb-10 pt-[calc(var(--safe-top)+2.5rem)] sm:px-4', volets && 'lg:static lg:my-auto lg:max-w-[26rem] lg:py-20')}>
          {/* Le logo de l'app, comme dans le menu de gauche (Sidebar.tsx). */}
          <Link to="/" aria-label="Diagly" className={cn('mb-10 flex items-center justify-center gap-2.5 sm:mb-8', volets && 'lg:absolute lg:left-10 lg:top-9 lg:mb-0')}>
            <img src="/diagly-logo.svg" alt="" width={126} height={40} className="h-10 w-auto" />
          </Link>

          {/* Panneau verre dépoli sur tablette ; sans cadre sur téléphone, et dans le volet de gauche sur ordinateur. */}
          <div className={cn('sm:rounded-[28px] sm:border sm:border-black/[0.06] sm:bg-white/80 sm:p-9 sm:shadow-[0_24px_70px_-24px_rgba(0,0,0,0.20)] sm:backdrop-blur-2xl', volets && 'lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none')}>
            <div className={cn('mb-8 text-center sm:mb-7', volets && 'lg:text-left')}>
              <h1 className={cn('text-[28px] font-semibold tracking-tight text-neutral-900 sm:text-[26px]', volets && 'lg:text-[32px] lg:font-medium lg:tracking-[-0.035em]')}>{title}</h1>
              {subtitle && <p className={cn('mt-2 text-sm leading-relaxed text-neutral-500', volets && 'lg:text-[15.5px]')}>{subtitle}</p>}
            </div>
            {children}
          </div>

          <p className={cn('mt-8 text-center text-xs text-neutral-400 sm:mt-6', volets && 'lg:absolute lg:inset-x-10 lg:bottom-8 lg:mt-0 lg:flex lg:justify-between lg:text-left')}>
            <span>Diagnostic de bâtiment · Suisse</span>
            {volets && (
              <span className="hidden gap-4 lg:flex">
                <Link to="/confidentialite" className="hover:text-neutral-700">Confidentialité</Link>
                <Link to="/cgu" className="hover:text-neutral-700">Conditions générales</Link>
              </span>
            )}
          </p>
        </div>
      </div>

      {volets && <Vitrine />}
    </div>
  )
}

/**
 * Le volet de droite, sur ordinateur : les images qui se succèdent, et les deux lignes du héros du site. Si la personne
 * a demandé moins de mouvement, la première image reste.
 */
function Vitrine() {
  const [rang, setRang] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const minuterie = window.setInterval(() => setRang((r) => (r + 1) % PHOTOS.length), DUREE_PHOTO)
    return () => window.clearInterval(minuterie)
  }, [])

  return (
    <aside className="relative m-3 ml-0 hidden flex-1 overflow-hidden rounded-[28px] bg-[#0b1f44] text-white lg:block">
      {PHOTOS.map((p, i) => (
        <img
          key={p.src}
          src={p.src}
          alt={i === rang ? p.alt : ''}
          aria-hidden={i === rang ? undefined : true}
          decoding="async"
          loading={i === 0 ? 'eager' : 'lazy'}
          className={cn('absolute inset-0 h-full w-full object-cover object-[50%_82%] transition-opacity duration-[1400ms] ease-in-out', i === rang ? 'opacity-100' : 'opacity-0')}
        />
      ))}
      {/* Un voile bleu nuit en haut, pour que le texte se lise sur le ciel. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[58%] bg-[linear-gradient(to_bottom,rgba(11,31,68,0.82),rgba(11,31,68,0.5)_45%,rgba(11,31,68,0))]" />
      <div className="relative px-12 pt-14 xl:px-14 xl:pt-16">
        <p className="text-balance text-[clamp(1.875rem,2.7vw,2.625rem)] font-medium leading-[1.1] tracking-[-0.035em]">
          Diagnostic bâtiment, simplifié.
        </p>
        <p className="mt-4 max-w-[28rem] text-pretty text-[17px] leading-[1.55] text-white/85">
          Le logiciel suisse de diagnostic bâtiment.
        </p>
      </div>
      {/* Où l'on en est dans la suite d'images. */}
      <div className="absolute inset-x-0 bottom-0 flex px-6 pb-5">
        <span aria-hidden="true" className="flex gap-1.5">
          {PHOTOS.map((p, i) => (
            <span key={p.src} className={cn('h-1 rounded-full transition-all duration-500', i === rang ? 'w-6 bg-white' : 'w-1.5 bg-white/45')} />
          ))}
        </span>
      </div>
    </aside>
  )
}
