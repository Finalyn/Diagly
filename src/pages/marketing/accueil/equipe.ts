/**
 * Qui a fait Diagly et comment il est pensé : les données que partagent la
 * section des pros de l'accueil (sections/ParDesPros.tsx) et la page À propos
 * (PageAPropos.tsx).
 *
 * Rien n'est brodé : les partis pris reprennent ce que l'application fait et
 * que le reste du site décrit ; le texte d'une personne ne dit que ce qu'elle
 * a donné elle-même ; les dates viennent de l'histoire du projet. `photo` est
 * le chemin du portrait (carré) dans `public/` ; sans portrait, on montre les
 * initiales.
 */

export const PARTIS_PRIS: { titre: string; texte: string }[] = [
  { titre: 'Le terrain d’abord', texte: 'Le relevé suit le tour du bâtiment, ouvrage par ouvrage, et continue sans réseau.' },
  { titre: 'L’IA propose, vous décidez', texte: 'Rien de ce qu’elle lit sur un plan ou une photo n’entre dans les totaux avant votre validation.' },
  { titre: 'Les usages du bâtiment suisse', texte: 'Les codes CFC, les surfaces SIA 416, et des données hébergées en Suisse.' },
  { titre: 'Vos prix, votre en-tête', texte: 'Le chiffrage part de votre base de prix, et le rapport sort à votre logo.' },
]

export interface Personne {
  nom: string
  initiales: string
  /** Son rôle, à côté du nom. */
  role: string
  /** Quelques phrases simples : d'où elle vient, ce qu'elle fait dans Diagly. */
  texte: string
  linkedin: string
  /** Son adresse chez Diagly. */
  email: string
  photo?: string
}

export const EQUIPE: Personne[] = [
  {
    nom: 'Jack Guisolan',
    initiales: 'JG',
    role: 'Entrepreneur dans la tech et l’IA',
    // « Certificat fédéral de capacité » en toutes lettres : sur ce site, CFC désigne le code des frais de construction.
    texte: 'Jack a commencé comme dessinateur en bâtiment, avec un certificat fédéral de capacité. Il est ensuite passé au logiciel, puis à l’IA, et a fondé Finalyn. Diagly, c’est lui qui le développe : il y retrouve les plans de son premier métier.',
    linkedin: 'https://www.linkedin.com/in/jackguisolan/',
    email: 'jack@diagly.ch',
    photo: '/accueil/equipe/jack-guisolan.webp',
  },
  {
    nom: 'Chloé Campos',
    initiales: 'CC',
    role: 'Responsable chiffrage et soumission',
    texte: 'Chloé est responsable du chiffrage et des soumissions : chiffrer des travaux, elle le fait tous les jours. Pour Diagly, elle a monté la base de prix et les règles de chiffrage, et fait les premiers relevés sur le terrain.',
    linkedin: 'https://www.linkedin.com/in/chlo%C3%A9-c-a09943120/',
    email: 'chloe@diagly.ch',
    photo: '/accueil/equipe/chloe-campos.webp',
  },
]

/**
 * Diagly en quelques dates, pour la page À propos : les jalons du projet,
 * tels que les gardent l'historique du dépôt et les notes du mandat. Diagly
 * n'est pas encore en ligne : il est en phase de test fin 2026, la mise en
 * ligne est prévue en 2027 (précisé par Jack le 30 novembre 2026).
 */
export const DATES: { quand: string; quoi: string }[] = [
  { quand: 'Avril 2026', quoi: 'La première maquette de Diagly.' },
  { quand: 'Août 2026', quoi: 'Les premiers relevés sur le terrain, sur de vrais bâtiments.' },
  { quand: 'Septembre 2026', quoi: 'La base de prix est prête : 111 ouvrages, rangés par code CFC, avec leurs travaux et leur prix pour chaque état.' },
  { quand: 'Fin 2026', quoi: 'Diagly est en phase de test.' },
  { quand: '2027', quoi: 'La mise en ligne.' },
]
