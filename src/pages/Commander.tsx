import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Loader2, Minus, Plus } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { noterLaSuite } from '@/lib/suite'
import { useAuth } from '@/stores/auth'
import { Conteneur, FOCUS } from '@/pages/marketing/accueil/ui'
import { typo } from '@/pages/marketing/accueil/typo'
import { Haut, Page } from '@/pages/marketing/accueil/PageFonctionnalites'
import { CONTACT, ENGAGEMENT_MOIS, PRIX_ABONNEMENT, PRIX_DIAGNOSTIC, SEUIL_DEVIS } from '@/pages/marketing/accueil/contenu'

/**
 * La commande en ligne, /commander, ouverte depuis les boutons « Commander »
 * de la page Offres (`?offre=unite` ou `?offre=pro&n=3`).
 *
 * Aucun paiement ici (Jack, 1er décembre 2026 : pas de Stripe, les entreprises
 * veulent une facture) : un formulaire court, l'offre et le prix en regard, et
 * la commande part au serveur, qui en fixe le prix (server/src/lib/tarifs.ts).
 * Finalyn la confirme ensuite par e-mail, avec la facture et sa QR-facture.
 *
 * Il faut un compte pour commander (Jack, même jour). Sans compte, la page
 * garde l'offre et le prix en regard et propose de créer le compte ou de se
 * connecter ; la commande choisie est notée (lib/suite.ts), et l'on y revient
 * une fois connecté, le formulaire déjà rempli avec ce que le compte sait.
 *
 * La page n'existe qu'en français, comme la connexion et la gestion d'une démo
 * (horsLangue, ui.tsx), et n'est pas indexée.
 */

type Offre = 'unite' | 'pro'

/** Le plus grand nombre de diagnostics d'une commande à l'unité (le serveur a la même borne). */
const MAX_UNITES = 20
const MAX_PRO = SEUIL_DEVIS - 1

const francs = (n: number) => `${n.toLocaleString('fr-CH')} CHF`
const borner = (n: number, max: number) => Math.min(max, Math.max(1, Math.round(n) || 1))

const CHAMP = 'min-h-11 w-full rounded-xl border border-black/[0.1] bg-white px-3.5 text-[15px] text-[#0b1220] placeholder:text-[#9aa1ab] focus:border-[#0167EA] focus:outline-none focus:ring-2 focus:ring-[#0167EA]/20'
const CARTE = 'rounded-[24px] bg-white p-6 shadow-[0_0_0_1px_rgba(11,31,68,0.06)] sm:p-8'

