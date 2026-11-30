import { cn } from '@/lib/utils'
import { Apparition, Conteneur, FOCUS } from '../ui'
import { typo } from '../typo'
import { EQUIPE, PARTIS_PRIS } from '../equipe'
import { APPELER, SUPPORT, TELEPHONE } from '../contenu'
import { tr } from '../../i18n'

/**
 * Qui a fait Diagly, et comment il est pensé. En haut, à gauche, ce qu'on
 * affirme et les quatre partis pris du produit, deux par deux ; à droite, une
 * photo de rénovation, sur toute la hauteur (demandée par Jack le 30 novembre
 * 2026). Dessous, les deux personnes derrière Diagly, l'une sous l'autre, sans
 * cadre : une petite photo ronde, le nom et le rôle, son parcours en quelques
 * phrases et le profil LinkedIn.
 *
 * L'image, carrée à la demande de Jack, est une photo qu'il a fournie le 30
 * novembre 2026 (un relevé devant un immeuble). Les images de rénovation
 * générées avec Magnific ont été retirées avant la mise en ligne : son compte
 * gratuit n'en autorise pas l'usage commercial.
 *
 * Les textes et les portraits viennent d'equipe.ts, que la page À propos lit aussi.
 */

export function ParDesPros() {
  return (
    <section id="pros" aria-labelledby="titre-pros" className="scroll-mt-24 bg-white pb-4 pt-16 sm:pb-6 sm:pt-24">
      <Conteneur aligne>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.62fr)] lg:items-center lg:gap-14">
        <div>
        {/* 1. Ce qu'on affirme. */}
        <Apparition className="max-w-[40rem]">
          <h2 id="titre-pros" className="text-balance text-[clamp(1.625rem,3vw,2.25rem)] font-medium leading-[1.15] tracking-[-0.035em] text-[#0b1220]">
            {typo('Imaginé et créé par des pros du bâtiment')}
          </h2>
          <p className="mt-4 text-pretty text-[16.5px] leading-[1.6] text-[#5b6577]">
            {typo('Le diagnostic, nous le connaissons de l’intérieur. Diagly réunit deux métiers : le dessin du bâtiment et le chiffrage des travaux.')}
          </p>
        </Apparition>

        {/* 2. Les quatre partis pris, deux par deux, chacun sous un filet. */}
        <dl className="mt-10 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:mt-12">
          {PARTIS_PRIS.map((p, i) => (
            <Apparition key={p.titre} delai={(i % 2) * 60} className="pt-5 shadow-[inset_0_1px_0_rgba(11,31,68,0.1)]">
              <dt className="text-[16px] font-semibold tracking-[-0.01em] text-[#0b1220]">{typo(p.titre)}</dt>
              <dd className="mt-2 text-pretty text-[15px] leading-[1.55] text-[#5b6577]">{typo(p.texte)}</dd>
            </Apparition>
          ))}
        </dl>
        </div>

        {/* À droite : une photo du relevé sur le terrain, carrée ; sous le texte sur téléphone. */}
        <Apparition className="mx-auto aspect-square w-full max-w-[26rem] overflow-hidden rounded-[24px] bg-[#eef0f3] lg:max-w-none">
          <img
            src="/accueil/terrain-carre-960.webp"
            srcSet="/accueil/terrain-carre-560.webp 560w, /accueil/terrain-carre-960.webp 960w"
            sizes="(min-width: 1024px) 380px, 92vw"
            alt={tr('Devant un immeuble d’habitation, une personne le photographie avec son téléphone pour le relevé.')}
            width={960}
            height={960}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </Apparition>
        </div>

        {/* 3. Les deux personnes derrière Diagly, l'une sous l'autre : à gauche la photo, le nom et le rôle, à droite son parcours. */}
        <div className="mt-14 lg:mt-20">
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#8a93a3]">{tr('Les cofondateurs')}</h3>
          <ul className="mt-4">
            {EQUIPE.map((p, i) => (
              <Apparition as="li" key={p.nom} delai={i * 90} className="grid gap-4 py-7 shadow-[inset_0_1px_0_rgba(11,31,68,0.09)] lg:grid-cols-[minmax(0,0.42fr)_minmax(0,1fr)] lg:gap-16 lg:py-8">
                <div className="flex items-center gap-3.5 lg:items-start">
                  {p.photo ? (
                    <img src={p.photo} alt="" width={288} height={288} loading="lazy" decoding="async" className="h-12 w-12 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#f1f3f6] text-[15px] font-semibold text-[#8a93a3]">{p.initiales}</span>
                  )}
                  <div className="min-w-0 lg:pt-1">
                    <h4 className="text-[17px] font-semibold leading-tight tracking-[-0.01em] text-[#0b1220]">{p.nom}</h4>
                    <p className="mt-0.5 text-[14px] leading-snug text-[#5b6577]">{typo(p.role)}</p>
                  </div>
                </div>
                <div>
                  <p className="max-w-[40rem] text-pretty text-[15.5px] leading-[1.6] text-[#414b5c]">{typo(p.texte)}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-5">
                    <a href={`mailto:${p.email}`} className={cn('inline-flex min-h-9 items-center rounded-md text-[14px] font-medium text-[#0167EA] hover:text-[#0154c4]', FOCUS)}>{p.email}</a>
                    <a
                      href={p.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={tr('Profil LinkedIn de {nom}', { nom: p.nom })}
                      className={cn('inline-flex min-h-9 items-center rounded-md text-[14px] font-medium text-[#0167EA] hover:text-[#0154c4]', FOCUS)}
                    >
                      LinkedIn
                    </a>
                  </p>
                </div>
              </Apparition>
            ))}
          </ul>
          {/* Le support : son adresse et son téléphone. */}
          <p className="pt-6 text-[15px] leading-[1.6] text-[#5b6577] shadow-[inset_0_1px_0_rgba(11,31,68,0.09)]">{tr('Support\u00a0: ')}<a href={SUPPORT} className={cn('rounded-sm text-[#0167EA] underline-offset-4 hover:underline', FOCUS)}>{SUPPORT.replace('mailto:', '')}</a>{tr(', téléphone ')}<a href={APPELER} className={cn('whitespace-nowrap tabular-nums', 'rounded-sm text-[#0167EA] underline-offset-4 hover:underline', FOCUS)}>{TELEPHONE}</a>
          </p>
        </div>
      </Conteneur>
    </section>
  )
}
