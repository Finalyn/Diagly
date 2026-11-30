import { cn } from '@/lib/utils'
import { APPELER, CONTACT, DEVENIR_PARTENAIRE, SUPPORT, TELEPHONE } from '../contenu'
import { Apparition, Conteneur, FOCUS, LienSite } from '../ui'
import { cheminFonction } from '../fonctions'
import { ChoixLangue } from '../ChoixLangue'
import { tr } from '../../i18n'

/**
 * Le bas de chaque page du site : l'appel final, puis le pied de page. Deux
 * blocs de la largeur de la barre du haut, comme ceux des fonctionnalités et
 * de la démo sur l'accueil : aucune bande de couleur d'un bord à l'autre.
 */

/**
 * L'appel final : un bloc bleu nuit aux coins arrondis ; à gauche une phrase et
 * deux portes, réserver une démo ou nous écrire ; à droite, une photo du relevé
 * sur le terrain (fournie par Jack le 30 novembre 2026). Sans quadrillage,
 * sans dégradé, sans pictogramme. `demoIci` : la page porte elle-même la
 * section de réservation (#demo) ; sinon le bouton mène à celle de l'accueil.
 */
export function AppelFinal({ demoIci = false }: { demoIci?: boolean }) {
  return (
    <section aria-labelledby="titre-fin" className="bg-white pb-6 pt-8 sm:pb-8 sm:pt-10">
      <Conteneur aligne>
        <Apparition className="grid overflow-hidden rounded-[28px] bg-[#0b1f44] text-white sm:rounded-[32px] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.62fr)]">
          <div className="px-6 py-10 sm:px-10 sm:py-14">
            <h2 id="titre-fin" className="text-balance text-[clamp(1.625rem,3vw,2.25rem)] font-medium leading-[1.15] tracking-[-0.035em]">{tr('Prenez un immeuble que vous connaissez.')}
            </h2>
            <p className="mt-4 max-w-[34rem] text-pretty text-[16.5px] leading-[1.6] text-white/75">{tr('Réservez une démo : nous vous montrons ce que Diagly en ferait. La démo est offerte.')}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <LienSite to={demoIci ? '#demo' : '/#demo'} className={cn(BOUTON, 'bg-[#0167EA] text-white hover:bg-[#1a78f2]')}>{tr('Réserver une démo')}</LienSite>
              <a href={CONTACT} className={cn(BOUTON, 'text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.28)] hover:bg-white/10')}>{tr('Nous écrire')}</a>
            </div>
          </div>
          {/* La photo, à droite, sur toute la hauteur du bloc ; sous le texte sur téléphone. Cadrée sur la main, le téléphone et la tête, l'immeuble derrière. */}
          <div className="relative min-h-[220px] sm:min-h-[280px] lg:min-h-0">
            <img
              src="/accueil/releve-terrain-1300.webp"
              srcSet="/accueil/releve-terrain-720.webp 720w, /accueil/releve-terrain-1300.webp 1300w"
              sizes="(min-width: 1024px) 420px, 100vw"
              alt={tr('Devant un immeuble, une personne tient son téléphone : l’app Diagly y affiche la photo de la façade qu’elle vient de prendre.')}
              width={1300}
              height={867}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-[78%_50%]"
            />
          </div>
        </Apparition>
      </Conteneur>
    </section>
  )
}

