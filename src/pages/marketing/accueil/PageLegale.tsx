import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { useAncre, useFinDuPrerendu } from './ancre'
import { teteLegale } from '../seo'
import { useTete } from '../tete'
import { Conteneur, FOCUS } from './ui'
import { typo } from './typo'
import { CGU, CGV, CONFIDENTIALITE, DOCUMENTS_LEGAUX, MENTIONS, MISE_A_JOUR, type DocumentLegal } from './legal'
import { Haut, Page } from './PageFonctionnalites'
import { tr } from '../i18n'

/**
 * Les pages légales : /mentions-legales, /confidentialite, /cgu et /cgv. Les textes
 * viennent de legal.ts ; ici, une seule mise en page pour les trois : le haut
 * des autres pages, puis une colonne de lecture, ses parties numérotées, et à
 * gauche le sommaire des pages légales (avec la page Sécurité), où celle qu'on
 * lit est en bleu.
 */

export function PageMentions() { return <Legale document={MENTIONS} /> }
export function PageConfidentialite() { return <Legale document={CONFIDENTIALITE} /> }
export function PageCGU() { return <Legale document={CGU} /> }
export function PageCGV() { return <Legale document={CGV} /> }

function Legale({ document }: { document: DocumentLegal }) {
  useTete(teteLegale(document))
  useAncre()
  useFinDuPrerendu()
  return <CorpsLegal document={document} />
}

/** Le contenu d'une page légale, sans effets : c'est aussi lui que le build rend en HTML. */
export function CorpsLegal({ document: d }: { document: DocumentLegal }) {
  return (
    <Page>
      <Haut titre={d.titre} texte={d.texte} />

      <div className="bg-white pb-16 sm:pb-24">
        <Conteneur aligne>
          <div className="grid gap-10 pt-2 shadow-[inset_0_1px_0_rgba(11,31,68,0.09)] lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
            <nav aria-label={tr('Pages légales')} className="pt-8 lg:sticky lg:top-[108px] lg:self-start lg:pt-12">
              <ul className="flex flex-wrap gap-x-5 gap-y-1 lg:block lg:shadow-[inset_1px_0_0_rgba(11,31,68,0.1)]">
                {[...DOCUMENTS_LEGAUX.map((x) => [x.nom, `/${x.slug}`, x === d] as const), ['Sécurité', '/securite', false] as const].map(([nom, to, ici]) => (
                  <li key={to}>
                    <Link
                      to={to}
                      aria-current={ici ? 'page' : undefined}
                      className={cn('block py-1.5 text-[14px] leading-snug transition-colors lg:pl-4', ici ? 'font-medium text-[#0167EA] lg:shadow-[inset_2px_0_0_#0167EA]' : 'text-[#5b6577] hover:text-[#0b1220]', FOCUS)}
                    >
                      {typo(nom)}
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-[13px] leading-relaxed text-[#8a93a3]">{tr('Mise à jour : ')}{tr(MISE_A_JOUR)}</p>
            </nav>

            <div className="max-w-[44rem] lg:pt-4">
              {d.sections.map((s, i) => (
                <section key={s.titre} className={cn('py-8', i > 0 && 'shadow-[inset_0_1px_0_rgba(11,31,68,0.09)]')}>
                  <h2 className="flex gap-3 text-[19px] font-semibold tracking-[-0.015em] text-[#0b1220]">
                    <span className="tabular-nums text-[#0167EA]">{i + 1}.</span>
                    {typo(s.titre)}
                  </h2>
                  <div className="mt-3 space-y-3 text-pretty text-[16px] leading-[1.65] text-[#414b5c]">
                    {s.blocs.map((b, j) => typeof b === 'string' ? (
                      <p key={j}>{typo(b)}</p>
                    ) : (
                      <ul key={j} className="space-y-2">
                        {b.map((ligne) => (
                          <li key={ligne} className="flex gap-3">
                            <span aria-hidden="true" className="mt-[0.7em] h-1 w-1 shrink-0 rounded-full bg-[#8a93a3]" />
                            <span>{typo(ligne)}</span>
                          </li>
                        ))}
                      </ul>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </Conteneur>
      </div>
    </Page>
  )
}
