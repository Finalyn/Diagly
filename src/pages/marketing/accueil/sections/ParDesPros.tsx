import { cn } from '@/lib/utils'
import { Apparition, Conteneur, FOCUS } from '../ui'
import { typo } from '../typo'
import { EQUIPE, PARTIS_PRIS } from '../equipe'
import { APPELER, SUPPORT, TELEPHONE } from '../contenu'
import { BadgeAppStore } from '../BadgeAppStore'
import { tr } from '../../i18n'

/**
 * Qui a fait Diagly, et comment il est pensé. En haut, à gauche, ce qu'on
 * affirme et les quatre partis pris du produit, deux par deux ; à droite,
 * l'app sur iPhone (la maquette inclinée : une vraie capture, dans le cadre
 * fourni), centrée en hauteur sur le bloc de gauche, du titre au badge ; le
 * badge de l'App Store est à gauche, sous les partis pris (demandes de Jack
 * du 1er décembre 2026 ; la maquette remplace l'image d'immeuble). Dessous, les deux
 * personnes derrière Diagly, l'une sous l'autre, sans cadre : une petite photo
 * ronde, le nom et le rôle, son parcours en quelques phrases et le profil
 * LinkedIn.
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

        {/* Le badge de l'App Store, à gauche, sous les partis pris. */}
        <Apparition className="mt-10 lg:mt-12">
          <BadgeAppStore />
        </Apparition>
        </div>

        {/* À droite : l'app sur iPhone, centrée en hauteur sur le bloc de gauche ; sous le texte sur téléphone. */}
        <Apparition className="mx-auto w-full max-w-[19rem] lg:max-w-[20rem]">
          <img
            src="/accueil/iphone/iphone-liste-incline-1300.webp"
            srcSet="/accueil/iphone/iphone-liste-incline-700.webp 700w, /accueil/iphone/iphone-liste-incline-1300.webp 1300w"
            sizes="(min-width: 1024px) 320px, 304px"
            alt={tr('Diagly sur iPhone : la liste des diagnostics avec leur statut, leur adresse et la barre du bas d’iOS.')}
            width={1379}
            height={1990}
            loading="lazy"
            decoding="async"
            className="block h-auto w-full [filter:drop-shadow(0_30px_40px_rgba(11,31,68,0.22))]"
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
