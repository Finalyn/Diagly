import { useId } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Download, EyeOff, KeyRound, Link2, MapPin, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAncre, useFinDuPrerendu } from './ancre'
import { TETE_SECURITE } from '../seo'
import { useTete } from '../tete'
import { Apparition, Conteneur, FOCUS } from './ui'
import { typo } from './typo'
import { CONTACT } from './contenu'
import { DETAILS, PRINCIPES } from './securite'
import { Haut, Page } from './PageFonctionnalites'
import { tr } from '../i18n'

/**
 * La page Sécurité, /securite : comment Diagly protège les dossiers. Le haut
 * et la coquille des autres pages ; dessous, un dessin à plat (l'immeuble
 * derrière son bouclier, les serveurs sous le drapeau suisse, le cadenas),
 * six principes en cartes sans cadre, puis le détail, partie par partie, et
 * les liens vers les pages légales.
 *
 * Le contenu vient de securite.ts : uniquement des mesures qui existent.
 */

const ICONES: Record<(typeof PRINCIPES)[number]['icone'], LucideIcon> = {
  suisse: MapPin, connexion: KeyRound, bureau: Building2, liens: Link2, traceurs: EyeOff, donnees: Download,
}

export function PageSecurite() {
  useTete(TETE_SECURITE)
  useAncre()
  useFinDuPrerendu()
  return <CorpsSecurite />
}

