import type { ReactNode } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { FOCUS } from './ui'
import { cn } from '@/lib/utils'
import { useAncre, useFinDuPrerendu } from './ancre'
import { TETE_FONCTIONNALITES, teteFonction } from '../seo'
import { useTete } from '../tete'
import { Entete } from './Entete'
import { Quadrillage } from './Hero'
import { typo } from './typo'
import { FONCTIONS, PAGE_FONCTIONS, cheminFonction, fonctionParSlug, type Fonction } from './fonctions'
import { FicheFonction, Fonctionnalites } from './sections/Fonctionnalites'
import { PiedDePage } from './sections/Fin'
import { tr } from '../i18n'

/**
 * Les pages des fonctionnalités : la page principale, /fonctionnalites, et une
 * page par fonctionnalité, /fonctionnalites/<slug> (fonctions.ts).
 *
 * Toutes ont la même forme : le titre sur le fond quadrillé du héros, puis une
 * grande section sur fond gris, que le pied de page prolonge. La
 * page principale y pose une grille de cartes, une par fonctionnalité, qui
 * mène à sa page ; la page d'une fonctionnalité, le sommaire à gauche et ses
 * blocs à droite.
 * Le menu du haut et le pied de page sont ceux de l'accueil.
 *
 * Le titre de l'onglet, la description et l'adresse canonique viennent de
 * seo.ts ; au build, chaque page est aussi rendue en HTML (scripts/prerendu.mjs).
 */

export function PageFonctionnalites() {
  // L'ancienne page unique avait une ancre par outil (/fonctionnalites#metres) :
  // ces adresses mènent maintenant à la page de l'outil.
  const { hash } = useLocation()
  const ancienne = FONCTIONS.find((f) => f.id === decodeURIComponent(hash.slice(1)))
  if (ancienne) return <Navigate to={cheminFonction(ancienne.id)} replace />
  return <Principale />
}

function Principale() {
  useTete(TETE_FONCTIONNALITES)
  useAncre()
  useFinDuPrerendu()
  return <CorpsFonctionnalites />
}

/** La page d'une fonctionnalité ; une adresse inconnue mène à la page principale. */
export function PageFonction() {
  const { slug } = useParams()
  const fonction = fonctionParSlug(slug)
  if (!fonction) return <Navigate to={PAGE_FONCTIONS} replace />
  // La clé : d'une fonctionnalité à l'autre, la page repart de zéro (tête, défilement, apparitions).
  return <Detail key={fonction.slug} fonction={fonction} />
}

function Detail({ fonction }: { fonction: Fonction }) {
  useTete(teteFonction(fonction))
  useAncre()
  useFinDuPrerendu()
  return <CorpsFonction fonction={fonction} />
}

/** Le contenu de la page principale, sans effets : c'est aussi lui que le build rend en HTML. */
export function CorpsFonctionnalites() {
  return (
    <Page gris>
      <Haut
        titre="Toutes les fonctionnalités de Diagly"
        texte="Chaque fonctionnalité a sa page. L’IA propose, vous décidez."
      />
      <Fonctionnalites />
    </Page>
  )
}

/** Le contenu de la page d'une fonctionnalité, sans effets. */
export function CorpsFonction({ fonction }: { fonction: Fonction }) {
  return (
    <Page gris>
      <Haut
        ariane={fonction.nom}
        titre={fonction.titre}
        texte={fonction.texte}
      />
      <FicheFonction fonction={fonction} />
    </Page>
  )
}

/**
 * La coquille d'une page du site : la barre du haut, le contenu et le pied de
 * page. Pas d'appel à réserver une démo : il est sur l'accueil et dans la
 * barre du haut. `gris` : la page finit sur du gris, le pied de page le
 * prolonge d'un bord à l'autre au lieu de former un bloc.
 */
export function Page({ children, gris = false }: { children: ReactNode; gris?: boolean }) {
  return (
    <div className="min-h-screen overflow-x-clip bg-white text-[#1d1d1f] antialiased">
      <Entete />
      <main id="contenu">
        {children}
      </main>
      <PiedDePage plein={gris} />
    </div>
  )
}

/**
 * Le haut d'une page : le titre et la phrase, sur le fond quadrillé ; à gauche
 * sur téléphone, centrés au-delà. Pas de bouton : la réservation d'une démo est
 * dans la barre du haut et sur l'accueil. Sur la page d'une fonctionnalité, `ariane` (son nom) ajoute le
 * chemin de retour vers la page principale.
 */
export function Haut({ titre, texte, ariane }: { titre: string; texte: string; ariane?: string }) {
  return (
    <section id="haut" aria-labelledby="titre-page" className="relative -mt-[92px] overflow-hidden bg-white pt-[92px]">
      <Quadrillage />
      <div className="relative mx-auto w-full max-w-[1200px] px-4 pb-10 pt-12 text-left sm:px-6 sm:pb-12 sm:pt-16 sm:text-center lg:px-8 lg:pt-20">
        {ariane && (
          <nav aria-label={tr('Fil d’Ariane')} className="mb-5 flex items-center gap-2 text-[14px] text-[#5b6577] sm:justify-center">
            <Link to={PAGE_FONCTIONS} className={cn('rounded-sm font-medium text-[#0167EA] hover:text-[#0154c4]', FOCUS)}>{tr('Fonctionnalités')}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{typo(ariane)}</span>
          </nav>
        )}
        <h1 id="titre-page" className={cn('text-balance font-semibold leading-[1.08] tracking-[-0.035em] text-[#0b1f44] sm:mx-auto', ariane ? 'max-w-[22ch] text-[clamp(2rem,4.4vw,3.25rem)]' : 'max-w-[20ch] text-[clamp(2.25rem,5vw,3.75rem)]')}>
          {typo(titre)}
        </h1>
        <p className="mt-5 max-w-[40rem] text-pretty text-[16px] leading-[1.6] text-[#4b5563] sm:mx-auto sm:text-[17px]">{typo(texte)}</p>
      </div>
    </section>
  )
}