export function Commander() {
  const [params] = useSearchParams()
  const [offre, setOffre] = useState<Offre>(params.get('offre') === 'unite' ? 'unite' : 'pro')
  const [nombre, setNombre] = useState(() => {
    const n = Number(params.get('n'))
    return params.get('offre') === 'unite' ? borner(n || 1, MAX_UNITES) : borner(n || 3, MAX_PRO)
  })
  const compte = useAuth((s) => s.user)
  // Le formulaire part de ce que le compte sait déjà : la société, l'adresse de facturation, le contact.
  const [f, setF] = useState(() => {
    const u = useAuth.getState().user
    const societe = u?.preferences?.company
    const facture = u?.preferences?.billing
    const ailleurs = facture && facture.memeAdresse === false
    return {
      societe: (ailleurs && facture.destinataire) || societe?.name || u?.companyName || '',
      adresse: (ailleurs && facture.address) || societe?.address || '',
      npa: (ailleurs && facture.postalCode) || societe?.postalCode || '',
      localite: (ailleurs && facture.city) || societe?.city || '',
      nom: [u?.firstName, u?.lastName].filter(Boolean).join(' '),
      email: facture?.email || u?.email || '',
      telephone: u?.phone || societe?.phone || '',
      referenceClient: facture?.reference || '',
      message: '',
    }
  })
  const [conditions, setConditions] = useState(false)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [recue, setRecue] = useState<{ reference: string; mail: boolean } | null>(null)
  const poser = (p: Partial<typeof f>) => setF((v) => ({ ...v, ...p }))

  // Une page de commande : son titre, et pas d'indexation.
  useEffect(() => {
    const titre = document.title
    document.title = 'Commander Diagly'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    document.head.appendChild(robots)
    return () => { document.title = titre; robots.remove() }
  }, [])

  const max = offre === 'pro' ? MAX_PRO : MAX_UNITES
  const quantite = borner(nombre, max)
  const prix = offre === 'pro' ? PRIX_ABONNEMENT[quantite - 1] : PRIX_DIAGNOSTIC
  const suite = `/commander?offre=${offre}&n=${quantite}`
  const choisirOffre = (o: Offre) => { setOffre(o); setNombre((n) => borner(n, o === 'pro' ? MAX_PRO : MAX_UNITES)) }

  const envoyer = async (e: FormEvent) => {
    e.preventDefault()
    if (enCours) return
    setErreur(null)
    setEnCours(true)
    try {
      const r = await api.commande.passer({
        offre: offre === 'pro' ? 'PRO' : 'UNITE', quantite,
        societe: f.societe, adresse: f.adresse, npa: f.npa, localite: f.localite,
        nom: f.nom, email: f.email,
        telephone: f.telephone || undefined, referenceClient: f.referenceClient || undefined, message: f.message || undefined,
        conditions: true,
      })
      setRecue({ reference: r.reference ?? '', mail: r.mail !== false })
      window.scrollTo({ top: 0 })
    } catch (err) {
      setErreur(err instanceof ApiError ? err.message : 'La commande n’a pas pu partir. Réessayez dans un instant, ou écrivez-nous.')
    } finally {
      setEnCours(false)
    }
  }

  if (recue) {
    return (
      <Page gris>
        <Haut titre="Commande enregistrée" texte="Merci. Nous la confirmons par e-mail, avec la facture et sa QR-facture, à régler par virement." />
        <div className="bg-[#f3f4f6]">
          <Conteneur aligne className="py-10 sm:py-14">
            <div role="status" className={cn(CARTE, 'mx-auto max-w-[640px] text-center')}>
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#0167EA] text-white"><Check className="h-6 w-6" strokeWidth={2.6} aria-hidden="true" /></span>
              <h2 className="mt-5 text-[22px] font-semibold tracking-[-0.02em] text-[#0b1220]">{typo(libelle(offre, quantite))}</h2>
              <p className="mt-2 text-[15.5px] leading-[1.6] text-[#5b6577]">
                {typo(offre === 'pro'
                  ? `${francs(prix)} par diagnostic, soit ${francs(prix * quantite)} par mois, pendant ${ENGAGEMENT_MOIS} mois.`
                  : `${francs(prix)} par diagnostic, soit ${francs(prix * quantite)}.`)}
              </p>
              {recue.reference && <p className="mt-4 text-[14px] text-[#5b6577]">Référence de la commande : <span className="font-semibold tabular-nums text-[#0b1220]">{recue.reference}</span></p>}
              <p className="mt-4 text-pretty text-[15px] leading-[1.6] text-[#5b6577]">
                {typo(recue.mail
                  ? `Un accusé de réception part à ${f.email}. Vos diagnostics seront disponibles dans votre compte dès que nous aurons confirmé la commande.`
                  : 'Nous vous écrivons très vite. Vos diagnostics seront disponibles dans votre compte dès que nous aurons confirmé la commande.')}
              </p>
              <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
                <a href="/app/dashboard" className={cn('inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#0167EA] px-6 text-[15px] font-medium text-white hover:bg-[#0154c4] sm:w-auto', FOCUS)}>Ouvrir Diagly</a>
                <a href="/" className={cn('inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-[15px] font-medium text-[#0167EA] hover:text-[#0154c4]', FOCUS)}>Retour au site</a>
              </div>
            </div>
          </Conteneur>
        </div>
      </Page>
    )
  }

  return (
    <Page gris>
      <Haut titre="Commander Diagly" texte="Sans paiement en ligne : vous recevez une facture, avec sa QR-facture, à régler par virement." />
      <div className="bg-[#f3f4f6]">
        <Conteneur aligne className="py-10 sm:py-14">
          <form onSubmit={envoyer} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.62fr)] lg:items-start lg:gap-6">
            {/* À gauche, sans compte : l'invitation à le créer. La commande choisie est gardée pour le retour. */}
            {!compte && (
              <div className={CARTE}>
                <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0b1220]">{typo('Créez votre compte pour commander')}</h2>
                <p className="mt-3 max-w-[34rem] text-pretty text-[15.5px] leading-[1.6] text-[#5b6577]">
                  {typo('La commande est rattachée à votre compte Diagly : c’est là que vous retrouverez vos dossiers. Créer un compte prend une minute, et vous revenez ici, votre commande telle que vous l’avez choisie.')}
                </p>
                <ul className="mt-5 space-y-2.5">
                  {['Aucun paiement en ligne', 'Une facture avec QR-facture, à régler par virement', 'Votre compte est ouvert tout de suite'].map((p) => (
                    <li key={p} className="flex gap-3 text-[15px] leading-snug text-[#0b1220]"><Check className="mt-[3px] h-4 w-4 shrink-0 text-[#0167EA]" aria-hidden="true" />{typo(p)}</li>
                  ))}
                </ul>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <a href="/register" onClick={() => noterLaSuite(suite)} className={cn('inline-flex min-h-12 items-center justify-center rounded-xl bg-[#0167EA] px-6 text-[16px] font-medium text-white hover:bg-[#0154c4]', FOCUS)}>Créer mon compte</a>
                  <a href="/login" onClick={() => noterLaSuite(suite)} className={cn('inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 text-[16px] font-medium text-[#0b1220] shadow-[inset_0_0_0_1px_rgba(11,31,68,0.14)] hover:shadow-[inset_0_0_0_1px_rgba(11,31,68,0.28)]', FOCUS)}>{typo('J’ai déjà un compte')}</a>
                </div>
              </div>
            )}

            {/* À gauche, connecté : qui commande, et à quelle adresse va la facture. */}
            {compte && (
            <div className={CARTE}>
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#0b1220]">Facturation</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-6">
                <Champ label="Société" className="sm:col-span-6">
                  <input value={f.societe} onChange={(e) => poser({ societe: e.target.value })} autoComplete="organization" required minLength={2} maxLength={150} className={CHAMP} />
                </Champ>
                <Champ label="Adresse" className="sm:col-span-6">
                  <input value={f.adresse} onChange={(e) => poser({ adresse: e.target.value })} autoComplete="street-address" required minLength={3} maxLength={200} className={CHAMP} />
                </Champ>
                <Champ label="NPA" className="sm:col-span-2">
                  <input value={f.npa} onChange={(e) => poser({ npa: e.target.value })} autoComplete="postal-code" inputMode="numeric" required minLength={4} maxLength={10} className={CHAMP} />
                </Champ>
                <Champ label="Localité" className="sm:col-span-4">
                  <input value={f.localite} onChange={(e) => poser({ localite: e.target.value })} autoComplete="address-level2" required minLength={2} maxLength={100} className={CHAMP} />
                </Champ>
                <Champ label="Référence à porter sur la facture" facultatif className="sm:col-span-6">
                  <input value={f.referenceClient} onChange={(e) => poser({ referenceClient: e.target.value })} maxLength={100} className={CHAMP} />
                </Champ>
              </div>

              <h2 className="mt-9 text-[20px] font-semibold tracking-[-0.02em] text-[#0b1220]">Votre contact</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Champ label="Prénom et nom" className="sm:col-span-2">
                  <input value={f.nom} onChange={(e) => poser({ nom: e.target.value })} autoComplete="name" required minLength={2} maxLength={120} className={CHAMP} />
                </Champ>
                <Champ label="E-mail">
                  <input type="email" value={f.email} onChange={(e) => poser({ email: e.target.value })} autoComplete="email" required maxLength={200} className={CHAMP} />
                </Champ>
                <Champ label="Téléphone" facultatif>
                  <input type="tel" value={f.telephone} onChange={(e) => poser({ telephone: e.target.value })} autoComplete="tel" maxLength={40} className={CHAMP} />
                </Champ>
                <Champ label="Un mot pour nous" facultatif className="sm:col-span-2">
                  <textarea value={f.message} onChange={(e) => poser({ message: e.target.value })} rows={3} maxLength={2000} className={cn(CHAMP, 'resize-none py-2.5')} />
                </Champ>
              </div>
              <p className="mt-6 text-[13.5px] leading-snug text-[#8a93a3]">{typo(`Commande passée depuis le compte ${compte.email}.`)}</p>
            </div>
            )}

            {/* À droite : l'offre, la quantité, le prix, puis le bouton. Reste en vue sur grand écran. */}
            <div className={cn(CARTE, 'lg:sticky lg:top-[108px]')}>
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#0b1220]">Votre commande</h2>

              <div role="radiogroup" aria-label="Offre" className="mt-5 grid grid-cols-2 gap-2">
                {([['unite', 'À l’unité'], ['pro', 'Pro']] as [Offre, string][]).map(([o, nom]) => (
                  <button
                    key={o}
                    type="button"
                    role="radio"
                    aria-checked={offre === o}
                    onClick={() => choisirOffre(o)}
                    className={cn(
                      'min-h-11 rounded-xl px-3 text-[15px] font-medium transition-colors',
                      offre === o ? 'bg-[#0b1f44] text-white' : 'bg-white text-[#414b5c] shadow-[inset_0_0_0_1px_rgba(11,31,68,0.12)] hover:text-[#0b1220]',
                      FOCUS,
                    )}
                  >
                    {typo(nom)}
                  </button>
                ))}
              </div>

              <Quantite
                label={offre === 'pro' ? 'Diagnostics par mois' : 'Nombre de diagnostics'}
                valeur={quantite}
                max={max}
                onChange={setNombre}
              />
              {offre === 'pro' && quantite >= MAX_PRO && (
                <p className="mt-2 text-[13.5px] leading-snug text-[#5b6577]">
                  {typo(`Dès ${SEUIL_DEVIS} diagnostics par mois, l’offre est sur devis : `)}
                  <a href={CONTACT} className={cn('rounded-sm font-medium text-[#0167EA] hover:text-[#0154c4]', FOCUS)}>écrivez-nous</a>.
                </p>
              )}

              <dl aria-live="polite" className="mt-6 space-y-3 pt-5 shadow-[inset_0_1px_0_rgba(11,31,68,0.09)]">
                <Ligne label="Prix par diagnostic" valeur={francs(prix)} />
                {offre === 'pro' ? (
                  <>
                    <Ligne label="Par mois" valeur={francs(prix * quantite)} fort />
                    <Ligne label="Durée de l’abonnement" valeur={`${ENGAGEMENT_MOIS} mois`} />
                  </>
                ) : (
                  <Ligne label="Total" valeur={francs(prix * quantite)} fort />
                )}
              </dl>
              <p className="mt-3 text-[13px] leading-snug text-[#8a93a3]">{typo('Prix en francs suisses. La TVA applicable figure sur la facture.')}</p>

              {compte && (<>
              <label className="mt-6 flex items-start gap-3 text-[14.5px] leading-snug text-[#414b5c]">
                <input type="checkbox" checked={conditions} onChange={(e) => setConditions(e.target.checked)} required className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[#0167EA]" />
                <span>J’accepte les <a href="/cgv" target="_blank" rel="noopener" className={cn('rounded-sm font-medium text-[#0167EA] underline-offset-4 hover:underline', FOCUS)}>conditions de vente</a>.</span>
              </label>

              {erreur && <p role="alert" className="mt-4 rounded-xl bg-[#fdf2f2] px-4 py-3 text-[14.5px] leading-snug text-[#b83232]">{typo(erreur)}</p>}

              <button type="submit" disabled={enCours} className={cn('mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0167EA] px-5 text-[16px] font-medium text-white transition-colors hover:bg-[#0154c4] disabled:opacity-60', FOCUS)}>
                {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}Commander
              </button>
              <p className="mt-3 text-pretty text-center text-[13.5px] leading-snug text-[#5b6577]">{typo('Aucun paiement en ligne. Finalyn confirme votre commande par e-mail, avec la facture.')}</p>
              </>)}
              <p className={cn('text-center text-[13.5px]', compte ? 'mt-2' : 'mt-6')}>
                <a href="/#demo" className={cn('rounded-sm font-medium text-[#0167EA] hover:text-[#0154c4]', FOCUS)}>{typo('Voir Diagly d’abord : réserver une démo')}</a>
              </p>
            </div>
          </form>
        </Conteneur>
      </div>
    </Page>
  )
}

