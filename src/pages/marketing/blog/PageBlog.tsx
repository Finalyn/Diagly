import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Apparition, Conteneur, FOCUS } from '../accueil/ui'
import { typo } from '../accueil/typo'
import { useAncre, useFinDuPrerendu } from '../accueil/ancre'
import { Entete } from '../accueil/Entete'
import { Quadrillage } from '../accueil/Hero'
import { AppelFinal, PiedDePage } from '../accueil/sections/Fin'
import { TETE_BLOG } from '../seo'
import { useTete } from '../tete'
import { ARTICLES, THEMES, dateLongue, type Theme } from './articles'
import { ImageArticle } from './ImageArticle'

/**
 * Le blog, /blog : les guides pratiques du diagnostic de bâtiment en Suisse
 * romande. Sous le titre, sur fond gris et à la largeur de la barre du haut :
 * le premier article « à la une », en grand (la photo à gauche, le texte à
 * droite), puis les autres en cartes blanches, chacune avec sa photo, sur trois
 * colonnes. Toute la carte mène à l'article. Une rangée de boutons trie par
 * thème ; un thème choisi, l'article à la une laisse la place aux cartes du
 * thème. Le HTML rendu au build montre tout (« Tous »).
 */
export function PageBlog() {
  useTete(TETE_BLOG)
  useAncre()
  useFinDuPrerendu()
  return <CorpsBlog />
}

/** Le contenu de la page, sans effets : c'est aussi lui que le build rend en HTML. */
export function CorpsBlog() {
  const [theme, setTheme] = useState<Theme | null>(null)
  const [une, ...suite] = ARTICLES
  const cartes = theme ? ARTICLES.filter((a) => a.theme === theme) : suite
  return (
    <div className="min-h-screen overflow-x-clip bg-white text-[#1d1d1f] antialiased">
      <Entete />
      <main id="contenu">
        <section id="haut" aria-labelledby="titre-blog" className="relative -mt-[92px] overflow-hidden bg-white pt-[92px]">
          <Quadrillage />
          <div className="relative mx-auto w-full max-w-[1200px] px-4 pb-10 pt-12 text-center sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
            <h1 id="titre-blog" className="mx-auto max-w-[18ch] text-balance text-[clamp(2.25rem,5vw,3.75rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-[#0b1f44]">
              Le blog du diagnostic de bâtiment
            </h1>
            <p className="mx-auto mt-5 max-w-[40rem] text-pretty text-[16px] leading-[1.6] text-[#4b5563] sm:text-[17px]">
              {typo('Des guides pratiques pour les diagnostiqueurs, les architectes et les régies de Suisse romande : les lois récentes sur l’énergie et la rénovation, le déroulement d’un diagnostic, les codes CFC, les surfaces SIA 416.')}
            </p>
          </div>
        </section>

        <section aria-label="Les articles" className="bg-[#f3f4f6] py-10 sm:py-14 lg:py-16">
          <Conteneur aligne>
            {/* Le tri par thème. */}
            <div role="group" aria-label="Trier par thème" className="mb-6 flex flex-wrap gap-2 sm:mb-8">
              {([null, ...THEMES] as (Theme | null)[]).map((t) => {
                const choisi = t === theme
                return (
                  <button
                    key={t ?? 'tous'}
                    type="button"
                    aria-pressed={choisi}
                    onClick={() => setTheme(t)}
                    className={cn(
                      'min-h-10 rounded-full px-4 text-[14px] font-medium transition-colors',
                      choisi ? 'bg-[#0b1f44] text-white' : 'bg-white text-[#414b5c] shadow-[inset_0_0_0_1px_rgba(11,31,68,0.1)] hover:text-[#0b1220] hover:shadow-[inset_0_0_0_1px_rgba(11,31,68,0.22)]',
                      FOCUS,
                    )}
                  >
                    {t ?? 'Tous'}
                  </button>
                )
              })}
            </div>

            {/* À la une : le premier article, en grand. */}
            {!theme && (
            <Apparition>
              <Link
                to={`/blog/${une.slug}`}
                className={cn('group grid overflow-hidden rounded-[24px] bg-white shadow-[0_0_0_1px_rgba(11,31,68,0.06)] transition-shadow hover:shadow-[0_0_0_1px_rgba(11,31,68,0.12),0_24px_50px_-30px_rgba(11,31,68,0.35)] sm:rounded-[28px] lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]', FOCUS)}
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#eef0f3] lg:aspect-auto lg:min-h-[400px]">
                  <ImageArticle article={une} priorite sizes="(min-width: 1024px) 540px, 92vw" className="transition-transform duration-500 group-hover:scale-[1.03]" />
                </div>
                <div className="flex flex-col justify-center p-6 sm:p-9 lg:p-11">
                  <p className="text-[13px] font-semibold text-[#0167EA]">À la une · {une.sujet}</p>
                  <h2 className="mt-3 text-balance text-[clamp(1.6rem,2.8vw,2.1rem)] font-medium leading-[1.15] tracking-[-0.03em] text-[#0b1220]">{typo(une.titre)}</h2>
                  <p className="mt-4 text-pretty text-[15.5px] leading-[1.6] text-[#5b6577]">{typo(une.description)}</p>
                  <p className="mt-7 flex flex-wrap items-center justify-between gap-3 text-[13.5px] text-[#8a93a3]">
                    <span>{dateLongue(une.date)} · {une.lecture} min de lecture</span>
                    <span className="inline-flex items-center gap-1.5 text-[15px] font-medium text-[#0167EA]">
                      Lire l’article<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </p>
                </div>
              </Link>
            </Apparition>
            )}

            {/* Les autres : la photo en haut, le texte dessous. */}
            <ul className={cn('grid gap-5 sm:grid-cols-2 lg:grid-cols-3', !theme && 'mt-5')}>
              {cartes.map((a, i) => (
                <Apparition as="li" key={a.slug} delai={(i % 3) * 70}>
                  <Link
                    to={`/blog/${a.slug}`}
                    className={cn('group flex h-full flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_0_0_1px_rgba(11,31,68,0.06)] transition-shadow hover:shadow-[0_0_0_1px_rgba(11,31,68,0.12),0_24px_50px_-30px_rgba(11,31,68,0.35)]', FOCUS)}
                  >
                    <div className="aspect-[16/9] overflow-hidden bg-[#eef0f3]">
                      <ImageArticle article={a} sizes="(min-width: 1024px) 340px, (min-width: 640px) 46vw, 92vw" className="transition-transform duration-500 group-hover:scale-[1.03]" />
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <p className="text-[13px] font-semibold text-[#0167EA]">{a.sujet}</p>
                      <h2 className="mt-2 text-balance text-[19px] font-medium leading-[1.25] tracking-[-0.02em] text-[#0b1220]">{typo(a.titre)}</h2>
                      <p className="mt-2.5 line-clamp-3 flex-1 text-pretty text-[14.5px] leading-[1.6] text-[#5b6577]">{typo(a.description)}</p>
                      <p className="mt-6 flex items-center justify-between gap-3 text-[13.5px] text-[#8a93a3]">
                        <span>{a.lecture} min de lecture</span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#0167EA]">
                          Lire<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                        </span>
                      </p>
                    </div>
                  </Link>
                </Apparition>
              ))}
            </ul>
          </Conteneur>
        </section>
        <AppelFinal />
      </main>
      <PiedDePage />
    </div>
  )
}
