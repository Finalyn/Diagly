import { useEffect, useRef, useState, type ComponentType } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Apparition, Bouton, Conteneur, FOCUS, LienFleche } from '../ui'
import { useMouvementReduit } from '../mouvement'
import { typo } from '../typo'
import { SceneMetres, SceneRapport } from '../maquettes/Scenes'
import { cheminFonction } from '../fonctions'
import { tr } from '../../i18n'

/**
 * Les principales fonctionnalités, dans un bloc gris aux coins arrondis, de la
 * largeur de la barre du haut, posé sur le blanc de la page (une bande grise
 * d'un bord à l'autre faisait trop). Un en-tête à lui : une étiquette, le
 * titre sur deux lignes à gauche, la phrase en face. Puis, à gauche, les
 * quatre temps d'un diagnostic en liste fine (les métrés, le relevé, la base
 * de prix, le rapport), un seul ouvert à la fois, qu'on ouvre d'un clic ; à
 * droite, un seul grand visuel, posé à même le gris, sans cadre, qui change
 * avec le temps ouvert. Pas de gros titre par outil : le nom de l'étape, son
 * numéro, et son détail quand on l'ouvre. Le défilement de la page ne change
 * rien à l'étape ouverte (essayé, puis retiré).
 *
 * Les visuels : le plan lu par l'IA et le rez monté (maquettes/Scenes.tsx),
 * la fiche d'un ouvrage relevé et celle d'un article de la base de prix, deux
 * vrais écrans de l'app posés tels quels, sans appareil autour (pas de
 * tablette sur l'accueil), et les premières pages du rapport en éventail. La
 * scène des métrés se joue quand elle est ouverte et à l'écran ; en mouvement
 * réduit, elle reste sur son image finale.
 *
 * Sur téléphone, pas de colonne de droite : le visuel se glisse sous le texte
 * de l'étape ouverte.
 */

interface Outil {
  id: string
  titre: string
  texte: string
  points: string[]
  /** Une autre façon d'y arriver, sous les coches : pour les métrés, quand on n'a pas de plan. */
  sinon?: { question: string; texte: string }
  /** Où mène le lien, s'il ne va pas à la page de la fonctionnalité : une autre page, ou la démo plus bas. */
  lien?: { to?: string; href?: string; libelle: string }
  Scene: ComponentType<{ joue: boolean }>
  /** La largeur du visuel dans son cadre : une fiche en hauteur y prend moins de place qu'une scène. */
  largeur: string
}

const OUTILS: Outil[] = [
  {
    id: 'metres',
    titre: 'Les métrés, tirés de vos plans',
    texte: 'L’IA lit vos plans, en PDF ou photographiés, dessine les pièces et compte portes et fenêtres. Vous validez.',
    points: ['Échelle vérifiée sur une cote', 'Pièces, façades, portes et fenêtres', 'Surfaces SIA 416 étage par étage'],
    lien: { to: cheminFonction('demarrer'), libelle: 'Les quatre façons de démarrer' },
    Scene: SceneMetres,
    largeur: 'w-full',
  },
  {
    id: 'releve',
    titre: 'Le relevé, guidé sur place',
    texte: 'Le tour du bâtiment, ouvrage par ouvrage, photo par photo, sur iPad ou iPhone.',
    points: ['7 étapes, de la façade aux abords', 'Le Guide IA vérifie chaque photo', 'Même sans réseau, au sous-sol'],
    Scene: EcranReleve,
    largeur: 'w-[96%]',
  },
  {
    id: 'chiffrage',
    titre: 'Une base de prix faite par le métier',
    texte: 'Chaque ouvrage, rangé par code CFC, avec ses travaux et son prix pour chaque état. Posés sur les quantités du bâtiment, ils font le devis tout seul.',
    points: ['Un prix et des travaux pour chaque état', 'Une correction profite à tous les devis', 'Honoraires, réserve et TVA compris'],
    lien: { href: '#demo', libelle: 'Demander une présentation de la base' },
    Scene: EcranBase,
    largeur: 'w-[56%]',
  },
  {
    id: 'rapports',
    titre: 'Le rapport, avec votre logo',
    texte: 'Votre logo et vos coordonnées en tête de chaque page : le client reçoit le rapport de votre bureau. Tout vient du dossier, sans rien ressaisir.',
    points: ['Rapport, devis estimatif, présentation 16:9', 'Votre logo et votre couleur sur chaque page', 'En PDF ou par lien au client'],
    lien: { href: '#demo', libelle: 'Demander un rapport démo' },
    Scene: SceneRapport,
    largeur: 'w-full',
  },
]