/** Ce qui est commandé, en une ligne. */
function libelle(offre: Offre, quantite: number): string {
  const diag = quantite > 1 ? 'diagnostics' : 'diagnostic'
  return offre === 'pro' ? `Abonnement Pro, ${quantite} ${diag} par mois` : `${quantite} ${diag} à l’unité`
}

/** Un champ et son libellé ; « facultatif » le dit à côté du libellé. */
function Champ({ label, facultatif, className, children }: { label: string; facultatif?: boolean; className?: string; children: ReactNode }) {
  return (
    <label className={cn('block', className)}>
      <span className="text-[14px] font-medium text-[#0b1220]">{typo(label)}{facultatif && <span className="font-normal text-[#8a93a3]"> (facultatif)</span>}</span>
      <span className="mt-1.5 block">{children}</span>
    </label>
  )
}

/** Une ligne du récapitulatif. */
function Ligne({ label, valeur, fort }: { label: string; valeur: string; fort?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-[14.5px] text-[#5b6577]">{typo(label)}</dt>
      <dd className={cn('tabular-nums text-[#0b1220]', fort ? 'text-[22px] font-medium tracking-[-0.02em]' : 'text-[15px] font-medium')}>{valeur}</dd>
    </div>
  )
}

/** Le nombre de diagnostics : moins, la valeur, plus. */
function Quantite({ label, valeur, max, onChange }: { label: string; valeur: number; max: number; onChange: (n: number) => void }) {
  const id = useId()
  const bouton = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#0b1220] shadow-[inset_0_0_0_1px_rgba(11,31,68,0.12)] transition-colors hover:shadow-[inset_0_0_0_1px_rgba(11,31,68,0.25)] disabled:opacity-40'
  return (
    <div className="mt-5">
      <label htmlFor={id} className="text-[14px] font-medium text-[#0b1220]">{typo(label)}</label>
      <div className="mt-1.5 flex items-center gap-2">
        <button type="button" aria-label="Un de moins" disabled={valeur <= 1} onClick={() => onChange(valeur - 1)} className={cn(bouton, FOCUS)}><Minus className="h-4 w-4" aria-hidden="true" /></button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          value={valeur}
          onChange={(e) => onChange(borner(Number(e.target.value), max))}
          className={cn(CHAMP, 'text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none')}
        />
        <button type="button" aria-label="Un de plus" disabled={valeur >= max} onClick={() => onChange(valeur + 1)} className={cn(bouton, FOCUS)}><Plus className="h-4 w-4" aria-hidden="true" /></button>
      </div>
    </div>
  )
}
