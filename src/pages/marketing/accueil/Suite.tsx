import { useAncre, useFinDuPrerendu } from './ancre'
import { ParDesPros } from './sections/ParDesPros'
import { Atouts } from './sections/Atouts'
import { Demo } from './sections/Demo'
import { Questions } from './sections/Questions'
import { AppelFinal, PiedDePage } from './sections/Fin'

/**
 * Tout ce qui suit le héros, chargé à part : le haut de la page s'affiche
 * sans attendre ces maquettes, qui arrivent pendant qu'on lit le titre.
 *
 * Sous le héros (le titre, l'animation de l'app), un bloc de couleur alterne
 * avec une section sur blanc, pour que deux blocs ne se touchent pas : les
 * principales fonctionnalités (bloc gris), qui a fait Diagly et comment il est
 * pensé (blanc), la réservation d'une démo (bloc bleu), que visent tous les
 * boutons « Réserver une démo » du site, les questions (blanc), puis l'appel
 * final (bloc bleu nuit) et le pied de page. La réservation d'une démo n'existe
 * que sur cette page. Ni tarifs ni blog ici : les offres ont leur page, le blog
 * sert au référencement.
 * Le détail de chaque outil vit sur la page Fonctionnalités
 * (PageFonctionnalites.tsx).
 */
export function Sections() {
  // Arrivé par une adresse avec ancre (/#faq), le navigateur a cherché la
  // section avant qu'elle existe : on y va une fois la suite affichée.
  useAncre()
  // La suite est là : le HTML pré-rendu peut laisser la place à la page vivante.
  useFinDuPrerendu()

  return (
    <>
      <Atouts />
      <ParDesPros />
      <Demo />
      <Questions />
      <AppelFinal demoIci />
    </>
  )
}

export { PiedDePage }
