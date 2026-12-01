/**
 * Le contenu du site public qui n'est pas de la mise en page : la
 * navigation, les tarifs et les questions fréquentes.
 *
 * Les tarifs sont des engagements commerciaux, pas du texte de vitrine : ils
 * vivent ici, en un seul endroit, et les sections les lisent. Le modèle du
 * 20 octobre 2026 : le diagnostic à l'unité, deux abonnements qui comprennent
 * des diagnostics chaque mois et facturent les suivants moins cher, et une
 * offre Entreprise sur devis. La démo est offerte, et elle seule : le premier
 * diagnostic offert, annoncé un jour (30 novembre 2026), a été retiré le lendemain
 * à la demande de Jack. Ne pas le réécrire.
 *
 * Depuis le 4 novembre 2026, les tarifs ne sont plus sur le site : ni section
 * sur l'accueil, ni montant dans la FAQ ou les données pour les moteurs. Le
 * tarif est présenté pendant la démo. Les montants restent notés ici. La page
 * Offres (PageOffres.tsx, 30 novembre 2026) est la seule à les afficher.
 */

import { cheminFonction } from './fonctions'

/** Un outil de Diagly dans le menu déroulant « Fonctionnalités ». */
export interface OutilNav {
  href: string
  label: string
  /** Ce qu'il fait, en quelques mots. */
  detail: string
}

/**
 * Le menu déroulant « Fonctionnalités » : chaque entrée mène à la page de sa
 * fonctionnalité (fonctions.ts), dans l'ordre d'un dossier (le créer, le relever, le chiffrer, le
 * remettre), puis ce qui entoure le dossier. Deux colonnes : garder un nombre
 * pair d'entrées.
 */
export const OUTILS_NAV: OutilNav[] = [
  { href: cheminFonction('demarrer'), label: 'Création du dossier', detail: 'Plans, adresse ou document' },
  { href: cheminFonction('metres'), label: 'Métrés par l’IA', detail: 'Vos plans, lus et mesurés' },
  { href: cheminFonction('quantites'), label: 'Plan et tableau', detail: 'Les quantités, étage par étage' },
  { href: cheminFonction('visite'), label: 'Organisation de la visite', detail: 'Contacts, rendez-vous, e-mails prêts' },
  { href: cheminFonction('releve'), label: 'Relevé guidé', detail: 'Le tour du bâtiment en 7 étapes' },
  { href: cheminFonction('base'), label: 'Base de prix CFC', detail: 'Vos prix, par ouvrage et par état' },
  { href: cheminFonction('chiffrage'), label: 'Chiffrage CFC', detail: 'Le coût, ouvrage par ouvrage' },
  { href: cheminFonction('variantes'), label: 'Variantes de rénovation', detail: 'Plusieurs solutions, leur écart' },
  { href: cheminFonction('energie'), label: 'Estimation énergétique', detail: 'Une étiquette indicative, de A à G' },
  { href: cheminFonction('rapports'), label: 'Rapports', detail: 'À l’en-tête de votre bureau' },
  { href: cheminFonction('assistant'), label: 'Assistant Diagly', detail: 'Vos dossiers, en questions' },
  { href: cheminFonction('prestataires'), label: 'Prestataires', detail: 'À qui confier la suite' },
  { href: cheminFonction('integrations'), label: 'Exports et intégrations', detail: 'Excel, API et webhooks' },
  { href: cheminFonction('app'), label: 'App iPhone et iPad', detail: 'Sur le terrain, même sans réseau' },
]

/**
 * Le menu du haut, le même sur toutes les pages du site (LienSite, ui.tsx) :
 * trois entrées. Fonctionnalités ouvre la liste des outils (OUTILS_NAV) ;
 * Offres et À propos mènent à leur page. Le blog et les questions
 * fréquentes n'y figurent pas : le pied de page y mène.
 */
export const NAV: { href: string; label: string; outils?: OutilNav[] }[] = [
  { href: '/fonctionnalites', label: 'Fonctionnalités', outils: OUTILS_NAV },
  { href: '/offres', label: 'Offres' },
  { href: '/a-propos', label: 'À propos' },
]

/** Le prix d'un diagnostic acheté à l'unité, en CHF. */
export const PRIX_DIAGNOSTIC = 300

/** Un abonnement : un prix par mois, des diagnostics compris, les suivants à prix réduit. */
export interface Abonnement {
  nom: string
  /** CHF par mois. */
  prixMois: number
  /** Diagnostics compris chaque mois. */
  inclus: number
  /** CHF par diagnostic au-delà de ceux compris. */
  prixSuivant: number
}

/**
 * L'abonnement présenté sur le site. Il s'appelait « Plus » ; depuis le 30 novembre 2026, c'est lui qu'on
 * appelle « Pro » (la constante garde son nom dans le code).
 */
