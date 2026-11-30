import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { Maximize2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Bouton, FOCUS } from './ui'
import { VIDEO_A_DU_SON, VIDEO_PRESENTATION } from './contenu'
import { tr } from '../i18n'

/**
 * Le haut de la page : ce que fait Diagly en deux lignes, les deux portes
 * d'entrée, puis l'animation de l'app sur ordinateur, qui part seule, dans un
 * cadre simple.
 * Fond blanc, sans décor : ni dégradé ni ordinateur.
 *
 * Sur téléphone, tout est aligné à gauche ; à partir de la tablette, centré.
 *
 * Le titre et le texte ne s'animent pas : ce sont eux que le navigateur
 * affiche en premier, ils ne doivent rien attendre. Seule la vidéo monte en
 * fondu.
 */
export function Hero() {
  return (
    // Le blanc remonte sous la barre du haut, transparente en début de page.
    <section id="haut" aria-labelledby="titre-accueil" className="relative -mt-[92px] bg-white pt-[92px]">
      <div className="mx-auto w-full max-w-[1200px] px-4 pt-10 text-left sm:px-6 sm:pt-14 sm:text-center lg:px-8">
        {/* Une petite étiquette de verre gris ; le drapeau y est discret, à la taille du texte. */}
        <p className="inline-flex items-center gap-2 rounded-lg bg-[linear-gradient(to_bottom,rgba(120,128,142,0.12),rgba(120,128,142,0.05))] py-1 pl-1.5 pr-2.5 text-[12px] font-medium text-[#3f4654] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0_0_1px_rgba(15,23,42,0.07)] sm:py-1.5 sm:pl-2 sm:pr-3 sm:text-[14px]">
          <DrapeauSuisse className="h-3.5 w-3.5 sm:h-4 sm:w-4" />{tr('Fait pour le bâtiment suisse')}
        </p>

        {/*
          Deux lignes : la promesse, puis ce qu'est Diagly, dans les mots qu'on tape pour le chercher.
          Sur téléphone, la première tient sur une seule ligne, en plus petit (sa taille suit la largeur
          de l'écran), et la seconde, en bleu, est la plus grande ; au-delà, les deux ont la même taille.
        */}
        <h1 id="titre-accueil" className="mx-auto mt-5 text-balance text-[clamp(1.75rem,3.6vw,2.875rem)] font-medium leading-[1.14] tracking-[-0.04em] text-[#0b1220] sm:mt-6">
          <span className="block max-sm:whitespace-nowrap max-sm:text-[5.55vw]">{tr('Diagnostic bâtiment, simplifié.')}</span>
          <span className="block text-[#0167EA] max-sm:mt-1 max-sm:text-[7.9vw] max-sm:leading-[1.1]">{tr('Le logiciel suisse de diagnostic bâtiment.')}</span>
        </h1>
        <p className="mx-auto mt-4 max-w-[46rem] text-pretty text-[16px] leading-[1.55] text-[#414b5c] sm:mt-5 sm:text-[20px] sm:leading-[1.6]">{tr('Métrés par l’IA, relevé sur place, chiffrage par code CFC et rapport à votre en-tête : tout le diagnostic dans un seul dossier.')}
        </p>

        {/* Deux gros boutons ; sur téléphone, sur toute la largeur, l'un sous l'autre. */}
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row sm:items-center sm:gap-4">
          <Bouton to="/register" className="min-h-14 w-full whitespace-nowrap px-6 text-[17px] sm:w-auto sm:px-9">{tr('Créer un compte gratuit')}
          </Bouton>
          <Bouton to="/fonctionnalites" variante="contour" className="min-h-14 w-full whitespace-nowrap px-6 text-[17px] sm:w-auto sm:px-9">{tr('Découvrir l’app')}
          </Bouton>
        </div>
      </div>

      <Video />
    </section>
  )
}

/**
 * Le drapeau suisse, dessiné : carré rouge, croix blanche aux bras un
 * sixième plus longs que larges (6 de large, 7 de long, sur 32).
 */
function DrapeauSuisse({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('shrink-0', className)}>
      <rect width="32" height="32" rx="6" fill="#DA291C" />
      <path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="#fff" />
    </svg>
  )
}

/**
 * Le quadrillage du fond, à la manière d'inview.ch : de grands carreaux aux
 * traits gris très fins, sur le blanc, et quelques traits bleus en dégradé
 * posés sur la trame. Il sert aux pages Fonctionnalités et Blog.
 *
 * La trame et ses traits bleus sont dans une même boîte, centrée, large de
 * COLONNES carreaux : ils tombent sur les mêmes pixels quelle que soit la
 * largeur de l'écran. Le carreau (--carreau) grandit avec l'écran.
 *
 * `long` : pour un haut de page qui descend loin. La trame couvre alors
 * toute la hauteur et ne s'efface que vers le bas ; ailleurs, elle s'efface
 * vers les bords.
 */
