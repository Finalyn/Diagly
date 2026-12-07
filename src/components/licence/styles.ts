/**
 * Le bouton plein, en bleu Diagly : l'action principale d'un écran.
 *
 * Le bouton par défaut de l'application est en verre blanc, et son fond tient à
 * une règle `supports-[backdrop-filter]` qu'un simple `bg-…` ne remplace pas :
 * sans la reprendre ici, le texte blanc se retrouvait sur un fond blanc. Même
 * écriture que le bouton de la page de connexion.
 */
export const BOUTON_PLEIN =
  'border-transparent bg-[#0167EA] text-white shadow-none backdrop-blur-none hover:border-transparent hover:bg-[#0154c4] supports-[backdrop-filter]:bg-[#0167EA] supports-[backdrop-filter]:hover:bg-[#0154c4]'
