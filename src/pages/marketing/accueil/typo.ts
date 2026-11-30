import { langue, tr } from '../i18n'

/**
 * Le texte tel qu'il s'affiche : traduit dans la langue de la page (i18n),
 * puis, en français, avec les espaces insécables de la typographie française,
 * avant les deux-points, le point-virgule, les points d'exclamation et
 * d'interrogation, et à l'intérieur des guillemets. Sans elles, un « ? » ou
 * un « : » part seul en début de ligne dès que la colonne se resserre.
 */
export function typo<T>(t: T): T {
  if (typeof t !== 'string') return t
  const s = tr(t)
  if (langue() !== 'fr') return s as T
  return s.replace(/ ([:;!?»])/g, ' $1').replace(/« /g, '« ') as T
}
