import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MENTION_CECB } from '@/lib/marque-cecb'
import { Apparition, Conteneur, FOCUS } from '../ui'
import { typo } from '../typo'
import { FONCTIONS, GROUPES, PAGE_FONCTIONS, cheminFonction, type Fonction } from '../fonctions'
import { IPad, type NomIPad } from '../maquettes/IPad'
import { AnalysePlan } from '../maquettes/AnalysePlan'
import { Departs } from '../maquettes/Departs'
import { HorsLigne } from '../maquettes/HorsLigne'
import { BadgeAppStore } from '../BadgeAppStore'
import { tr } from '../../i18n'

/**
 * Les fonctionnalités : la page principale (/fonctionnalites) et la page de
 * chaque fonctionnalité (/fonctionnalites/<slug>). Le contenu vient de
 * fonctions.ts ; ici, la mise en page et les visuels.
 *
 * Sous le titre de la page, une grande section sur fond gris. La page
 * principale y range les fonctionnalités par groupe, comme le menu de
 * l'application (Bâtiment, Métrés, Relevé, Analyse, Documents, Bureau) : le
 * nom du groupe à gauche, ses cartes à droite, chacune menant à sa page. La
 * page d'une fonctionnalité y met le sommaire à gauche (les mêmes groupes, la
 * page où l'on est en bleu) et, à droite, son visuel et ses points clés, son
 * détail, puis la précédente et la suivante. Chaque fonctionnalité a ses trois
 * points clés ; presque toutes ont un visuel (une vraie capture de l'app, ou
 * une interface dessinée).
 */

interface Ecran { nom: NomIPad; alt: string }

/** Les iPad de chaque outil : l'écran principal, et le second, posé devant. */
const IPADS: Record<string, { principal: Ecran; second?: Ecran }> = {
  quantites: {
    principal: { nom: 'metres-plan', alt: 'Les métrés sur iPad : l’étage type aux pièces colorées avec leurs surfaces, et le panneau des quantités.' },
    second: { nom: 'metres-tableau', alt: 'Les métrés en vue Tableau : les pièces de chaque feuille, avec leur étage et leur surface.' },
  },
  releve: {
    principal: { nom: 'releve-guide-ia', alt: 'Le relevé d’une porte palière en bois sur iPad : la photo de la poignée prise sur place, les vignettes, le Guide IA et le bouton Suivant.' },
    second: { nom: 'releve-etapes', alt: 'Le tour du bâtiment, de la façade aux aménagements extérieurs, avec les relevés de chaque partie.' },
  },
  base: {
    principal: { nom: 'base-article', alt: 'La base de données sur iPad : les fenêtres du code CFC 221 et la fiche Fenêtres en bois, avec son prix par état.' },
    second: { nom: 'base-liste', alt: 'La liste des articles du code CFC 221, avec leur prix pour chaque état.' },
  },
  chiffrage: {
    principal: { nom: 'couts', alt: 'Les coûts sur iPad : les éléments comptés, dont les portes palières réparties en bois et en métal.' },
    second: { nom: 'variantes', alt: 'Les variantes comparées au diagnostic de base, avec leur total et leur écart.' },
  },
  presentation: {
    principal: { nom: 'presentation-reperage', alt: 'La présentation des métrés : les portes palières repérées sur le plan de l’étage type, puis leur total.' },
    second: { nom: 'presentation-titre', alt: 'La page de titre de la présentation « Plans de repérage et métrés ».' },
  },
  rapports: {
    principal: { nom: 'rapport-couverture', alt: 'La couverture du rapport de diagnostic de la Résidence Les Tilleuls, sur iPad.' },
    second: { nom: 'rapport-devis', alt: 'Le devis estimatif du rapport, poste par poste.' },
  },
  assistant: {
    principal: { nom: 'assistant', alt: 'L’assistant Diagly sur iPad : une demande de budget pour la gérance et sa réponse chiffrée.' },
  },
}

/**
 * Les captures de l'app sur ordinateur (public/accueil/ecrans/), prises sur le
 * dossier d'exemple : ce que montre chacune, et sa hauteur quand elle n'est
 * pas de 1000 px pour 1600 de large.
 */