export function Quadrillage({ long = false }: { long?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden',
        long
          ? '[mask-image:linear-gradient(to_bottom,#000_70%,transparent)]'
          : '[mask-image:radial-gradient(ellipse_70%_80%_at_50%_25%,#000_45%,transparent_100%)]',
      )}
    >
      <div
        className="absolute inset-y-0 left-1/2 -translate-x-1/2 [--carreau:96px] sm:[--carreau:136px] [background-image:linear-gradient(to_right,rgba(15,23,42,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.07)_1px,transparent_1px)] [background-size:var(--carreau)_var(--carreau)]"
        style={{ width: `calc(${COLONNES} * var(--carreau))` }}
      >
        {TRAITS_BLEUS.map(([sens, ligne, de, a]) => (
          <span
            key={`${sens}${ligne}-${de}`}
            className={cn('absolute', sens === 'v' ? 'w-px bg-[linear-gradient(to_bottom,transparent,rgba(1,103,234,0.5),transparent)]' : 'h-px bg-[linear-gradient(to_right,transparent,rgba(1,103,234,0.5),transparent)]')}
            style={sens === 'v'
              ? { left: `calc(${ligne} * var(--carreau))`, top: `calc(${de} * var(--carreau))`, height: `calc(${a - de} * var(--carreau))` }
              : { top: `calc(${ligne} * var(--carreau))`, left: `calc(${de} * var(--carreau))`, width: `calc(${a - de} * var(--carreau))` }}
          />
        ))}
      </div>
    </div>
  )
}

// Un nombre impair de colonnes : le centre de l'écran tombe au milieu d'un carreau, pas sur un trait.
const COLONNES = 25

/**
 * Les traits bleus : sens (vertical ou horizontal), ligne de la trame
 * (colonne de 0 à 25, le centre de l'écran entre 12 et 13 ; ou rangée,
 * 0 en haut), puis du carreau au carreau. Loin du centre surtout, pour
 * laisser le titre au calme ; sur téléphone, seules les colonnes 11 à 14
 * se voient.
 */
const TRAITS_BLEUS: ['v' | 'h', number, number, number][] = [
  ['v', 9, 0, 4],
  ['v', 6, 2, 7],
  ['v', 16, 1, 5],
  ['v', 18, 0, 3],
  ['v', 14, 3, 6],
  ['h', 2, 6, 9],
  ['h', 4, 16, 19],
]

/**
 * L'animation de l'app sur ordinateur, dans un cadre aux coins arrondis, posé
 * sur une pile de deux feuilles de verre gris qui dépassent en haut (retirées
 * un moment le 30 novembre 2026 « pour voir », puis remises à la demande de Jack).
 *
 * Le cadre montre d'abord l'accueil de l'application, une vraie capture prise
 * sur le dossier d'exemple : c'est la première image de l'animation
 * (VIDEO_PRESENTATION, contenu.ts), qui part seule dès que la page vit, sans
 * son, et tourne en boucle ; sa dernière image est aussi la première. Elle se
 * passe de la barre du navigateur : un clic dans le cadre la met en pause, le
 * bouton la reprend, et une petite barre apparaît en bas à gauche au survol
 * (toujours là sur un écran tactile, et quand l'animation est en pause) :
 * pause ou lecture, retour au début, plein écran, position dans l'animation, et le son
 * quand il y a une voix off (VIDEO_A_DU_SON), coupé au départ. Si la personne
 * a demandé moins de mouvement, ou si le navigateur refuse le départ
 * automatique, rien ne bouge : le bouton de lecture attend. Sans vidéo, le bouton n'est qu'un dessin, et une ligne dit
 * qu'elle arrive (sauf sur téléphone, où le cadre est trop petit pour elle).
 */
/** Une feuille de verre derrière le cadre de la vidéo. */
const VERRE = 'absolute -z-10 h-24 rounded-t-xl backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_0_0_1px_rgba(255,255,255,0.35),0_0_0_1px_rgba(15,23,42,0.07),0_10px_24px_-14px_rgba(15,23,42,0.25)] sm:rounded-t-2xl'

