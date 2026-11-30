import { useId, useState } from 'react'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CONTACT, QUESTIONS } from '../contenu'
import { Apparition, Conteneur, FOCUS } from '../ui'
import { typo } from '../typo'
import { tr } from '../../i18n'

/**
 * Les questions fréquentes : le titre à gauche et de quoi nous écrire à
 * droite, puis les questions sur deux colonnes, chacune dans une barre grise
 * aux coins arrondis. La réponse se déplie dans sa barre.
 *
 * Une seule réponse à la fois : en ouvrir une referme l'autre. Aucune place
 * n'est réservée sous la liste (elle laissait un grand vide) : ouvrir une
 * réponse pousse la suite de la page de sa hauteur, et c'est voulu (Jack, le
 * 30 novembre 2026). Les deux colonnes sont alignées en haut : seule la
 * colonne de la question ouverte s'allonge.
 *
 * Chaque question est un bouton dans un titre, qui dit s'il est ouvert et
 * quelle réponse il commande. Toutes sont fermées à l'arrivée.
 */

type Question = { q: string; r: string; i: number }

export function Questions() {
  const [ouverte, setOuverte] = useState<number | null>(null)
  const base = useId()
  // Deux colonnes : la première moitié des questions à gauche, la seconde à droite.
  const moitie = Math.ceil(QUESTIONS.length / 2)
  const colonnes: Question[][] = [QUESTIONS.slice(0, moitie).map((q, i) => ({ ...q, i })), QUESTIONS.slice(moitie).map((q, i) => ({ ...q, i: i + moitie }))]

  return (
    <section id="faq" aria-labelledby="titre-faq" className="scroll-mt-24 bg-white pt-10 sm:pt-14">
      <Conteneur aligne>
        <Apparition className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 id="titre-faq" className="text-[clamp(1.625rem,3vw,2.25rem)] font-medium leading-[1.15] tracking-[-0.035em] text-[#0b1220]">{tr('Questions fréquentes')}
          </h2>
          <p className="text-[15.5px] leading-[1.6] text-[#5b6577] sm:pb-1">{tr('Une autre question\u00a0? ')}<a href={CONTACT} className={cn('font-medium text-[#0167EA] underline-offset-4 hover:underline', FOCUS)}>{tr('Écrivez-nous')}</a>.
          </p>
        </Apparition>

        <div className="mt-8 grid gap-x-5 gap-y-2.5 lg:mt-10 lg:grid-cols-2 lg:items-start">
          {colonnes.map((colonne, c) => (
            <div key={c} className="grid content-start gap-2.5">
              {colonne.map((item) => {
                const active = ouverte === item.i
                const idQ = `${base}-q${item.i}`
                const idR = `${base}-r${item.i}`
                return (
                  <div key={item.q} className={cn('rounded-2xl transition-colors', active ? 'bg-[#eef0f3]' : 'bg-[#f3f4f6] hover:bg-[#eef0f3]')}>
                    <h3 className="m-0">
                      <button
                        type="button"
                        id={idQ}
                        aria-expanded={active}
                        aria-controls={idR}
                        onClick={() => setOuverte(active ? null : item.i)}
                        className={cn('flex min-h-14 w-full items-center justify-between gap-5 rounded-2xl px-5 py-4 text-left text-[16px] font-medium leading-snug text-[#0b1220]', FOCUS)}
                      >
                        {typo(item.q)}
                        <Plus className={cn('h-[18px] w-[18px] shrink-0 text-[#5b6577] transition-transform duration-200', active && 'rotate-45 text-[#0167EA]')} aria-hidden="true" />
                      </button>
                    </h3>
                    <div id={idR} role="region" aria-labelledby={idQ} hidden={!active}>
                      <p className="px-5 pb-5 text-pretty text-[15px] leading-[1.55] text-[#414b5c]">{typo(item.r)}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </Conteneur>
    </section>
  )
}