/**
 * Un écran de l'app, pris sur le dossier d'exemple (public/accueil/ecrans/) et
 * posé tel quel : une fiche blanche aux coins arrondis, sans appareil autour.
 */
function Ecran({ nom, alt, largeurs, l, h, sizes }: { nom: string; alt: string; largeurs: [number, number]; l: number; h: number; sizes: string }) {
  const [petite, grande] = largeurs
  return (
    <img
      src={`/accueil/ecrans/${nom}-${grande}.webp`}
      srcSet={`/accueil/ecrans/${nom}-${petite}.webp ${petite}w, /accueil/ecrans/${nom}-${grande}.webp ${grande}w`}
      sizes={sizes}
      alt={tr(alt)}
      width={l}
      height={h}
      loading="lazy"
      decoding="async"
      className="block h-auto w-full rounded-2xl shadow-[0_0_0_1px_rgba(11,31,68,0.08),0_24px_50px_-28px_rgba(11,31,68,0.35)]"
    />
  )
}

/** La base de prix : la fiche des fenêtres en bois, avec ses travaux et son prix pour chaque état. */
function EcranBase() {
  return (
    <Ecran
      nom="base-article"
      alt={tr('La fiche d’un article de la base de prix de Diagly : les fenêtres en bois, code CFC 221, avec les travaux et le prix de chaque état.')}
      largeurs={[600, 1035]}
      l={1035}
      h={1350}
      sizes="(min-width: 1024px) 360px, 56vw"
    />
  )
}

/** Le relevé : la fiche d'un ouvrage, son état constaté et les travaux qui vont avec, l'année de pose, la photo. */
function EcranReleve() {
  return (
    <Ecran
      nom="releve-fiche"
      alt={tr('Le relevé d’un ouvrage dans Diagly : les fenêtres en bois de la façade, l’état constaté parmi quatre, les travaux qui vont avec, l’année de pose et la photo.')}
      largeurs={[800, 1400]}
      l={1400}
      h={1096}
      sizes="(min-width: 1024px) 620px, 92vw"
    />
  )
}

