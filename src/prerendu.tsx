/* eslint-disable react-refresh/only-export-components -- point d'entrée du rendu au build (scripts/prerendu.mjs), jamais rechargé à chaud */
import type { ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { Entete } from './pages/marketing/accueil/Entete'
import { Hero } from './pages/marketing/accueil/Hero'
import { PiedDePage, Sections } from './pages/marketing/accueil/Suite'
import { CorpsFonction, CorpsFonctionnalites } from './pages/marketing/accueil/PageFonctionnalites'
import { FONCTIONS } from './pages/marketing/accueil/fonctions'
import { CorpsOffres } from './pages/marketing/accueil/PageOffres'
import { CorpsAPropos } from './pages/marketing/accueil/PageAPropos'
import { CorpsSecurite } from './pages/marketing/accueil/PageSecurite'
import { CorpsLegal } from './pages/marketing/accueil/PageLegale'
import { DOCUMENTS_LEGAUX } from './pages/marketing/accueil/legal'
import { LANGUES_OUVERTES, chargerDictionnaire, imposerLangue, prefixe, tr, type Langue } from './pages/marketing/i18n'
import en from './pages/marketing/i18n/en.json'
import de from './pages/marketing/i18n/de.json'
import it from './pages/marketing/i18n/it.json'

// Au build, les trois dictionnaires sont là d'emblée.
chargerDictionnaire('en', en as Record<string, string>)
chargerDictionnaire('de', de as Record<string, string>)
chargerDictionnaire('it', it as Record<string, string>)
import { CorpsBlog } from './pages/marketing/blog/PageBlog'
import { CorpsArticle } from './pages/marketing/blog/PageArticle'
import { ARTICLES } from './pages/marketing/blog/articles'
import { TETE_ACCUEIL, TETE_A_PROPOS, TETE_BLOG, TETE_FONCTIONNALITES, SITE as SITE_PUBLIC, TETE_OFFRES, TETE_SECURITE, teteArticle, teteFonction, teteLegale, type Tete } from './pages/marketing/seo'

/**
 * Le point d'entrée du rendu au build (scripts/prerendu.mjs) : chaque page
 * publique, rendue en HTML hors navigateur, avec sa tête.
 *
 * Les pages sont celles de l'application, sans leurs effets : l'accueil y
 * est composé d'un bloc, sans le chargement différé de sa suite, pour que
 * tout le texte soit dans le HTML. Les blocs qui apparaissent au défilement y
 * sont visibles d'emblée (pas d'IntersectionObserver hors navigateur).
 */

export interface PageARendre {
  /** Le fichier écrit dans dist/prerendu/. */
  fichier: string
  tete: Tete
  element: ReactNode
}

function AccueilEntier() {
  return (
    <div className="min-h-screen overflow-x-clip bg-white text-[#1d1d1f] antialiased">
      <Entete />
      <main id="contenu">
        <Hero />
        <Sections />
      </main>
      <PiedDePage />
    </div>
  )
}

export const PAGES: PageARendre[] = [
  { fichier: 'index.html', tete: TETE_ACCUEIL, element: <AccueilEntier /> },
  { fichier: 'fonctionnalites.html', tete: TETE_FONCTIONNALITES, element: <CorpsFonctionnalites /> },
  ...FONCTIONS.map((f) => ({ fichier: `fonctionnalites/${f.slug}.html`, tete: teteFonction(f), element: <CorpsFonction fonction={f} /> })),
  { fichier: 'offres.html', tete: TETE_OFFRES, element: <CorpsOffres /> },
  { fichier: 'a-propos.html', tete: TETE_A_PROPOS, element: <CorpsAPropos /> },
  { fichier: 'securite.html', tete: TETE_SECURITE, element: <CorpsSecurite /> },
  ...DOCUMENTS_LEGAUX.map((d) => ({ fichier: `${d.slug}.html`, tete: teteLegale(d), element: <CorpsLegal document={d} /> })),
  { fichier: 'blog.html', tete: TETE_BLOG, element: <CorpsBlog /> },
  ...ARTICLES.map((a) => ({ fichier: `blog/${a.slug}.html`, tete: teteArticle(a), element: <CorpsArticle article={a} /> })),
]

/** Les pages qui existent dans toutes les langues : tout le site, sauf le blog, qui reste en français. */
export const PAGES_TRADUITES: PageARendre[] = PAGES.filter((p) => !p.fichier.startsWith('blog'))

/** Le HTML d'une page, dans une langue : le routeur prend le préfixe de la langue pour base, comme dans le navigateur. */
export function rendre(page: PageARendre, langue: Langue = 'fr', force = false): string {
  // Une langue pas encore ouverte ne se rend pas, sauf pour le contrôle du build (force).
  if (langue !== 'fr' && !LANGUES_OUVERTES && !force) throw new Error(`La langue « ${langue} » n'est pas ouverte (LANGUES_OUVERTES).`)
  imposerLangue(langue)
  try {
    const base = prefixe(langue)
    const chemin = page.tete.chemin === '/' ? base || '/' : base + page.tete.chemin
    return renderToString(<StaticRouter basename={base || undefined} location={chemin}>{page.element}</StaticRouter>)
  } finally {
    imposerLangue(null)
  }
}

/**
 * La tête d'une page dans une langue : le titre et la description traduits,
 * l'adresse avec le préfixe de la langue, et les données structurées dont les
 * textes sont traduits et les adresses du site préfixées.
 */
export function teteDansLangue(tete: Tete, langue: Langue): Tete {
  imposerLangue(langue)
  try {
    const base = prefixe(langue)
    const adresse = (url: string) => (langue === 'fr' || !url.startsWith(SITE_PUBLIC) || /\.(png|svg|webp|jpg)$/.test(url) || url.includes('/#') || url.includes('/blog') ? url : SITE_PUBLIC + base + url.slice(SITE_PUBLIC.length).replace(/\/$/, ''))
    const profond = (v: unknown): unknown => typeof v === 'string' ? (v.startsWith('http') ? adresse(v) : tr(v))
      : Array.isArray(v) ? v.map(profond)
      : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k.startsWith('@') ? x : profond(x)]))
      : v
    return {
      ...tete,
      chemin: tete.chemin === '/' ? base || '/' : base + tete.chemin,
      titre: tr(tete.titre),
      description: tr(tete.description),
      jsonld: langue === 'fr' ? tete.jsonld : (profond(tete.jsonld) as Tete['jsonld']),
    }
  } finally {
    imposerLangue(null)
  }
}

export { LANGUES, LANGUES_OUVERTES, ouvrirReleve, fermerReleve, poserReperes } from './pages/marketing/i18n'

export { ARTICLES } from './pages/marketing/blog/articles'
export { FONCTIONS } from './pages/marketing/accueil/fonctions'
export { QUESTIONS, PLUS, PRO, ENGAGEMENT_MOIS, CONTACT, OFFRE_PRO_AFFICHEE, SEUIL_DEVIS } from './pages/marketing/accueil/contenu'
export { SITE, FONCTIONNALITES_CLES } from './pages/marketing/seo'
