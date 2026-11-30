import { cn } from '@/lib/utils'
import { useAncre, useFinDuPrerendu } from './ancre'
import { TETE_A_PROPOS } from '../seo'
import { useTete } from '../tete'
import { Apparition, Conteneur, FOCUS } from './ui'
import { typo } from './typo'
import { APPELER, CONTACT, SUPPORT, TELEPHONE } from './contenu'
import { DATES, EQUIPE, PARTIS_PRIS } from './equipe'
import { Haut, Page } from './PageFonctionnalites'
import { tr } from '../i18n'

/**
 * La page À propos, /a-propos : d'où vient Diagly, qui l'a fait, comment il
 * est pensé, ses dates, et qui le publie. Le haut et la coquille sont ceux des
 * autres pages ; dessous, une colonne de lecture, sobre : une étiquette à
 * gauche, le contenu à droite, un filet entre deux parties.
 *
 * Rien n'est brodé : tout vient d'equipe.ts et de ce que le site dit déjà. Le
 * parcours de chacun tient en quelques phrases tant qu'ils n'en ont pas donné
 * davantage.
 */

export function PageAPropos() {
  useTete(TETE_A_PROPOS)
  useAncre()
  useFinDuPrerendu()
  return <CorpsAPropos />
}

/** Le contenu de la page, sans effets : c'est aussi lui que le build rend en HTML. */
export function CorpsAPropos() {
  return (
    <Page>
      <Haut
        titre="À propos de Diagly"
        texte="Un logiciel suisse de diagnostic de bâtiment, imaginé et créé en Suisse romande par deux personnes du métier."
      />

      <div className="bg-white pb-16 sm:pb-24">
        <Conteneur aligne>
          <Partie titre="D’où vient Diagly">
            <div className="max-w-[40rem] space-y-4 text-pretty text-[17px] leading-[1.65] text-[#414b5c]">
              <p className="text-[clamp(1.25rem,2vw,1.5rem)] font-medium leading-[1.35] tracking-[-0.02em] text-[#0b1220]">
                {typo('Un diagnostic de bâtiment, c’est une visite. Puis des heures au bureau : mesurer les plans, ressaisir ses notes, chiffrer, monter le rapport.')}
              </p>
              <p>{typo('Ce travail, nous le connaissons de l’intérieur. Diagly réunit deux métiers, le dessin du bâtiment et le chiffrage des travaux, pour que le diagnostic se termine avec la visite.')}</p>
            </div>
          </Partie>

          <Partie titre="Les cofondateurs">
            <ul className="grid gap-10 sm:grid-cols-2 sm:gap-12">
              {EQUIPE.map((p, i) => (
                <Apparition as="li" key={p.nom} delai={i * 90}>
                  {p.photo ? (
                    <img src={p.photo} alt="" width={288} height={288} loading="lazy" decoding="async" className="h-20 w-20 rounded-full object-cover" />
                  ) : (
                    <span aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-full bg-[#f1f3f6] text-[20px] font-semibold text-[#8a93a3]">{p.initiales}</span>
                  )}
                  <h3 className="mt-5 text-[19px] font-semibold tracking-[-0.015em] text-[#0b1220]">{p.nom}</h3>
                  <p className="mt-0.5 text-[14.5px] text-[#5b6577]">{typo(p.role)}</p>
                  <p className="mt-4 text-pretty text-[15.5px] leading-[1.65] text-[#414b5c]">{typo(p.texte)}</p>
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
                </Apparition>
              ))}
            </ul>
          </Partie>

          <Partie titre="Comment Diagly est pensé">
            <dl className="grid gap-x-12 gap-y-8 sm:grid-cols-2">
              {PARTIS_PRIS.map((p) => (
                <div key={p.titre}>
                  <dt className="text-[17px] font-semibold tracking-[-0.01em] text-[#0b1220]">{typo(p.titre)}</dt>
                  <dd className="mt-1.5 text-pretty text-[15.5px] leading-[1.6] text-[#5b6577]">{typo(p.texte)}</dd>
                </div>
              ))}
            </dl>
          </Partie>

          <Partie titre="En quelques dates">
            <ol className="max-w-[40rem]">
              {DATES.map((d) => (
                <li key={d.quand} className="grid gap-1 py-4 shadow-[inset_0_1px_0_rgba(11,31,68,0.09)] sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
                  <span className="text-[15px] font-medium tabular-nums text-[#0b1220]">{tr(d.quand)}</span>
                  <span className="text-pretty text-[15.5px] leading-[1.6] text-[#5b6577]">{typo(d.quoi)}</span>
                </li>
              ))}
            </ol>
          </Partie>

          <Partie titre="Qui publie Diagly">
            <div className="max-w-[40rem] space-y-3 text-pretty text-[16px] leading-[1.65] text-[#414b5c]">
              <p>{typo('Diagly est publié par Finalyn, un studio suisse qui conçoit des produits numériques et d’IA. Les dossiers sont hébergés en Suisse.')}</p>
              <p>{tr('Une question\u00a0? ')}<a href={CONTACT} className={cn('font-medium text-[#0167EA] underline-offset-4 hover:underline', FOCUS)}>{CONTACT.replace('mailto:', '')}</a>
              </p>
              <p>{tr('Support\u00a0: ')}<a href={SUPPORT} className={cn('font-medium text-[#0167EA] underline-offset-4 hover:underline', FOCUS)}>{SUPPORT.replace('mailto:', '')}</a>{tr(', téléphone')}{' '}
                <a href={APPELER} className={cn('whitespace-nowrap font-medium tabular-nums text-[#0167EA] underline-offset-4 hover:underline', FOCUS)}>{TELEPHONE}</a>
              </p>
            </div>
          </Partie>
        </Conteneur>
      </div>

    </Page>
  )
}

/** Une partie de la page : son titre à gauche, en petite étiquette, et son contenu à droite ; un filet au-dessus. */
function Partie({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-5 py-10 shadow-[inset_0_1px_0_rgba(11,31,68,0.09)] sm:py-14 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
      <Apparition>
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#8a93a3]">{typo(titre)}</h2>
      </Apparition>
      <div>{children}</div>
    </section>
  )
}
