import { useId, useState } from 'react'
import { Check, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAncre, useFinDuPrerendu } from './ancre'
import { TETE_OFFRES } from '../seo'
import { useTete } from '../tete'
import { Apparition, Bouton, Conteneur, FOCUS, LienSite } from './ui'
import { typo } from './typo'
import { CONTACT, ENGAGEMENT_MOIS, PLUS, PRIX_ABONNEMENT, PRIX_DIAGNOSTIC, SEUIL_DEVIS } from './contenu'
import { Haut, Page } from './PageFonctionnalites'
import { langue, tr } from '../i18n'

/**
 * La page Offres, /offres : les trois façons de payer Diagly (à l'unité ;
 * l'abonnement Pro, recommandé, dont le prix par diagnostic baisse avec le
 * volume, réglé par un curseur dans sa carte ; Entreprise, sur devis dès dix
 * diagnostics par mois), un tableau de ce que contient
 * chaque offre, et comment on démarre. Même forme que les pages des
 * fonctionnalités : le titre sur le fond quadrillé, une section sur fond gris.
 *
 * Les montants sont affichés, sur cette page seulement (décision du
 * 30 novembre 2026) ; ils viennent de contenu.ts, rien n'est écrit en dur ici.
 * L'accueil, la FAQ et les données pour les moteurs n'en donnent toujours pas.
 * Repasser MONTANTS_AFFICHES à faux les retire d'un coup.
 */
const MONTANTS_AFFICHES = true

/**
 * Un montant dans les données de la page (offres, tableau) : toujours au format français, « 280 CHF ». Ces
 * données sont lues une fois pour toutes les langues, et la phrase française est la clé de sa traduction.
 */
const francsFr = (n: number) => `${n.toLocaleString('fr-CH')} CHF`

/** Un montant calculé à l'affichage (le curseur) : « 280 CHF » en français, « CHF 280 » dans les autres langues. */
const francs = (n: number) => (langue() === 'fr' ? francsFr(n) : `CHF ${n.toLocaleString('de-CH')}`)

/** Le prix du diagnostic le plus bas de l'abonnement (au plus gros volume avant le devis). */
const PRIX_PLANCHER = PRIX_ABONNEMENT[PRIX_ABONNEMENT.length - 1]

interface Offre {
  nom: string
  accroche: string
  /** Le montant et son unité, montrés seulement si MONTANTS_AFFICHES ; `note` : une précision dessous. */
  prix?: { montant: string; unite?: string; note?: string }
  points: string[]
  /** L'abonnement à prix dégressif : la carte montre un curseur (le nombre de diagnostics par mois) et le prix du mois. */
  degressif?: boolean
  /** L'offre qu'on conseille : sa carte est cerclée de bleu et le dit. */
  recommandee?: boolean
  action: { libelle: string; href: string }
}

const OFFRES: Offre[] = [
  {
    nom: 'À l’unité',
    accroche: 'Pour un diagnostic de temps en temps.',
    prix: { montant: francsFr(PRIX_DIAGNOSTIC), unite: 'par diagnostic' },
    points: ['Un diagnostic complet, rapport compris', 'Métrés par l’IA, relevé et chiffrage', 'Sans abonnement'],
    action: { libelle: 'Commander', href: '/commander?offre=unite' },
  },
  {
    nom: PLUS.nom,
    accroche: 'Pour un bureau qui diagnostique chaque mois.',
    // Pas de prix fixe : la carte porte un curseur (CarteOffre), qui donne le prix du mois selon le volume.
    degressif: true,
    points: [
      'Plus vous en faites par mois, moins chacun coûte',
      'Moins cher qu’à l’unité dès le premier',
      `Abonnement de ${ENGAGEMENT_MOIS} mois`,
      'Une heure de formation la première année',
    ],
    recommandee: true,
    // CarteOffre ajoute le nombre de diagnostics par mois choisi au curseur.
    action: { libelle: 'Commander', href: '/commander?offre=pro' },
  },
  {
    nom: 'Entreprise',
    accroche: 'Pour de gros volumes, un parc immobilier ou plusieurs équipes.',
    prix: { montant: 'Sur devis' },
    points: [`Dès ${SEUIL_DEVIS} diagnostics par mois`, 'Plusieurs équipes dans un même compte', 'Relié à vos outils par l’API et les webhooks'],
    action: { libelle: 'Demander un devis', href: CONTACT },
  },
]

/**
 * Ce que contient chaque offre, ligne par ligne, dans l'ordre des cartes : À
 * l'unité, Pro, Entreprise. Une valeur est un texte, ou vrai (compris) ou faux
 * (pas compris). Les montants viennent de contenu.ts.
 *
 * Les fonctions de l'application sont les mêmes dans toutes les offres ; ce
 * qui change, c'est le volume, le prix du diagnostic, l'engagement, et ce que
 * seule l'offre Entreprise apporte (plusieurs équipes, l'API et les webhooks).
 */