export const PLUS: Abonnement = { nom: 'Pro', prixMois: 890, inclus: 5, prixSuivant: 180 }
/**
 * L'ancien abonnement « Pro », pour les gros volumes : il n'est plus présenté (OFFRE_PRO_AFFICHEE) et son
 * nom est provisoire, puisque « Pro » désigne maintenant l'autre. À renommer s'il revient.
 */
export const PRO: Abonnement = { nom: 'Pro 20', prixMois: 2490, inclus: 20, prixSuivant: 120 }

/**
 * L'offre Pro est-elle présentée sur le site ? Faux depuis le 30 novembre
 * 2026 : la page Offres montre À l'unité, Pro (l'ancien Plus, recommandé) et
 * Entreprise, et la FAQ ne cite plus l'ancien Pro. Ses montants restent ci-dessus ; remettre vrai la
 * fait revenir partout.
 */
export const OFFRE_PRO_AFFICHEE = false

/**
 * L'abonnement Pro, à prix dégressif (demande de Jack du 30 novembre 2026) :
 * il remplace l'ancien Pro à diagnostics compris (PLUS, ci-dessus, qui ne sert
 * plus qu'à son nom). Le prix d'un diagnostic baisse avec le nombre de
 * diagnostics par mois : le rang 0 vaut pour 1 par mois, le rang 1 pour 2, etc.
 * À partir de SEUIL_DEVIS diagnostics par mois, l'offre est sur devis.
 *
 * SEUL LE PREMIER PALIER (280 CHF POUR 1 PAR MOIS) A ÉTÉ DONNÉ PAR JACK. Les
 * suivants sont une proposition, à valider ou à remplacer avant toute mise en
 * ligne : 25 CHF de moins par diagnostic jusqu'à 5 par mois (180 CHF, le
 * niveau de l'ancien Pro, 890 CHF pour 5), puis 5 CHF de moins jusqu'à 9.
 */
export const PRIX_ABONNEMENT = [280, 255, 230, 205, 180, 175, 170, 165, 160]
export const SEUIL_DEVIS = PRIX_ABONNEMENT.length + 1

/** La durée d'engagement d'un abonnement, en mois : il se souscrit pour un an. */
export const ENGAGEMENT_MOIS = 12

export const CONTACT = 'mailto:contact@diagly.ch'

/**
 * Le support : son adresse et son téléphone, le même numéro que celui de
 * Finalyn (donnés par Jack le 30 novembre 2026). Le téléphone tel qu'on
 * l'écrit, et tel qu'un téléphone le compose.
 */
export const SUPPORT = 'mailto:support@diagly.ch'
export const TELEPHONE = '+41 79 639 36 84'
export const APPELER = 'tel:+41796393684'

/**
 * Devenir partenaire : un e-mail déjà préparé. L'annuaire est tenu par
 * l'équipe, qui ajoute chaque partenaire elle-même après vérification.
 */
export const DEVENIR_PARTENAIRE = `${CONTACT}?subject=${encodeURIComponent('Devenir partenaire Diagly')}&body=${encodeURIComponent(
  'Bonjour,\n\nNous aimerions figurer dans l’annuaire des partenaires Diagly.\n\nEntreprise :\nMétier :\nCantons :\nSite web :\nTéléphone :\n\nMerci et à bientôt,',
)}`

/**
 * Les questions qu'un diagnostiqueur pose avant d'essayer. Chaque réponse
 * décrit ce que l'application fait aujourd'hui, rien de plus.
 */