const ECRANS: Record<string, { alt: string; hauteur?: number }> = {
  variantes: { alt: 'Les variantes d’un dossier sur ordinateur : le diagnostic de base et deux scénarios, avec leurs travaux, leur total et leur écart, puis le détail des arbitrages.' },
  visite: { hauteur: 960, alt: 'La visite d’un dossier sur ordinateur : les cinq étapes, le rendez-vous, les e-mails à préparer, les interlocuteurs et la liste des documents à obtenir.' },
  photos: { alt: 'Les photos d’un dossier sur ordinateur, rangées par ouvrage avec leur code CFC et leur état ; l’une porte le signet « Page de garde ».' },
  energie: { alt: 'L’estimation énergétique sur ordinateur : les mesures proposées, cochées, puis les étiquettes de l’enveloppe et du global, aujourd’hui et après travaux, avec le gain estimé.' },
  integrations: { alt: 'Les intégrations sur ordinateur : les clés d’API, les webhooks, l’assistant IA, la documentation, et ce que l’API donne en lecture seule.' },
  equipe: { alt: 'Les rôles et les droits sur ordinateur : propriétaire, administrateur, membre et lecture seule, et ce que chaque rôle peut faire.' },
}

/**
 * Le visuel d'une fonctionnalité, ou rien si elle n'en a pas.
 */
function visuel(id: string): ReactNode {
  if (IPADS[id]) return <PaireIPad {...IPADS[id]} />
  if (ECRANS[id]) return <EcranOrdi nom={id} {...ECRANS[id]} />
  switch (id) {
    case 'metres': return <Panneau><AnalysePlan /></Panneau>
    case 'hors-ligne': return <Panneau><HorsLigne /></Panneau>
    case 'app': return <IPhones />
    default: return null
  }
}

// ------------------------------------------------------------------ la page principale

export function Fonctionnalites() {
  return (
    <div id="fonctionnalites">
      <div className="bg-[#f3f4f6]">
        <Conteneur aligne className="py-4 sm:py-6 lg:py-8">
          {GROUPES.map((g) => (
            <section
              key={g.id}
              aria-labelledby={`titre-groupe-${g.id}`}
              className="grid gap-5 py-9 shadow-[inset_0_1px_0_rgba(11,31,68,0.09)] first:shadow-none sm:py-12 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10"
            >
              {/* Le nom du groupe reste en vue, à gauche, pendant qu'on parcourt ses cartes. */}
              <Apparition className="lg:sticky lg:top-[112px] lg:self-start">
                <h2 id={`titre-groupe-${g.id}`} className="text-[clamp(1.5rem,2.4vw,1.875rem)] font-medium leading-[1.15] tracking-[-0.035em] text-[#0b1220]">{typo(g.nom)}</h2>
                <p className="mt-2 max-w-[24rem] text-pretty text-[15px] leading-[1.6] text-[#5b6577]">{typo(g.texte)}</p>
              </Apparition>
              <ul className="grid gap-4 sm:grid-cols-2 lg:gap-5">
                {g.fonctions.map((f, i) => (
                  <Apparition as="li" key={f.id} delai={(i % 2) * 60}>
                    <Carte fonction={f} />
                  </Apparition>
                ))}
              </ul>
            </section>
          ))}
        </Conteneur>
      </div>

    </div>
  )
}

/**
 * La carte d'une fonctionnalité sur la page principale : son nom, sa phrase,
 * et le lien vers sa page. Le nom porte le lien, étendu à toute la carte : on
 * clique où l'on veut.
 */
function Carte({ fonction: f }: { fonction: Fonction }) {
  return (
    <article className="group relative flex h-full flex-col rounded-[20px] bg-white p-6 shadow-[0_0_0_1px_rgba(11,31,68,0.06)] transition-shadow hover:shadow-[0_0_0_1px_rgba(11,31,68,0.12),0_18px_40px_-24px_rgba(11,31,68,0.3)] sm:p-7">
      <h3 className="text-[19px] font-semibold leading-snug tracking-[-0.02em] text-[#0b1220]">
        <Link to={cheminFonction(f.id)} className="rounded-sm after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-[#0167EA]">
          {typo(f.nom)}
        </Link>
      </h3>
      <p className="mt-2.5 text-pretty text-[15px] leading-[1.6] text-[#5b6577]">{typo(f.texte)}</p>
      <p className="mt-auto flex items-center gap-1.5 pt-5 text-[15px] font-medium text-[#0167EA]" aria-hidden="true">{tr('Voir la fonctionnalité')}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </p>
    </article>
  )
}