type Valeur = string | boolean
const CONTENU: { titre: string; lignes: { quoi: string; valeurs: [Valeur, Valeur, Valeur] }[] }[] = [
  {
    titre: 'Le volume',
    lignes: [
      { quoi: 'Diagnostics par mois', valeurs: ['À la demande', `De 1 à ${SEUIL_DEVIS - 1}`, `${SEUIL_DEVIS} et plus`] },
      { quoi: 'Prix du diagnostic', valeurs: [francsFr(PRIX_DIAGNOSTIC), `De ${PRIX_ABONNEMENT[0]} à ${francsFr(PRIX_PLANCHER)}`, 'Sur devis'] },
      { quoi: 'Engagement', valeurs: ['Aucun', `${ENGAGEMENT_MOIS} mois`, 'Sur devis'] },
      { quoi: 'Une heure de formation la première année', valeurs: [false, true, true] },
    ],
  },
  {
    titre: 'Dans chaque diagnostic',
    lignes: [
      { quoi: 'Métrés tirés de vos plans par l’IA', valeurs: [true, true, true] },
      { quoi: 'Relevé guidé sur iPad et iPhone, même hors connexion', valeurs: [true, true, true] },
      { quoi: 'Chiffrage par code CFC, avec votre base de prix', valeurs: [true, true, true] },
      { quoi: 'Variantes de rénovation', valeurs: [true, true, true] },
      { quoi: 'Rapports à l’en-tête de votre bureau', valeurs: [true, true, true] },
      { quoi: 'Exports Excel, CSV et JSON', valeurs: [true, true, true] },
      { quoi: 'Dossiers hébergés en Suisse', valeurs: [true, true, true] },
    ],
  },
  {
    titre: 'Pour les grandes structures',
    lignes: [
      { quoi: 'Plusieurs équipes dans un même compte', valeurs: [false, false, true] },
      { quoi: 'API et webhooks, pour relier vos outils', valeurs: [false, false, true] },
    ],
  },
]

/** Les offres montrées, par leur rang dans OFFRES. */
const MONTREES = OFFRES.map((_, i) => i)

/**
 * Le tableau sur téléphone : il tient dans la fenêtre, sans défiler de côté.
 * Chaque ligne devient une grille : son libellé sur toute la largeur, puis une
 * case par offre dessous, sous les noms des offres rappelés en tête.
 */
const GRILLE = MONTREES.length === 4 ? 'max-sm:grid max-sm:grid-cols-4' : 'max-sm:grid max-sm:grid-cols-3'
const LARGEUR = MONTREES.length === 4 ? 'max-sm:col-span-4' : 'max-sm:col-span-3'

/** Comment on démarre : trois temps, dans l'ordre. */
const ETAPES: { titre: string; texte: string }[] = [
  { titre: 'La démo, offerte', texte: 'Nous vous montrons l’outil sur un bâtiment et répondons à vos questions.' },
  { titre: 'L’offre qui vous convient', texte: 'Nous regardons avec vous laquelle revient le moins cher, d’après le nombre de diagnostics que vous faites.' },
  { titre: 'La prise en main', texte: 'L’abonnement comprend une heure de formation la première année.' },
]

export function PageOffres() {
  useTete(TETE_OFFRES)
  useAncre()
  useFinDuPrerendu()
  return <CorpsOffres />
}