export const QUESTIONS: { q: string; r: string }[] = [
  {
    q: 'L’IA peut-elle se tromper sur un métré ?',
    r: 'Oui, comme toute lecture automatique. C’est pourquoi rien de ce qu’elle dessine n’entre dans les totaux avant votre validation. Chaque forme proposée porte son niveau de confiance et ce que disent les cotes, et l’échelle de chaque feuille est contrôlée sur une cote avant d’être posée.',
  },
  {
    q: 'Quels plans puis-je déposer ?',
    r: 'Des PDF, vectoriels ou scannés, et des images PNG, JPEG ou WebP, jusqu’à 30 Mo par fichier. Un plan papier se photographie depuis Diagly : vous ajustez les quatre coins et il devient un plan à métrer.',
  },
  {
    q: 'Que valent les estimations de coûts ?',
    r: 'Ce sont des estimations indicatives, à plus ou moins 15 %, calculées avec les prix de votre propre base et les quantités du bâtiment. Elles servent à arbitrer et à budgéter. Elles ne remplacent ni le devis d’une entreprise ni une expertise.',
  },
  {
    q: 'Les codes CFC sont-ils respectés ?',
    r: 'Oui. Chaque ouvrage porte son code CFC, son unité et sa quantité, et le rapport comme les exports suivent cette structure.',
  },
  {
    q: 'Sur quels appareils fonctionne Diagly ?',
    r: 'Partout. L’app iPhone et iPad est faite pour le terrain : la navigation d’iOS, son scanner de documents, le relevé hors connexion. Sur Mac et PC, Diagly s’installe comme une application. Et sans rien installer, il fonctionne dans le navigateur.',
  },
  {
    q: 'Et sans réseau, au sous-sol ?',
    r: 'Les relevés se font hors ligne : ils restent sur l’appareil et partent dès que le réseau revient. Préparez le dossier pour le terrain avant la visite pour l’avoir sous la main.',
  },
  {
    q: 'Où sont hébergées mes données ?',
    r: 'En Suisse, chez Infomaniak. Quand vous lancez une analyse par l’IA (photo, plan, document ou question à l’assistant), les éléments concernés sont envoyés à notre fournisseur d’IA, Anthropic, aux États-Unis, pour y être analysés ; vos dossiers restent stockés en Suisse. Le Guide IA des photos peut être réglé sur « Sans guide ».',
  },
  {
    q: 'Puis-je exporter mes données ?',
    r: 'Oui. Les données d’un diagnostic sortent en Excel, CSV ou JSON, les métrés en Excel, les rapports en PDF. Une API en lecture et des webhooks relient Diagly à vos propres outils.',
  },
  {
    q: 'Diagly peut-il m’aider à trouver des mandats ?',
    r: 'C’est l’une de ses meilleures utilisations. Proposé à un propriétaire, une régie ou une PPE, le diagnostic montre l’état du bâtiment et les travaux à prévoir, chiffrés par code CFC : c’est le point de départ naturel du mandat de rénovation, que vous le meniez vous-même ou avec des partenaires de l’annuaire Diagly.',
  },
  {
    q: 'Comment devenir partenaire ?',
    r: 'Écrivez-nous à contact@diagly.ch avec votre métier, vos cantons et vos coordonnées. L’annuaire est tenu par l’équipe Diagly : nous vous y ajoutons après vérification, et le titre d’expert CECB® est contrôlé sur la liste officielle. Les utilisateurs de Diagly vous contactent ensuite depuis leur dossier : leur demande vous arrive par e-mail, avec le résumé du bâtiment et le lien du rapport s’ils les joignent.',
  },
  {
    q: 'Combien coûte Diagly ?',
    r: `Vous payez au diagnostic, à l’unité, ou vous prenez l’abonnement ${PLUS.nom} : le prix du diagnostic y baisse avec le nombre de diagnostics que vous faites par mois. L’abonnement se souscrit pour un an et comprend une heure de formation la première année. À partir de ${SEUIL_DEVIS} diagnostics par mois, pour un parc immobilier ou plusieurs équipes, l’offre Entreprise est sur devis. Le détail est sur la page Offres, et la démo est offerte.`,
  },
  {
    q: 'Comment commander Diagly ?',
    r: 'Depuis la page Offres : vous choisissez l’offre, vous remplissez un court formulaire, et Finalyn confirme votre commande par e-mail, avec la facture et sa QR-facture. Aucun paiement en ligne. Vous pouvez créer votre compte tout de suite.',
  },
  {
    q: 'Puis-je voir Diagly avant d’acheter ?',
    r: 'Oui. Réservez une démo : nous vous montrons l’outil sur un bâtiment et répondons à vos questions. Elle est offerte.',
  },
]

/**
 * L'adresse de Diagly sur l'App Store. Vide tant que l'app n'y est pas
 * publiée : le badge s'affiche alors sans mener nulle part, plutôt que vers
 * une page qui n'existe pas.
 */
export const LIEN_APP_STORE = ''

/**
 * L'animation du héros : Diagly sur ordinateur, 37 s, muette, en 16:10 comme
 * son cadre. Une souris suit un dossier : les quatre façons de le créer, les
 * métrés lus par l'IA, le relevé (étape, ouvrage, état), le chiffrage, les
 * variantes, le rapport. Elle part de l'accueil de l'app et y revient :
 * public/accueil/app-accueil.webp, l'image fixe du cadre, en est la première
 * image. Vide, le cadre montre sa place (« La vidéo arrive bientôt »), sans
 * lecteur.
 *
 * Elle est montée dans le projet diagly-film (ordi.html), à partir de captures
 * de l'app locale, puis réduite pour le web :
 *   ffmpeg -i sortie/diagly-ordi-1920x1200.mp4 -an -c:v libx264 -preset veryslow -crf 28
 *     -pix_fmt yuv420p -movflags +faststart public/accueil/diagly-ordi.mp4
 *
 * Sans voix off : essayée le 30 novembre 2026 (synthèse), puis retirée. Une
 * version sonore se monterait dans diagly-film avec outils/voix.mjs.
 *
 * Le film « parcours » du 3 novembre 2026 (48 s, avec titres, iPad et iPhone,
 * public/accueil/diagly-presentation.mp4) n'est pas publié.
 */
export const VIDEO_PRESENTATION = '/accueil/diagly-ordi.mp4'

/**
 * Vrai quand la vidéo a une voix off : le cadre montre alors le bouton qui coupe
 * le son. L'animation est muette.
 */
export const VIDEO_A_DU_SON = false