function Video() {
  // Dans le navigateur, la page vit ; dans le HTML du build, pas encore : la capture seule, sans bouton.
  const vivante = useSyncExternalStore(sansAbonnement, () => true, () => false)
  const mouvementReduit = useSyncExternalStore(suivreMouvementReduit, () => window.matchMedia(MOUVEMENT_REDUIT).matches, () => false)
  // Le dernier choix de la personne (lire, mettre en pause) ; sans choix, l'animation part seule,
  // sauf si elle a demandé moins de mouvement : le bouton de lecture attend alors.
  const [choix, setChoix] = useState<'lecture' | 'pause' | null>(null)
  const [muet, setMuet] = useState(true)
  /** Où en est l'animation, de 0 à 1. */
  const [position, setPosition] = useState(0)
  const video = useRef<HTMLVideoElement>(null)
  const etat: 'depart' | 'attente' | 'lecture' | 'pause' = !VIDEO_PRESENTATION ? 'attente' : !vivante ? 'depart' : choix ?? (mouvementReduit ? 'attente' : 'lecture')
  const setEtat = setChoix

  /** La vidéo en plein écran : utile sur téléphone, où le cadre est petit. Safari sur iPhone a sa propre méthode. */
  const agrandir = () => {
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
    if (!v) return
    if (typeof v.requestFullscreen === 'function') void v.requestFullscreen().catch(() => v.webkitEnterFullscreen?.())
    else v.webkitEnterFullscreen?.()
  }

  // Lire, c'est demander au navigateur : s'il refuse (économie d'énergie, réglage), le bouton de lecture revient.
  useEffect(() => {
    if (etat !== 'lecture') return
    video.current?.play().catch(() => setChoix('pause'))
  }, [etat])

  return (
    <div className="mx-auto mt-14 w-full max-w-[1200px] px-4 pb-16 sm:px-6 sm:pb-24 lg:mt-16 lg:px-8">
      <div className="dp-anim relative isolate mx-auto w-full max-w-[1040px]">
        {/* Deux feuilles de verre gris, vides, qui dépassent derrière le cadre : une pile de fenêtres. */}
        <span aria-hidden="true" className={cn(VERRE, 'inset-x-[7%] -top-5 bg-[linear-gradient(to_bottom,rgba(120,128,142,0.14),rgba(120,128,142,0.04))] sm:-top-7')} />
        <span aria-hidden="true" className={cn(VERRE, 'inset-x-[3.5%] -top-2.5 bg-[linear-gradient(to_bottom,rgba(120,128,142,0.24),rgba(120,128,142,0.08))] sm:-top-3.5')} />
        <figure className="group/cadre relative aspect-[1800/1125] w-full overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_rgba(11,31,68,0.1),0_30px_70px_-30px_rgba(11,31,68,0.32)] [container-type:inline-size] sm:rounded-2xl">
          <figcaption className="sr-only">{tr('L’application Diagly sur ordinateur : l’accueil, avec le dossier à reprendre, ses relevés, ses urgences et son coût estimé. L’animation suit un dossier : les quatre façons de le créer, la lecture des plans par l’IA, le relevé d’un ouvrage et de son état, le chiffrage, les variantes de rénovation, puis le rapport.')}
          </figcaption>
          <img
            src="/accueil/app-accueil.webp"
            alt=""
            width={1800}
            height={1125}
            fetchPriority="high"
            className="block h-full w-full object-cover object-top"
          />
          {VIDEO_PRESENTATION && (etat === 'lecture' || etat === 'pause') && (
            <>
              {/* Sans fond : la capture reste dessous le temps que la vidéo charge. */}
              <video
                ref={video}
                src={VIDEO_PRESENTATION}
                loop
                playsInline
                preload="auto"
                muted={!VIDEO_A_DU_SON || muet}
                onTimeUpdate={(e) => setPosition(e.currentTarget.duration ? e.currentTarget.currentTime / e.currentTarget.duration : 0)}
                className="absolute inset-0 h-full w-full object-cover"
              />
              {etat === 'lecture' ? (
                // Le cadre entier met en pause, pour la souris ; au clavier et au lecteur d'écran, c'est le bouton de la barre.
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={() => { video.current?.pause(); setEtat('pause') }}
                  className="absolute inset-0 h-full w-full cursor-pointer"
                />
              ) : (
                <Lecture libelle="Reprendre l’animation" onLire={() => setEtat('lecture')} />
              )}
              <div
                className={cn(
                  'absolute bottom-2 left-2 flex items-center gap-0.5 rounded-xl bg-white/90 p-1 shadow-[0_0_0_1px_rgba(11,31,68,0.1),0_6px_16px_-8px_rgba(11,31,68,0.45)] backdrop-blur transition-opacity duration-200 sm:bottom-3.5 sm:left-3.5',
                  etat === 'pause' ? 'opacity-100' : 'opacity-0 group-hover/cadre:opacity-100 group-focus-within/cadre:opacity-100 [@media(hover:none)]:opacity-100',
                )}
              >
                {etat === 'lecture' ? (
                  <button type="button" aria-label={tr('Mettre l’animation en pause')} onClick={() => { video.current?.pause(); setEtat('pause') }} className={COMMANDE}>
                    <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                  </button>
                ) : (
                  <button type="button" aria-label={tr('Reprendre l’animation')} onClick={() => setEtat('lecture')} className={COMMANDE}>
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={tr('Revenir au début de l’animation')}
                  onClick={() => { if (video.current) video.current.currentTime = 0; setPosition(0); setEtat('lecture') }}
                  className={COMMANDE}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" aria-label={tr('Agrandir l’animation en plein écran')} onClick={agrandir} className={COMMANDE}>
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                </button>
                {VIDEO_A_DU_SON && (
                  <button type="button" aria-label={muet ? tr('Mettre le son') : tr('Couper le son')} aria-pressed={!muet} onClick={() => setMuet(!muet)} className={COMMANDE}>
                    {muet ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                  </button>
                )}
                {/* La position, à déplacer : cachée quand le cadre est trop étroit pour elle. */}
                <input
                  type="range"
                  min={0}
                  max={1000}
                  value={Math.round(position * 1000)}
                  aria-label={tr('Position dans l’animation')}
                  onChange={(e) => {
                    const v = video.current
                    const p = Number(e.currentTarget.value) / 1000
                    if (v && v.duration) v.currentTime = p * v.duration
                    setPosition(p)
                  }}
                  className={cn('mx-2 hidden h-1 w-24 cursor-pointer accent-[#0167EA] lg:block', FOCUS)}
                />
              </div>
            </>
          )}
          {etat === 'attente' && <Lecture onLire={VIDEO_PRESENTATION ? () => setEtat('lecture') : undefined} />}
        </figure>
      </div>
    </div>
  )
}

/** Un bouton de la petite barre de la vidéo. */
const COMMANDE = cn('flex h-8 w-8 items-center justify-center rounded-lg text-[#0b1220] transition-colors hover:bg-[#eef1f5] sm:h-9 sm:w-9', FOCUS)

const MOUVEMENT_REDUIT = '(prefers-reduced-motion: reduce)'
const sansAbonnement = () => () => {}
/** S'abonne au réglage « réduire les animations » du système. */
function suivreMouvementReduit(prevenir: () => void) {
  const m = window.matchMedia(MOUVEMENT_REDUIT)
  m.addEventListener('change', prevenir)
  return () => m.removeEventListener('change', prevenir)
}


/**
 * Le bouton de lecture au centre du cadre, dans ses trois cercles. Avec
 * `onLire`, c'est un vrai bouton (`libelle` : ce qu'il annonce aux lecteurs
 * d'écran) ; sans, un dessin et la ligne qui annonce la vidéo. Tout se mesure
 * au diamètre du bouton (--d), qui suit la largeur du cadre.
 */
function Lecture({ onLire, libelle = 'Lire l’animation de présentation' }: { onLire?: () => void; libelle?: string }) {
  const disque = cn(
    'relative flex h-[var(--d)] w-[var(--d)] shrink-0 items-center justify-center rounded-full bg-[#0167EA] text-white shadow-[0_18px_40px_-10px_rgba(1,103,234,0.55)]',
    onLire && cn('transition-transform duration-200 hover:scale-[1.06] active:scale-95', FOCUS),
  )
  const triangle = <Play className="ml-[6%] h-[36%] w-[36%] fill-current" aria-hidden="true" />
  return (
    <div className="absolute left-1/2 top-1/2 flex h-0 w-0 items-center justify-center" style={{ '--d': 'clamp(52px, 8.6cqw, 92px)' } as CSSProperties}>
      {/* Un voile clair derrière les cercles : ils se lisent sur la capture. */}
      <span aria-hidden="true" className="absolute h-[calc(var(--d)*3.6)] w-[calc(var(--d)*3.6)] shrink-0 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.94)_0%,rgba(255,255,255,0.82)_38%,rgba(255,255,255,0)_70%)]" />
      {CERCLES.map(([rapport, opacite]) => (
        <span
          key={rapport}
          aria-hidden="true"
          className="hero-onde absolute shrink-0 rounded-full"
          style={{ width: `calc(var(--d) * ${rapport})`, height: `calc(var(--d) * ${rapport})`, boxShadow: `inset 0 0 0 1.5px rgba(1,103,234,${opacite})` }}
        />
      ))}
      {onLire ? (
        <button type="button" onClick={onLire} aria-label={libelle} className={disque}>{triangle}</button>
      ) : (
        <>
          <span aria-hidden="true" className={disque}>{triangle}</span>
          <p className="absolute top-[calc(var(--d)*0.82)] hidden whitespace-nowrap rounded-lg bg-white px-3 py-1 text-[13px] font-medium text-[#0b1220] shadow-[0_1px_3px_rgba(11,31,68,0.16)] sm:block">{tr('La vidéo arrive bientôt.')}
          </p>
        </>
      )}
    </div>
  )
}

/** Les trois cercles autour du bouton : diamètre en nombre de boutons, opacité du trait. */
const CERCLES: [number, number][] = [
  [1.48, 0.4],
  [2.02, 0.3],
  [2.59, 0.25],
]