/** Un bouton de l'appel final, sur le bleu nuit. */
const BOUTON = cn('inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-xl px-6 text-[15.5px] font-medium transition-colors', 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-white')

/**
 * Les liens du pied de page, en quatre colonnes courtes. Les liens légaux sont
 * sur la dernière ligne, avec la mention d'édition.
 */
const COLONNES: { titre: string; liens: [string, string][] }[] = [
  { titre: 'Diagly', liens: [['Fonctionnalités', '/fonctionnalites'], ['Offres', '/offres'], ['À propos', '/a-propos'], ['Sécurité', '/securite'], ['Blog', '/blog']] },
  { titre: 'Fonctionnalités', liens: [['Métrés par l’IA', cheminFonction('metres')], ['Relevé guidé', cheminFonction('releve')], ['Chiffrage CFC', cheminFonction('chiffrage')], ['Rapports', cheminFonction('rapports')]] },
  { titre: 'Aide', liens: [['Questions', '/#faq'], ['Aide et support', '/app/support'], ['Devenir partenaire', DEVENIR_PARTENAIRE], ['Nous écrire', CONTACT]] },
  { titre: 'Compte', liens: [['Se connecter', '/login'], ['Créer un compte', '/register']] },
]
const LEGAL: [string, string][] = [['Mentions légales', '/mentions-legales'], ['Confidentialité', '/confidentialite'], ['Conditions d’utilisation', '/cgu'], ['Conditions de vente', '/cgv']]

/**
 * Le pied de page : le logo et une phrase, quatre colonnes de liens, puis la
 * mention sur les estimations et la ligne légale. Deux formes :
 *
 * - sur l'accueil et les pages sur blanc, un bloc gris aux coins arrondis en
 *   haut, de la largeur de la barre du haut, qui descend jusqu'au bas de la
 *   page ;
 * - `plein`, sur les pages dont le contenu est déjà sur gris (Fonctionnalités,
 *   Offres) : le gris continue d'un bord à l'autre jusqu'en bas, un simple
 *   filet sépare le pied de page du contenu.
 */
export function PiedDePage({ plein = false }: { plein?: boolean }) {
  const lien = cn('inline-flex min-h-11 items-center text-[14.5px] text-[#48484a] transition-colors hover:text-[#0167EA] lg:min-h-9', FOCUS)
  return (
    <footer className={plein ? 'bg-[#f3f4f6]' : 'bg-white pt-6 sm:pt-8'}>
      <Conteneur aligne>
        <div className={plein ? 'pb-8 pt-10 shadow-[inset_0_1px_0_rgba(11,31,68,0.1)] sm:pt-12' : 'rounded-t-[28px] bg-[#f3f4f6] px-6 pb-8 pt-10 sm:rounded-t-[32px] sm:px-10 sm:pt-12'}>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)] lg:gap-14">
            <div>
              <img src="/diagly-logo.svg" alt="Diagly" width={101} height={32} className="h-8 w-auto" />
              <p className="mt-4 max-w-[17rem] text-[14.5px] leading-relaxed text-[#545458]">{tr('Le logiciel suisse de diagnostic de bâtiment. Conçu et hébergé en Suisse.')}
              </p>
              {/* Nous joindre : l'adresse générale, puis le support, son adresse et son téléphone. */}
              <address className="mt-4 space-y-1 text-[14.5px] not-italic leading-relaxed text-[#545458]">
                <p><a href={CONTACT} className={cn('rounded-sm hover:text-[#0167EA]', FOCUS)}>{CONTACT.replace('mailto:', '')}</a></p>
                <p>{tr('Support\u00a0: ')}<a href={SUPPORT} className={cn('rounded-sm hover:text-[#0167EA]', FOCUS)}>{SUPPORT.replace('mailto:', '')}</a></p>
                <p>{tr('Téléphone\u00a0: ')}<a href={APPELER} className={cn('whitespace-nowrap rounded-sm tabular-nums hover:text-[#0167EA]', FOCUS)}>{TELEPHONE}</a></p>
              </address>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4">
              {COLONNES.map((c) => (
                <nav key={c.titre} aria-label={tr(c.titre)}>
                  <p className="text-[13px] font-semibold text-[#0b1220]">{tr(c.titre)}</p>
                  <ul className="mt-2">
                    {c.liens.map(([libelle, href]) => (
                      <li key={libelle}>
                        <LienSite to={href} className={lien}>{tr(libelle)}</LienSite>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>

          <div className="mt-10 pt-6 text-[12.5px] leading-relaxed text-[#6e6e73] shadow-[inset_0_1px_0_rgba(11,31,68,0.1)]">
            <ChoixLangue enLigne className="mb-4 text-[13px]" />
            <p className="max-w-[46rem]">{tr('Les estimations produites par Diagly sont indicatives et ne remplacent ni un devis d’entreprise ni une expertise. Les prix proviennent de la base de votre bureau.')}
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2 sm:items-center">
                <img src="/diagly-mark.svg" alt="" aria-hidden="true" className="h-4 w-4" />
                <span>
                  © {new Date().getFullYear()} Diagly. {tr('Fait avec')} <span role="img" aria-label={tr('amour')}>❤️</span> {tr('en Suisse. Réalisé par')}{' '}
                  <a href="https://finalyn.ch" target="_blank" rel="noopener" className={cn('rounded-sm font-medium text-[#48484a] underline-offset-4 hover:text-[#0167EA] hover:underline', FOCUS)}>Finalyn</a>.
                </span>
              </p>
              <nav aria-label={tr('Légal')}>
                <ul className="flex flex-wrap gap-x-5 gap-y-1">
                  {LEGAL.map(([libelle, href]) => (
                    <li key={libelle}>
                      <LienSite to={href} className={cn('inline-flex min-h-9 items-center text-[12.5px] text-[#6e6e73] hover:text-[#0167EA]', FOCUS)}>{tr(libelle)}</LienSite>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </div>
        </div>
      </Conteneur>
    </footer>
  )
}
