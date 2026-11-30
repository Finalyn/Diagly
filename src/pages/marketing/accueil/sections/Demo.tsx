import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, CalendarCheck, X } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { CONTACT, PREMIER_DIAGNOSTIC_OFFERT } from '../contenu'
import { Apparition, Conteneur, FOCUS } from '../ui'
import { typo } from '../typo'
import { CalendrierDemo } from '../CalendrierDemo'
import { creneauLisible, type Creneau, type JourLibre } from '../creneaux'
import { tr } from '../../i18n'

/**
 * Réserver une démo : la proposition du site.
 *
 * Un bloc bleu uni aux coins arrondis, de la largeur de la barre du haut,
 * sans dégradé ni motif, au même format que l'appel final (« Prenez un
 * immeuble que vous connaissez ») : à gauche le titre, une phrase et le
 * pratique (la durée, le lieu, les jours) ; à droite, la carte blanche de
 * réservation. Sur téléphone, la carte passe sous le texte. Elle ne montre
 * d'abord que le calendrier (CalendrierDemo), sur deux semaines : le jour,
 * puis l'heure. L'heure choisie, une fenêtre demande les coordonnées et réserve.
 * Les jours et les heures sont les vrais créneaux libres (du lundi au
 * vendredi, de 8 h à 18 h, hors agenda de l'hôte) : réserver inscrit la démo
 * dans l'agenda de Finalyn et envoie la confirmation par e-mail, avec
 * l'invitation pour l'agenda du visiteur. Rien ne passe par un service tiers.
 */


type Etat =
  | { type: 'chargement' }
  | { type: 'indisponible' }
  | { type: 'pret'; jours: JourLibre[]; duree: number; mail: boolean }