/** Le contenu de la page, sans effets : c'est aussi lui que le build rend en HTML. */
export function CorpsOffres() {
  return (
    <Page gris>
      <Haut
        titre="Les offres Diagly"
        texte="Payez au diagnostic, ou prenez l’abonnement : plus vous en faites par mois, moins chacun coûte. La démo est offerte."
      />

      <div className="bg-[#f3f4f6]">
        <Conteneur aligne className="py-10 sm:py-14 lg:py-20">
          <ul className={cn('grid gap-4 lg:gap-5', MONTREES.length === 4 ? 'sm:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3')}>
            {MONTREES.map((rang, i) => (
              <Apparition as="li" key={OFFRES[rang].nom} delai={i * 60} className="flex">
                <CarteOffre offre={OFFRES[rang]} />
              </Apparition>
            ))}
          </ul>

          {/* Ce que contient chaque offre : un tableau ; sur téléphone, le libellé de chaque ligne passe au-dessus de ses valeurs (GRILLE). */}
          <Apparition className="mt-14 sm:mt-16">
            <h2 className={TITRE}>{typo('Ce que contient chaque offre')}</h2>
            <div className="mt-6 rounded-[20px] bg-white shadow-[0_0_0_1px_rgba(11,31,68,0.06)] sm:overflow-x-auto">
              <table className="w-full border-collapse text-left text-[15px] max-sm:block sm:min-w-[640px]">
                <thead className="max-sm:sticky max-sm:top-[84px] max-sm:z-[1] max-sm:block max-sm:rounded-t-[20px] max-sm:bg-white max-sm:shadow-[0_1px_0_rgba(11,31,68,0.1)]">
                  <tr className={GRILLE}>
                    <td className="w-[36%] px-5 py-4 max-sm:hidden sm:px-7" />
                    {MONTREES.map((rang) => (
                      <th key={OFFRES[rang].nom} scope="col" className={cn('px-1 py-3.5 text-center text-[13.5px] font-semibold sm:px-3 sm:py-4 sm:text-[15px]', OFFRES[rang].recommandee ? 'text-[#0167EA]' : 'text-[#0b1220]')}>{typo(OFFRES[rang].nom)}</th>
                    ))}
                  </tr>
                </thead>
                {CONTENU.map((groupe) => (
                  <tbody key={groupe.titre} className="max-sm:block">
                    <tr className="max-sm:block">
                      <th scope="colgroup" colSpan={MONTREES.length + 1} className="bg-[#f7f8fa] px-5 max-sm:block max-sm:text-left py-2.5 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-[#8a93a3] sm:px-7">{typo(groupe.titre)}</th>
                    </tr>
                    {groupe.lignes.map((l) => (
                      <tr key={l.quoi} className={cn('shadow-[inset_0_1px_0_rgba(11,31,68,0.07)]', GRILLE)}>
                        <th scope="row" className={cn('px-5 py-3.5 font-normal leading-snug text-[#0b1220] max-sm:pb-0 max-sm:text-[14.5px] max-sm:font-medium sm:px-7', LARGEUR)}>{typo(l.quoi)}</th>
                        {MONTREES.map((rang) => [l.valeurs[rang], rang] as const).map(([v, i]) => (
                          <td key={i} className="px-1 py-3 text-center tabular-nums text-[#0b1220] max-sm:text-[13.5px] sm:px-3 sm:py-3.5">
                            {v === true ? <><Check className="mx-auto h-4 w-4 text-[#0167EA]" aria-hidden="true" /><span className="sr-only">{tr('Compris')}</span></>
                              : v === false ? <><Minus className="mx-auto h-4 w-4 text-[#c4c9d1]" aria-hidden="true" /><span className="sr-only">{tr('Non compris')}</span></>
                              : typo(v)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </Apparition>

          <Apparition className="mt-14 max-w-[44rem] sm:mt-16">
            <h2 className={TITRE}>{typo('Comment on démarre')}</h2>
            <ol className="mt-5">
              {ETAPES.map((e, i) => (
                <li key={e.titre} className="flex gap-4 py-4 shadow-[inset_0_1px_0_rgba(11,31,68,0.09)]">
                  <span className="w-5 shrink-0 pt-[3px] text-[13px] font-medium tabular-nums text-[#0167EA]">{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <span className="block text-[16.5px] font-medium tracking-[-0.01em] text-[#0b1220]">{typo(e.titre)}</span>
                    <span className="mt-1 block text-pretty text-[15px] leading-[1.6] text-[#5b6577]">{typo(e.texte)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Apparition>
        </Conteneur>
      </div>

    </Page>
  )
}

const TITRE = 'text-balance text-[clamp(1.375rem,2.1vw,1.625rem)] font-medium leading-[1.15] tracking-[-0.03em] text-[#0b1220]'

/**
 * La carte d'une offre. Celle de l'abonnement (`degressif`) porte un curseur :
 * combien de diagnostics par mois. Le grand chiffre est alors le prix du
 * diagnostic (PRIX_ABONNEMENT, contenu.ts), avec dessous le prix du mois ; au
 * bout du curseur, dix et plus : c'est sur devis, et le bouton demande un devis.
 */
function CarteOffre({ offre: o }: { offre: Offre }) {
  const [nombre, setNombre] = useState(3)
  const id = useId()
  const surDevis = !!o.degressif && nombre >= SEUIL_DEVIS
  const prix = PRIX_ABONNEMENT[Math.min(nombre, PRIX_ABONNEMENT.length) - 1]
  // La commande se passe en ligne (/commander), sans paiement : la facture suit. L'abonnement part avec
  // le volume choisi au curseur ; au seuil du devis, on écrit. La démo reste proposée, sous le bouton.
  const action = surDevis
    ? { libelle: 'Demander un devis', href: CONTACT }
    : o.degressif ? { ...o.action, href: `${o.action.href}&n=${nombre}` } : o.action
  const commande = !action.href.startsWith('mailto:')
  return (
    <article className={cn('flex w-full flex-col rounded-[20px] bg-white p-6 sm:p-7', o.recommandee ? 'shadow-[0_0_0_2px_#0167EA]' : 'shadow-[0_0_0_1px_rgba(11,31,68,0.06)]')}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0b1220]">{typo(o.nom)}</h2>
        {o.recommandee && <p className="text-[13px] font-semibold text-[#0167EA]">{tr('Recommandé')}</p>}
      </div>
      <p className="mt-1.5 text-[14.5px] leading-snug text-[#5b6577] xl:min-h-[2.6rem]">{typo(o.accroche)}</p>

      {MONTANTS_AFFICHES && o.prix && (
        <p className="mt-5 flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-[30px] font-medium leading-none tracking-[-0.035em] tabular-nums text-[#0b1220]">{tr(o.prix.montant)}</span>
          {o.prix.unite && <span className="text-[14.5px] text-[#5b6577]">{tr(o.prix.unite)}</span>}
        </p>
      )}
      {MONTANTS_AFFICHES && o.prix?.note && <p className="mt-2 text-[14px] font-medium text-[#0167EA]">{typo(o.prix.note)}</p>}

      {MONTANTS_AFFICHES && o.degressif && (
        // Dans l'ordre : le prix du diagnostic, le curseur, puis le volume et le prix du mois. Le curseur est
        // au-dessus de la phrase, pour qu'il ne bouge pas sous le doigt quand elle change de longueur.
        <div className="mt-5">
          <p className="flex min-h-[2.125rem] flex-wrap items-baseline gap-x-1.5">
            <span className="text-[30px] font-medium leading-none tracking-[-0.035em] tabular-nums text-[#0b1220]">{surDevis ? tr('Sur devis') : francs(prix)}</span>
            {!surDevis && <span className="text-[14.5px] text-[#5b6577]">{tr('par diagnostic')}</span>}
          </p>
          <label htmlFor={`${id}-curseur`} className="sr-only">{tr('Diagnostics par mois')}</label>
          <input
            id={`${id}-curseur`}
            type="range"
            min={1}
            max={SEUIL_DEVIS}
            step={1}
            value={nombre}
            onChange={(e) => setNombre(Number(e.target.value))}
            aria-valuetext={surDevis ? tr('{n} diagnostics et plus par mois', { n: SEUIL_DEVIS }) : nombre === 1 ? tr('1 diagnostic par mois') : tr('{n} diagnostics par mois', { n: nombre })}
            className="mt-5 h-2 w-full cursor-pointer accent-[#0167EA]"
          />
          {/* Les deux bouts du curseur. */}
          <div aria-hidden="true" className="mt-1.5 flex justify-between text-[12.5px] tabular-nums text-[#8a93a3]">
            <span>1</span>
            <span>{SEUIL_DEVIS}+</span>
          </div>
          {/* Le volume choisi et le prix du mois. role="status" : annoncé quand le curseur bouge. */}
          <p role="status" className="mt-3 text-[14px] font-medium text-[#0167EA]">
            {surDevis
              ? tr('Dès {n} diagnostics par mois', { n: SEUIL_DEVIS })
              : nombre === 1
                ? tr('1 diagnostic par mois, soit {total}', { total: francs(prix * nombre) })
                : tr('{n} diagnostics par mois, soit {total}', { n: nombre, total: francs(prix * nombre) })}
          </p>
        </div>
      )}

      <ul className={cn('flex-1 space-y-3', MONTANTS_AFFICHES ? 'mt-6' : 'mt-5 pt-5 shadow-[inset_0_1px_0_rgba(11,31,68,0.09)]')}>
        {o.points.map((pt) => (
          <li key={pt} className="flex gap-3 text-[15px] leading-snug text-[#0b1220]">
            <Check className="mt-[3px] h-4 w-4 shrink-0 text-[#0167EA]" aria-hidden="true" />{typo(pt)}
          </li>
        ))}
      </ul>

      <div className="mt-7">
        {commande
          ? <Bouton to={action.href} className="w-full">{tr(action.libelle)}</Bouton>
          : <Bouton href={action.href} variante="contour" className="w-full">{tr(action.libelle)}</Bouton>}
        {/* La démo, en second : elle se réserve sur l'accueil. */}
        <p className={cn('mt-3 text-center text-[14px]', !commande && 'invisible')}>
          <LienSite to="/#demo" className={cn('rounded-sm font-medium text-[#0167EA] hover:text-[#0154c4]', FOCUS)}>{tr('ou réserver une démo')}</LienSite>
        </p>
      </div>
    </article>
  )
}