// ------------------------------------------------------------------ la page d'une fonctionnalité

export function FicheFonction({ fonction: f }: { fonction: Fonction }) {
  const i = FONCTIONS.indexOf(f)
  const precedente = FONCTIONS[i - 1]
  const suivante = FONCTIONS[i + 1]
  const image = f.id === 'demarrer' ? null : visuel(f.id)
  return (
    <div id="fonctionnalites">
      <Fond>
        {/* Sur téléphone, le sommaire passe sous le contenu : on vient lire la page, pas la liste. */}
        <Sommaire actuelle={f} className="order-2 mt-12 lg:order-1 lg:mt-0" />

        <div className="order-1 space-y-5 lg:order-2 lg:space-y-6">
          {f.id === 'demarrer' ? (
            <section aria-label={tr('Les quatre façons de commencer')} className={BLOC}>
              <Departs />
              <p className="mt-6 text-[12.5px] leading-relaxed text-[#8a8f98]">{tr(MENTION_CECB)}</p>
            </section>
          ) : (
            <section aria-label={tr(image ? 'En image' : 'À retenir')} className={BLOC}>
              {image && <Apparition className="mx-auto max-w-[720px]">{image}</Apparition>}
              <ul className={cn('grid gap-x-8 gap-y-3 md:grid-cols-3', image && 'mt-9')}>
                {f.coches.map((c) => (
                  <li key={c} className="flex items-start gap-3 text-[15px] font-medium leading-snug text-[#0b1220]">
                    <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0167EA] text-white">
                      <Check className="h-3 w-3" strokeWidth={2.8} aria-hidden="true" />
                    </span>
                    {typo(c)}
                  </li>
                ))}
              </ul>
              {f.id === 'app' && <div className="mt-8"><BadgeAppStore /></div>}
            </section>
          )}

          <section aria-labelledby="titre-detail" className={BLOC}>
            <h2 id="titre-detail" className={TITRE}>{tr('En détail')}</h2>
            <dl className="mt-6 grid gap-x-10 md:grid-cols-2">
              {f.details.map((d) => (
                <div key={d.titre} className="py-5 shadow-[inset_0_1px_0_rgba(11,31,68,0.08)]">
                  <dt className="text-[17px] font-semibold tracking-[-0.01em] text-[#0b1220]">{typo(d.titre)}</dt>
                  <dd className="mt-2 text-pretty text-[15.5px] leading-[1.6] text-[#5b6577]">{typo(d.texte)}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* La précédente et la suivante, dans l'ordre du sommaire. */}
          <nav aria-label={tr('Autres fonctionnalités')} className="grid gap-4 sm:grid-cols-2">
            {precedente ? <Voisine fonction={precedente} sens="precedente" /> : <span className="hidden sm:block" />}
            {suivante && <Voisine fonction={suivante} sens="suivante" />}
          </nav>
        </div>
      </Fond>

    </div>
  )
}

function Voisine({ fonction: f, sens }: { fonction: Fonction; sens: 'precedente' | 'suivante' }) {
  return (
    <Link
      to={cheminFonction(f.id)}
      className={cn('group rounded-[20px] bg-white p-5 shadow-[0_0_0_1px_rgba(11,31,68,0.06)] transition-shadow hover:shadow-[0_0_0_1px_rgba(11,31,68,0.14)] sm:p-6', sens === 'suivante' && 'sm:text-right', FOCUS)}
    >
      <span className={cn('flex items-center gap-1.5 text-[13px] font-medium text-[#8a93a3]', sens === 'suivante' && 'sm:justify-end')}>
        {sens === 'precedente' && <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
        {sens === 'precedente' ? tr('Précédente') : tr('Suivante')}
        {sens === 'suivante' && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
      </span>
      <span className="mt-1 block text-[17px] font-semibold tracking-[-0.01em] text-[#0b1220] group-hover:text-[#0167EA]">{typo(f.nom)}</span>
    </Link>
  )
}

// ------------------------------------------------------------------ ce que les deux pages partagent

/** La grande section sur fond gris : le sommaire à gauche, le contenu à droite. */
function Fond({ children }: { children: ReactNode }) {
  return (
    <div className="bg-[#f3f4f6]">
      <Conteneur aligne className="py-10 sm:py-14 lg:py-20">
        <div className="flex flex-col lg:grid lg:grid-cols-[212px_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[228px_minmax(0,1fr)] xl:gap-14">{children}</div>
      </Conteneur>
    </div>
  )
}

/**
 * Le sommaire : les fonctionnalités rangées par groupe, comme dans le menu de
 * l'application, chacune menant à sa page ; en tête, le retour à la page
 * principale. Sur grand écran, une colonne à gauche qui reste sous la barre du
 * site pendant qu'on descend ; la page où l'on est y est en bleu. Plus étroit,
 * les groupes se rangent sur deux ou trois colonnes, sous le contenu.
 *
 * Quand il est plus haut que l'écran, il défile à part (demande de Jack,
 * 1er décembre 2026) : la molette sur le sommaire ne fait défiler que lui,
 * jamais la page ; la molette sur le contenu fait défiler la page, et le
 * sommaire reste où il est. À l'arrivée, la page où l'on est y est amenée en vue.
 */
function Sommaire({ actuelle, className }: { actuelle: Fonction; className?: string }) {
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const n = nav.current
    if (!n) return
    const deborde = () => n.scrollHeight > n.clientHeight + 1
    // La page où l'on est, amenée au milieu du sommaire, sans toucher au défilement de la page.
    const ici = n.querySelector<HTMLElement>('[aria-current="page"]')
    if (ici && deborde()) {
      const r = ici.getBoundingClientRect()
      const cadre = n.getBoundingClientRect()
      if (r.bottom > cadre.bottom - 24 || r.top < cadre.top) n.scrollTop += r.top - cadre.top - n.clientHeight / 2
    }
    // Retenu seulement s'il y a de quoi défiler : sinon la molette doit rester à la page.
    const regler = () => { n.style.overscrollBehavior = deborde() ? 'contain' : '' }
    regler()
    const o = new ResizeObserver(regler)
    o.observe(n)
    return () => o.disconnect()
  }, [actuelle])

  const lien = (to: string, label: string, ici: boolean) => (
    <li key={to}>
      <Link
        to={to}
        aria-current={ici ? 'page' : undefined}
        className={cn(
          'block rounded-md py-1.5 text-[14px] leading-snug transition-colors lg:rounded-none lg:pl-4',
          ici ? 'font-medium text-[#0167EA] lg:shadow-[inset_2px_0_0_#0167EA]' : 'text-[#5b6577] hover:text-[#0b1220]',
          FOCUS,
        )}
      >
        {typo(label)}
      </Link>
    </li>
  )
  return (
    <nav ref={nav} aria-label={tr('Toutes les fonctionnalités')} className={cn('lg:sticky lg:top-[108px] lg:max-h-[calc(100dvh-124px)] lg:self-start lg:overflow-y-auto lg:pb-2 lg:pr-2 lg:[scrollbar-color:rgba(11,31,68,0.2)_transparent] lg:[scrollbar-width:thin]', className)}>
      <Link to={PAGE_FONCTIONS} className={cn('inline-flex items-center gap-1.5 rounded-sm text-[14px] font-semibold text-[#0b1220] hover:text-[#0167EA]', FOCUS)}>
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />{tr('Toutes les fonctionnalités')}
      </Link>
      <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-6 sm:grid-cols-3 lg:block lg:space-y-5">
        {GROUPES.map((g) => (
          <div key={g.id}>
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#8a93a3]">{typo(g.nom)}</p>
            <ul className="mt-1.5 lg:shadow-[inset_1px_0_0_rgba(11,31,68,0.1)]">
              {g.fonctions.map((f) => lien(cheminFonction(f.id), f.nom, f === actuelle))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  )
}

/** Un bloc blanc sur le fond gris. */
const BLOC = 'block overflow-hidden rounded-[24px] bg-white p-6 shadow-[0_0_0_1px_rgba(11,31,68,0.06)] sm:rounded-[28px] sm:p-9 xl:p-10'

/** Le titre d'un bloc. */
const TITRE = 'text-balance text-[clamp(1.5rem,2.3vw,1.9rem)] font-semibold leading-[1.1] tracking-[-0.035em] text-[#0b1220]'

/** La carte grise qui porte une interface dessinée. */
function Panneau({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[28px] border border-black/[0.06] bg-[#eef0f3] p-2 sm:p-2.5">
      <div className="relative rounded-[22px] bg-gradient-to-b from-white via-[#f7f9fc] to-[#e9f1fd] p-3 sm:p-6">{children}</div>
    </div>
  )
}

/**
 * Un ou deux iPad. Le principal prend presque toute la place ; le second,
 * plus petit, est posé en avant sur son coin bas, pour que les deux pages se
 * lisent. Chacun arrive couché et se redresse au défilement
 * (accueil-redresse, index.css).
 */
function PaireIPad({ principal, second }: { principal: Ecran; second?: Ecran }) {
  return (
    <div>
      <div className={cn(second ? 'w-[92%]' : 'w-full')}>
        <div className="accueil-redresse">
          <IPad nom={principal.nom} alt={principal.alt} sizes="(min-width: 1024px) 660px, 92vw" />
        </div>
      </div>
      {second && (
        <div className="relative z-10 -mt-[22%] ml-auto w-[52%]">
          <div className="accueil-redresse">
            <IPad nom={second.nom} alt={second.alt} sizes="(min-width: 1024px) 370px, 50vw" />
          </div>
        </div>
      )}
    </div>
  )
}

/** Une capture de l'app sur ordinateur (public/accueil/ecrans/), dans un cadre simple. */
function EcranOrdi({ nom, alt, hauteur = 1000 }: { nom: string; alt: string; hauteur?: number }) {
  return (
    <img
      src={`/accueil/ecrans/${nom}-1600.webp`}
      srcSet={`/accueil/ecrans/${nom}-960.webp 960w, /accueil/ecrans/${nom}-1600.webp 1600w`}
      sizes="(min-width: 1024px) 720px, 92vw"
      alt={tr(alt)}
      width={1600}
      height={hauteur}
      loading="lazy"
      decoding="async"
      className="block h-auto w-full rounded-xl shadow-[0_0_0_1px_rgba(11,31,68,0.1),0_24px_50px_-30px_rgba(11,31,68,0.35)]"
    />
  )
}

/**
 * L'app sur iPhone, en vraies captures prises sur l'appareil : le sommaire
 * d'un dossier et le relevé d'une porte palière, avec la barre native d'iOS.
 */
function IPhones() {
  const ecrans = [
    { nom: 'iphone-dossier', alt: 'Le sommaire d’un dossier sur iPhone : appeler, itinéraire, visite, préparer pour le terrain, puis le bâtiment, l’analyse et les documents.' },
    { nom: 'iphone-releve-photo', alt: 'Le relevé d’une porte palière en bois sur iPhone : la photo prise sur place, les vignettes et le bouton Suivant.' },
  ]
  return (
    <div className="mx-auto flex max-w-[420px] items-start justify-center gap-[6%]">
      {ecrans.map((e, i) => (
        <img
          key={e.nom}
          src={`/accueil/iphone/${e.nom}-900.webp`}
          srcSet={`/accueil/iphone/${e.nom}-480.webp 480w, /accueil/iphone/${e.nom}-900.webp 900w`}
          sizes="(min-width: 640px) 200px, 42vw"
          alt={tr(e.alt)}
          width={1000}
          height={2071}
          loading="lazy"
          decoding="async"
          className={cn('block h-auto w-[47%] [filter:drop-shadow(0_24px_30px_rgba(11,31,68,0.25))]', i === 1 && 'mt-[12%]')}
        />
      ))}
    </div>
  )
}
