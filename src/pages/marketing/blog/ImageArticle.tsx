import { cn } from '@/lib/utils'
import type { Article } from './articles'

/**
 * La photo d'un article (public/blog/), en 16:10, en deux largeurs. Elle
 * remplit son cadre : c'est le parent qui donne les proportions et les coins.
 * `sizes` dit au navigateur la largeur affichée, pour qu'il prenne le bon fichier.
 */
export function ImageArticle({ article: a, sizes, priorite, className }: {
  article: Article
  sizes: string
  /** L'image du haut de la page : chargée tout de suite. */
  priorite?: boolean
  className?: string
}) {
  const base = `/blog/${a.image.nom}`
  return (
    <img
      src={`${base}-1024.webp`}
      srcSet={`${base}-640.webp 640w, ${base}-1024.webp 1024w`}
      sizes={sizes}
      alt={a.image.alt}
      width={1024}
      height={640}
      loading={priorite ? 'eager' : 'lazy'}
      fetchPriority={priorite ? 'high' : undefined}
      decoding="async"
      className={cn('block h-full w-full object-cover', className)}
    />
  )
}