/** Le contenu de la page, sans effets : c'est aussi lui que le build rend en HTML. */
export function CorpsSecurite() {
  return (
    <Page>
      <Haut
        titre="La sécurité de vos dossiers"
        texte="Des plans, des photos, des adresses : voici, concrètement, comment Diagly les protège."
      />

      <div className="bg-white pb-16 sm:pb-24">
        <Conteneur aligne>
          <Apparition>
            <Dessin />
          </Apparition>

          {/* Les six principes : une icône, un titre, une phrase. */}
          <ul className="mt-12 grid gap-x-10 gap-y-10 sm:mt-16 sm:grid-cols-2 lg:grid-cols-3">
            {PRINCIPES.map((p, i) => {
              const Icone = ICONES[p.icone]
              return (
                <Apparition as="li" key={p.titre} delai={(i % 3) * 60}>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf2fe] text-[#0167EA]">
                    <Icone className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-[#0b1220]">{typo(p.titre)}</h2>
                  <p className="mt-1.5 text-pretty text-[15.5px] leading-[1.6] text-[#5b6577]">{typo(p.texte)}</p>
                </Apparition>
              )
            })}
          </ul>

          {/* Le détail : une étiquette à gauche, ses lignes à droite. */}
          <div className="mt-14 sm:mt-20">
            {DETAILS.map((d) => (
              <section key={d.titre} className="grid gap-4 py-9 shadow-[inset_0_1px_0_rgba(11,31,68,0.09)] sm:py-12 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#8a93a3]">{typo(d.titre)}</h2>
                <dl className="max-w-[44rem]">
                  {d.lignes.map((l, i) => (
                    <div key={l.quoi} className={cn('grid gap-1 py-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6', i === 0 ? 'pt-0' : 'shadow-[inset_0_1px_0_rgba(11,31,68,0.07)]')}>
                      <dt className="text-[15.5px] font-medium text-[#0b1220]">{typo(l.quoi)}</dt>
                      <dd className="text-pretty text-[15.5px] leading-[1.6] text-[#5b6577]">{typo(l.texte)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}

            <p className="max-w-[44rem] pt-8 text-[15.5px] leading-[1.6] text-[#5b6577] shadow-[inset_0_1px_0_rgba(11,31,68,0.09)] lg:ml-[17rem]">{tr('Une question, ou une faille à signaler\u00a0? ')}<a href={CONTACT} className={cn('font-medium text-[#0167EA] underline-offset-4 hover:underline', FOCUS)}>{CONTACT.replace('mailto:', '')}</a>{tr('. Le traitement des données est décrit dans la')}{' '}
              <Link to="/confidentialite" className={cn('font-medium text-[#0167EA] underline-offset-4 hover:underline', FOCUS)}>{tr('politique de confidentialité')}</Link>.
            </p>
          </div>
        </Conteneur>
      </div>
    </Page>
  )
}

/**
 * Le dessin : à plat, en deux dimensions, sans dégradé ni ombre, dans les
 * couleurs de Diagly. Au centre un immeuble, devant lui un bouclier coché ; à
 * gauche les serveurs sous le drapeau suisse ; à droite un cadenas. Du ciel,
 * un soleil, deux nuages et trois buissons pour que ce soit sympathique.
 */
function Dessin() {
  const id = useId()
  return (
    <svg viewBox="0 0 960 380" role="img" aria-label={tr('Un immeuble protégé par un bouclier, des serveurs sous le drapeau suisse et un cadenas.')} className="block h-auto w-full">
      <defs>
        <clipPath id={id}><rect width="960" height="380" rx="28" /></clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width="960" height="380" fill="#eaf2fe" />
        {/* Le soleil et les nuages. */}
        <circle cx="806" cy="78" r="32" fill="#f6c453" />
        <g fill="#fff">
          <rect x="92" y="78" width="124" height="30" rx="15" />
          <rect x="122" y="58" width="66" height="34" rx="17" />
          <rect x="648" y="124" width="104" height="26" rx="13" />
          <rect x="672" y="108" width="54" height="28" rx="14" />
        </g>
        {/* Les collines, puis le sol. */}
        <path d="M0 312 Q150 250 320 296 T640 280 T960 300 V380 H0Z" fill="#d7e6fd" />
        <rect y="326" width="960" height="54" fill="#c3dafb" />

        {/* Les serveurs, et le drapeau suisse. */}
        <g>
          {[204, 246, 288].map((y) => (
            <g key={y}>
              <rect x="150" y={y} width="124" height="38" rx="8" fill="#0b1f44" />
              <circle cx="170" cy={y + 19} r="5" fill="#5fdba0" />
              <circle cx="188" cy={y + 19} r="5" fill="#f6c453" />
              <rect x="208" y={y + 15} width="50" height="8" rx="4" fill="#2c467c" />
            </g>
          ))}
          <rect x="288" y="170" width="6" height="156" rx="3" fill="#0b1f44" />
          <rect x="294" y="172" width="56" height="56" rx="7" fill="#e5352f" />
          <rect x="317" y="183" width="10" height="34" rx="2" fill="#fff" />
          <rect x="305" y="195" width="34" height="10" rx="2" fill="#fff" />
        </g>

        {/* L'immeuble. */}
        <g>
          <path d="M392 136 L500 88 L608 136Z" fill="#0b1f44" />
          <rect x="404" y="136" width="192" height="190" fill="#fff" />
          {[160, 208, 256].map((y, r) => [424, 484, 544].map((x, c) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="32" height="30" rx="4" fill={r === 1 && c === 0 ? '#f6c453' : '#bcd6fb'} />
          )))}
          <rect x="484" y="296" width="32" height="30" rx="4" fill="#0167EA" />
        </g>

        {/* Le bouclier, devant l'immeuble. */}
        <g>
          <path d="M642 176 L706 198 V258 C706 300 676 326 642 338 C608 326 578 300 578 258 V198Z" fill="#0167EA" />
          <path d="M642 176 L706 198 V258 C706 300 676 326 642 338Z" fill="#3b8af0" />
          <path d="M614 258 L634 278 L672 236" fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* Le cadenas. */}
        <g>
          <path d="M786 268 V246 a24 24 0 0 1 48 0 V268" fill="none" stroke="#2c467c" strokeWidth="12" strokeLinecap="round" />
          <rect x="766" y="262" width="88" height="64" rx="12" fill="#0b1f44" />
          <circle cx="810" cy="288" r="8" fill="#f6c453" />
          <rect x="806" y="290" width="8" height="18" rx="3" fill="#f6c453" />
        </g>

        {/* Les buissons. */}
        <g fill="#8fd3b3">
          <ellipse cx="70" cy="328" rx="40" ry="20" />
          <ellipse cx="372" cy="328" rx="30" ry="16" />
          <ellipse cx="904" cy="328" rx="36" ry="18" />
        </g>
      </g>
    </svg>
  )
}