export function Atouts() {
  const [ouvert, setOuvert] = useState(0)
  const corps = useRef<HTMLDivElement>(null)
  const [enVue, setEnVue] = useState(false)
  const reduit = useMouvementReduit()

  useEffect(() => {
    const el = corps.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const ob = new IntersectionObserver(([e]) => setEnVue(e.isIntersecting), { threshold: 0.25 })
    ob.observe(el)
    return () => ob.disconnect()
  }, [])

  /** La scène de l'étape `i` se joue-t-elle : ouverte, à l'écran, et le mouvement n'est pas réduit. */
  const joue = (i: number) => i === ouvert && enVue && !reduit

  return (
    <section id="atouts" aria-labelledby="titre-atouts" className="scroll-mt-24 bg-white pt-12 sm:pt-16">
      <Conteneur aligne>
        {/* Le gris tient dans un bloc aux coins arrondis, de la largeur de la barre du haut : pas une bande d'un bord à l'autre de l'écran. */}
        <div className="rounded-[28px] bg-[#f3f4f6] px-5 py-9 sm:rounded-[32px] sm:px-10 sm:py-12">
        {/* L'en-tête de la section, à sa façon : une étiquette, le titre sur deux lignes à gauche, la phrase en face, à droite. */}
        <Apparition className="grid gap-4 lg:grid-cols-2 lg:items-end lg:gap-16">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#0167EA]">{tr('Fonctionnalités')}</p>
            <h2 id="titre-atouts" className="mt-3 text-[clamp(1.625rem,3vw,2.25rem)] font-medium leading-[1.15] tracking-[-0.035em] text-[#0b1220]">
              <span className="block">{tr('Tout le diagnostic,')}</span> <span className="block">{tr('dans un seul outil.')}</span>
            </h2>
          </div>
          <p className="max-w-[30rem] text-pretty text-[16.5px] leading-[1.6] text-[#5b6577] lg:justify-self-end lg:pb-1">
            {typo('L’IA propose, vous décidez. Chaque étape du diagnostic vit dans le même dossier.')}
          </p>
        </Apparition>

        <div ref={corps} className="mt-8 grid gap-10 lg:mt-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start lg:gap-12">
          <ol className="lg:min-h-[30rem]">
            {OUTILS.map((o, i) => (
              <Etape key={o.id} outil={o} rang={i + 1} ouvert={i === ouvert} joue={joue(i)} onOuvrir={() => setOuvert(i)} dernier={i === OUTILS.length - 1} />
            ))}
          </ol>

          {/* Le visuel de l'étape ouverte, sur ordinateur : les quatre sont là, l'un sur l'autre, un seul visible. */}
          <div className="relative hidden aspect-[4/3] lg:block">
            {OUTILS.map((o, i) => (
              <div
                key={o.id}
                aria-hidden={i !== ouvert}
                className={cn('absolute inset-0 flex items-center justify-center transition-opacity duration-500', i === ouvert ? 'opacity-100' : 'pointer-events-none opacity-0')}
              >
                {/* Une boîte 4:3 qui tient dans la colonne, quelle que soit sa hauteur : le visuel s'y pose. */}
                <div className="flex aspect-[4/3] h-full max-w-full items-center justify-center">
                  <div className={o.largeur}><o.Scene key={joue(i) ? 'joue' : 'fixe'} joue={joue(i)} /></div>
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>
      </Conteneur>

      <Conteneur aligne className="pb-10 pt-8 sm:pb-12 sm:pt-10">
        <Apparition className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Bouton to="/fonctionnalites" className="w-full px-6 sm:w-auto">{tr('Découvrir toutes les fonctionnalités')}
          </Bouton>
          <Bouton href="#demo" variante="contour" className="w-full px-6 sm:w-auto">{tr('Réserver une démo')}</Bouton>
        </Apparition>
      </Conteneur>
    </section>
  )
}

const FILET = 'rgba(11,31,68,0.09)'

/**
 * Une étape de la liste : son numéro et son nom, qu'on clique pour l'ouvrir ;
 * ouverte, son texte, ses trois points et son lien. Sur téléphone, son visuel
 * vient dessous.
 */
function Etape({ outil: o, rang, ouvert, joue, onOuvrir, dernier }: { outil: Outil; rang: number; ouvert: boolean; joue: boolean; onOuvrir: () => void; dernier: boolean }) {
  const detail = `detail-${o.id}`
  return (
    <li style={{ boxShadow: `inset 0 1px 0 ${FILET}${dernier ? `, inset 0 -1px 0 ${FILET}` : ''}` }}>
      <h3>
        <button
          type="button"
          aria-expanded={ouvert}
          aria-controls={detail}
          onClick={onOuvrir}
          className={cn('group flex w-full items-baseline gap-4 rounded-md py-4 text-left', FOCUS)}
        >
          <span className={cn('w-5 shrink-0 text-[13px] font-medium tabular-nums transition-colors', ouvert ? 'text-[#0167EA]' : 'text-[#9aa3b2]')}>{String(rang).padStart(2, '0')}</span>
          <span className={cn('text-[18px] font-medium leading-snug tracking-[-0.015em] transition-colors', ouvert ? 'text-[#0b1220]' : 'text-[#5b6577] group-hover:text-[#0b1220]')}>{typo(o.titre)}</span>
        </button>
      </h3>
      <div id={detail} inert={!ouvert} className={cn('grid transition-[grid-template-rows] duration-300 ease-out', ouvert ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <div className="overflow-hidden">
          <div className="pb-5 pl-9">
            <p className="max-w-[28rem] text-pretty text-[15.5px] leading-[1.6] text-[#5b6577]">{typo(o.texte)}</p>
            <ul className="mt-4 space-y-2">
              {o.points.map((pt) => (
                <li key={pt} className="flex gap-2.5 text-[15px] leading-snug text-[#1f2937]">
                  <Check className="mt-[3px] h-3.5 w-3.5 shrink-0 text-[#0167EA]" aria-hidden="true" />{typo(pt)}
                </li>
              ))}
            </ul>
            {o.sinon && (
              <p className="mt-4 max-w-[28rem] text-pretty text-[14.5px] leading-[1.6] text-[#5b6577]">
                <strong className="font-medium text-[#0b1220]">{typo(o.sinon.question)}</strong> {typo(o.sinon.texte)}
              </p>
            )}
            <LienFleche
              to={o.lien?.href ? undefined : o.lien?.to ?? cheminFonction(o.id)}
              href={o.lien?.href}
              className="mt-3"
            >
              {tr(o.lien?.libelle ?? 'En savoir plus')}
            </LienFleche>

            {/* Sur téléphone, le visuel de l'étape, sous son texte. */}
            <div className="-ml-9 mt-7 flex justify-center pb-2 lg:hidden">
              <div className={o.largeur}><o.Scene key={joue ? 'joue' : 'fixe'} joue={joue} /></div>
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}