export function Demo() {
  const [etat, setEtat] = useState<Etat>({ type: 'chargement' })
  const [jour, setJour] = useState<string | null>(null)
  const [creneau, setCreneau] = useState<Creneau | null>(null)
  const [nom, setNom] = useState('')
  const [email, setEmail] = useState('')
  const [bureau, setBureau] = useState('')
  const [telephone, setTelephone] = useState('')
  const [message, setMessage] = useState('')
  // Le piège à robots : invisible, personne ne le remplit.
  const [site, setSite] = useState('')
  const [envoi, setEnvoi] = useState(false)
  // L'erreur de la fenêtre, et l'avis de la carte (le créneau qui vient d'être pris).
  const [erreur, setErreur] = useState<string | null>(null)
  const [avis, setAvis] = useState<string | null>(null)
  const [reservee, setReservee] = useState<{ quand: string; jeton?: string; email: string; mail: boolean } | null>(null)
  const fenetre = useRef<HTMLDialogElement>(null)
  const premierChamp = useRef<HTMLInputElement>(null)

  const charger = () => api.demo.creneaux()
    .then((r) => setEtat({ type: 'pret', jours: r.jours, duree: r.duree, mail: r.mail !== false }))
    .catch(() => setEtat({ type: 'indisponible' }))
  useEffect(() => { void charger() }, [])
  // Si la section part fenêtre ouverte, la page retrouve son défilement.
  useEffect(() => () => { document.documentElement.style.overflow = '' }, [])

  // La page ne défile pas sous la fenêtre ouverte.
  const ouvrir = (c: Creneau) => {
    setCreneau(c)
    setErreur(null)
    setAvis(null)
    document.documentElement.style.overflow = 'hidden'
    fenetre.current?.showModal()
    premierChamp.current?.focus()
  }
  const fermer = () => fenetre.current?.close()

  const pret = creneau?.heure && nom.trim().length >= 2 && /\S+@\S+\.\S+/.test(email)

  const envoyer = async (e: FormEvent) => {
    e.preventDefault()
    if (!pret || !creneau || envoi) return
    setEnvoi(true)
    setErreur(null)
    try {
      const r = await api.demo.reserver({
        date: creneau.date, heure: creneau.heure, nom: nom.trim(), email: email.trim(),
        bureau: bureau.trim() || undefined, telephone: telephone.trim() || undefined, message: message.trim() || undefined, site,
      })
      setReservee({ quand: creneauLisible(creneau), jeton: r.jeton, email: email.trim(), mail: r.mail !== false })
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Le créneau est parti : retour au calendrier, rechargé, avec un mot sur la carte.
        fermer()
        setAvis(tr('Ce créneau vient d’être pris. Choisissez-en un autre.'))
        setCreneau(null)
        void charger()
      } else {
        setErreur(tr('La réservation n’a pas abouti. Réessayez dans un instant, ou écrivez-nous.'))
      }
    } finally {
      setEnvoi(false)
    }
  }

  const champ = cn('min-h-11 w-full rounded-xl border border-black/[0.1] bg-white px-3.5 text-[15px] text-[#0b1220] placeholder:text-[#9aa1ab] focus:border-[#0167EA] focus:outline-none focus:ring-2 focus:ring-[#0167EA]/20')
  const duree = etat.type === 'pret' ? etat.duree : 30

  return (
    <section id="demo" aria-labelledby="titre-demo" className="scroll-mt-24 bg-white py-8 sm:py-10">
      <Conteneur aligne>
        {/* Le bleu tient dans un bloc aux coins arrondis, de la largeur de la barre du haut : pas une bande d'un bord à l'autre de l'écran. */}
        <Apparition className="grid overflow-hidden rounded-[28px] bg-[#0167EA] text-white sm:rounded-[32px] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.82fr)] lg:items-center">
          {/* À gauche : ce qu'on fait ici, ce qu'on y gagne, et le pratique. */}
          <div className="px-6 pb-2 pt-10 sm:px-10 sm:pt-14 lg:pb-14">
            <h2 id="titre-demo" className="text-[clamp(1.625rem,3vw,2.25rem)] font-medium leading-[1.15] tracking-[-0.035em]">
              <span className="block">{tr('Réservez une démo.')}</span>
              <span className="block text-white/75">{typo(PREMIER_DIAGNOSTIC_OFFERT ? 'Le premier diagnostic est offert.' : 'Elle est offerte.')}</span>
            </h2>
            <p className="mt-4 max-w-[30rem] text-pretty text-[16.5px] leading-[1.6] text-white/80">
              {typo('Nous vous montrons Diagly sur un bâtiment et répondons à vos questions.')}
            </p>
            {/* Le pratique : trois mots, l'un sous l'autre. */}
            <ul className="mt-7 space-y-2 text-[15px] font-medium text-white/90">
              {[`${duree} minutes`, 'En visioconférence', 'Du lundi au vendredi, dès 8 h'].map((v) => (
                <li key={v} className="flex items-center gap-3">
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-white/60" />
                  {typo(v)}
                </li>
              ))}
            </ul>
          </div>

          {/* À droite : la carte blanche du calendrier. */}
          <div className="p-4 text-[#0b1220] sm:p-6 lg:py-8 lg:pl-0 lg:pr-8">
            <div className="rounded-[20px] bg-white p-5 sm:p-6">
              {reservee ? (
                <Confirmation {...reservee} />
              ) : etat.type === 'chargement' ? (
                <div className="flex min-h-[17rem] items-center justify-center gap-2 text-[14px] text-[#6b7280]">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{tr('Chargement des disponibilités…')}
                </div>
              ) : etat.type === 'indisponible' || etat.jours.length === 0 ? (
                <div className="flex min-h-[17rem] flex-col items-center justify-center px-4 text-center">
                  <p className="text-[16px] font-semibold">{etat.type === 'indisponible' ? tr('Les disponibilités ne se chargent pas') : tr('Aucun créneau libre ces prochaines semaines')}</p>
                  <p className="mt-2 max-w-[22rem] text-[14px] leading-relaxed text-[#6b7280]">{typo('Écrivez-nous : nous vous proposons un rendez-vous par retour d’e-mail.')}</p>
                  <a href={`${CONTACT}?subject=${encodeURIComponent('Démo Diagly')}`} className={cn('mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0167EA] px-6 text-[15px] font-medium text-white hover:bg-[#0154c4]', FOCUS)}>{tr('Écrire pour une démo')}
                  </a>
                </div>
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[16px] font-medium tracking-[-0.01em]">{tr('Choisissez un jour')}</p>
                    <p className="text-[13px] text-[#6b7280]">{tr('Heure suisse')}</p>
                  </div>
                  {avis && <p role="alert" className="mt-4 rounded-xl bg-[#fdf2f2] px-3.5 py-2.5 text-[13.5px] text-[#b83232]">{avis}</p>}
                  <div className="mt-5">
                    <CalendrierDemo
                      jours={etat.jours}
                      jour={jour}
                      onJour={(d) => { setJour(d); setAvis(null) }}
                      onHeure={(h) => jour && ouvrir({ date: jour, heure: h })}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </Apparition>
      </Conteneur>

      {/* Les coordonnées, une fois l'heure choisie. Un clic hors de la fenêtre la ferme. */}
      <dialog
        ref={fenetre}
        aria-labelledby="titre-coordonnees"
        onClose={() => { document.documentElement.style.overflow = '' }}
        onClick={(e) => { if (e.target === e.currentTarget) fermer() }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,34rem)] overflow-y-auto overscroll-contain rounded-[24px] bg-white p-0 text-[#0b1220] shadow-[0_40px_80px_-30px_rgba(4,20,60,0.6)] transition duration-200 backdrop:bg-[#0b1220]/45 backdrop:backdrop-blur-[2px] starting:open:translate-y-3 starting:open:opacity-0"
      >
        <div className="p-6 sm:p-8">
          {reservee ? (
            <>
              <Confirmation {...reservee} />
              <button type="button" onClick={fermer} className={cn('mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-black/[0.1] text-[15px] font-medium hover:border-[#0167EA]/40', FOCUS)}>{tr('Fermer')}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[13.5px] text-[#6b7280]">{tr('Votre démo de {duree} minutes', { duree })}</p>
                  <p id="titre-coordonnees" className="mt-1 text-[20px] font-semibold leading-snug tracking-[-0.02em]">{creneau ? creneauLisible(creneau) : ''}</p>
                  <button type="button" onClick={fermer} className={cn('mt-1 text-[13.5px] font-medium text-[#0167EA] hover:underline', FOCUS)}>{tr('Changer de créneau')}
                  </button>
                </div>
                <button type="button" onClick={fermer} aria-label={tr('Fermer')} className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#6b7280] hover:bg-black/[0.05] hover:text-[#0b1220]', FOCUS)}>
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={(e) => void envoyer(e)} className="mt-6 border-t border-black/[0.06] pt-6">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-[13px] font-medium text-[#4b5563]">{tr('Nom')}</span>
                    <input ref={premierChamp} value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" required className={cn(champ, 'mt-1.5')} />
                  </label>
                  <label className="block">
                    <span className="text-[13px] font-medium text-[#4b5563]">{tr('E-mail')}</span>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required className={cn(champ, 'mt-1.5')} />
                  </label>
                  <label className="block">
                    <span className="text-[13px] font-medium text-[#4b5563]">{tr('Bureau ')}<span className="font-normal text-[#9aa1ab]">{tr('(facultatif)')}</span></span>
                    <input value={bureau} onChange={(e) => setBureau(e.target.value)} autoComplete="organization" className={cn(champ, 'mt-1.5')} />
                  </label>
                  <label className="block">
                    <span className="text-[13px] font-medium text-[#4b5563]">{tr('Téléphone ')}<span className="font-normal text-[#9aa1ab]">{tr('(facultatif)')}</span></span>
                    <input type="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} autoComplete="tel" className={cn(champ, 'mt-1.5')} />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-[13px] font-medium text-[#4b5563]">{tr('Ce que vous aimeriez voir ')}<span className="font-normal text-[#9aa1ab]">{tr('(facultatif)')}</span></span>
                    <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2} className={cn(champ, 'mt-1.5 resize-none py-2.5')} />
                  </label>
                  <label className="sr-only" aria-hidden="true">{tr('Site web')}
                    <input tabIndex={-1} autoComplete="off" value={site} onChange={(e) => setSite(e.target.value)} />
                  </label>
                </div>

                {erreur && <p role="alert" className="mt-4 rounded-xl bg-[#fdf2f2] px-3.5 py-2.5 text-[13.5px] text-[#b83232]">{erreur}</p>}

                <button
                  type="submit"
                  disabled={!pret || envoi}
                  className={cn('mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0167EA] px-6 text-[15.5px] font-medium text-white transition-colors hover:bg-[#0154c4] disabled:cursor-not-allowed disabled:bg-[#b9cdea]', FOCUS)}
                >
                  {envoi ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}{tr('Réserver la démo')}
                </button>
                {etat.type === 'pret' && etat.mail && (
                  <p className="mt-3 text-center text-[12.5px] text-[#8a8f98]">
                    {typo('La confirmation vous arrive par e-mail, avec l’invitation pour votre agenda.')}
                  </p>
                )}
              </form>
            </>
          )}
        </div>
      </dialog>
    </section>
  )
}

/** Ce que voit le visiteur une fois la démo réservée. */
function Confirmation({ quand, jeton, email, mail }: { quand: string; jeton?: string; email: string; mail: boolean }) {
  return (
    <div role="status" className="flex min-h-[17rem] flex-col items-center justify-center px-2 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#e7f0ff] text-[#0167EA]">
        <CalendarCheck className="h-7 w-7" aria-hidden="true" />
      </span>
      <p className="mt-5 text-[22px] font-semibold tracking-[-0.02em]">{tr('C’est réservé')}</p>
      <p className="mt-2 text-[16px] font-medium text-[#0b1220]">{quand}</p>
      <p className="mt-3 max-w-[24rem] text-pretty text-[14px] leading-relaxed text-[#6b7280]">
        {mail
          ? tr('La confirmation vient de partir à {email}, avec l’invitation pour votre agenda. À très bientôt.', { email })
          : typo('Gardez cette page ou le lien ci-dessous : il permet de déplacer ou d’annuler le rendez-vous. À très bientôt.')}
      </p>
      {jeton && (
        <Link to={`/demo/${jeton}`} className={cn('mt-5 text-[14px] font-medium text-[#0167EA] hover:underline', FOCUS)}>{tr('Déplacer ou annuler')}
        </Link>
      )}
    </div>
  )
}
