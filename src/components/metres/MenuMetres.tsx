/**
 * Un menu déroulant simple pour l'outil Métrés : un bouton, et sous lui une
 * liste d'actions. Il range ce qui encombrait les barres (exporter, relancer
 * une feuille, annoter, régler l'affichage) sans le retirer.
 *
 * Se ferme au clic dehors, sur Échap, et après chaque action.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

export interface ActionDeMenu {
  libelle: string
  icone?: ReactNode
  /** Une précision sous le libellé. */
  detail?: string
  onClick: () => void
  desactive?: boolean
  /** Action à part (supprimer) : en rouge, après un séparateur. */
  danger?: boolean
}

export function MenuMetres({ declencheur, titre, actions, aligne = 'droite', className, contenu, discret }: {
  /** Le contenu du bouton : une icône, un libellé, ou les deux. */
  declencheur: ReactNode
  titre: string
  actions?: ActionDeMenu[]
  /** Un contenu libre à la place des actions (des réglages). */
  contenu?: ReactNode
  aligne?: 'gauche' | 'droite'
  className?: string
  /** Une icône sans bordure, pour une carte ou une barre d'outils. */
  discret?: boolean
}) {
  const [ouvert, setOuvert] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ouvert) return
    const dehors = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false) }
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('mousedown', dehors)
    document.addEventListener('keydown', echap)
    return () => { document.removeEventListener('mousedown', dehors); document.removeEventListener('keydown', echap) }
  }, [ouvert])
  const normales = (actions ?? []).filter((a) => !a.danger)
  const dangers = (actions ?? []).filter((a) => a.danger)
  const ligne = (a: ActionDeMenu) => (
    <button
      key={a.libelle}
      disabled={a.desactive}
      onClick={() => { setOuvert(false); a.onClick() }}
      className={cn('flex w-full items-start gap-2.5 px-3 py-2 text-left text-sm transition-colors disabled:opacity-40 pointer-coarse:min-h-11',
        a.danger ? 'text-red-700 hover:bg-red-50' : 'hover:bg-muted/70')}
    >
      {a.icone && <span className="mt-0.5 shrink-0 text-muted-foreground">{a.icone}</span>}
      <span className="min-w-0">
        <span className="block">{a.libelle}</span>
        {a.detail && <span className="block text-xs text-muted-foreground">{a.detail}</span>}
      </span>
    </button>
  )
  return (
    <div ref={ref} className={cn('relative shrink-0', className)}>
      <button
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-haspopup="menu"
        title={titre}
        aria-label={titre}
        className={cn(discret
          ? 'flex items-center justify-center rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:p-[15px]'
          : 'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-medium transition-colors hover:bg-muted pointer-coarse:min-h-11',
          ouvert && 'bg-muted text-foreground')}
      >
        {declencheur}
      </button>
      {ouvert && (
        <div role="menu" className={cn('absolute top-full z-[80] mt-1.5 min-w-56 rounded-xl border bg-popover py-1 shadow-lg', aligne === 'droite' ? 'right-0' : 'left-0')}>
          {contenu ?? (
            <>
              {normales.map(ligne)}
              {dangers.length > 0 && <div className="my-1 border-t" />}
              {dangers.map(ligne)}
            </>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Une bulle posée en position fixe contre son ancre, hors de tout conteneur
 * qui défile : le rail d'outils et la barre du bas rognent ce qui dépasse.
 * Se ferme au clic dehors et sur Échap.
 */
export function BulleFixe({ ouverte, ancre, placement, onFermer, children }: {
  ouverte: boolean
  ancre: HTMLElement | null
  /** À droite de l'ancre (le rail d'outils) ou au-dessus (la barre du bas). */
  placement: 'droite' | 'haut'
  onFermer: () => void
  children: ReactNode
}) {
  const boite = useRef<HTMLDivElement>(null)
  // La place se lit à l'ouverture, contre l'ancre telle qu'elle est à l'écran.
  const r = ouverte && ancre ? ancre.getBoundingClientRect() : null
  const pos = !r ? null : placement === 'droite'
    ? { left: r.right + 8, top: r.top }
    : { left: r.left, bottom: window.innerHeight - r.top + 8 }
  useEffect(() => {
    if (!ouverte) return
    const dehors = (e: MouseEvent) => {
      const t = e.target as Node
      if (ancre?.contains(t) || boite.current?.contains(t)) return
      onFermer()
    }
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer() }
    document.addEventListener('mousedown', dehors)
    document.addEventListener('keydown', echap)
    return () => { document.removeEventListener('mousedown', dehors); document.removeEventListener('keydown', echap) }
  }, [ouverte, ancre, onFermer])
  if (!ouverte || !pos) return null
  return createPortal(
    <div ref={boite} role="dialog" style={{ position: 'fixed', ...pos }} className="z-[90] rounded-xl border bg-popover p-1.5 text-sm shadow-lg">
      {children}
    </div>,
    document.body,
  )
}
