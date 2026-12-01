/**
 * Les textes légaux du site : mentions légales, confidentialité, conditions
 * générales d'utilisation et conditions générales de vente. Une entrée par
 * document, que PageLegale.tsx met en page.
 *
 * RÉDIGÉS LE 30 NOVEMBRE 2026 À PARTIR DE CE QUE FAIT RÉELLEMENT L'APPLICATION
 * (hébergement, connexion, sous-traitants : relevés dans server/). Ce sont des
 * projets : à faire relire par un juriste avant la mise en ligne de 2027.
 * À compléter par Finalyn : la forme juridique et le numéro IDE une fois la
 * société inscrite, l'adresse postale, le prestataire d'envoi des e-mails, les
 * durées de conservation des sauvegardes et des réservations de démo, les
 * modalités de facturation (prix hors taxe ou toutes taxes comprises, rythme
 * de facturation, délai de paiement), ce que devient un abonnement à son terme
 * (renouvellement ou non), et le
 * droit d'usage commercial des images générées (l'offre gratuite de Magnific
 * ne le donne pas : passer à une offre payante ou changer d'images).
 *
 * Un bloc est un paragraphe (une chaîne) ou une liste (un tableau de chaînes).
 */

export interface DocumentLegal {
  /** La fin de son adresse : /mentions-legales, /confidentialite, /cgu, /cgv. */
  slug: string
  /** Son nom, dans le pied de page et le sommaire. */
  nom: string
  titre: string
  /** Une phrase, sous le titre. */
  texte: string
  sections: { titre: string; blocs: (string | string[])[] }[]
}

/** La date de la dernière mise à jour des trois documents. */
export const MISE_A_JOUR = '1er décembre 2026'

const EDITEUR = 'Finalyn (société en cours de constitution), à Rolle, canton de Vaud, Suisse'
const EMAIL = 'contact@diagly.ch'
const TELEPHONE = '+41 79 639 36 84'
const HEBERGEUR = 'Infomaniak Network SA, Rue Eugène-Marziano 25, 1227 Genève, Suisse'

export const MENTIONS: DocumentLegal = {
  slug: 'mentions-legales',
  nom: 'Mentions légales',
  titre: 'Mentions légales',
  texte: 'Qui édite Diagly, où il est hébergé, et ce que valent les informations du site.',
  sections: [
    {
      titre: 'Éditeur',
      blocs: [
        `Le site diagly.ch et l’application Diagly sont édités par ${EDITEUR}.`,
        ['Responsable de la publication : Finalyn', `Contact : ${EMAIL}`, `Support : support@diagly.ch, téléphone ${TELEPHONE}`, 'Site de l’éditeur : finalyn.ch'],
      ],
    },
    {
      titre: 'Hébergement',
      blocs: [`Le site, l’application et leurs données sont hébergés en Suisse par ${HEBERGEUR}.`],
    },
    {
      titre: 'Un service en phase de test',
      blocs: [
        'Diagly est un logiciel de diagnostic de bâtiment. Il est aujourd’hui en phase de test ; sa mise en ligne est prévue en 2027. Les fonctionnalités et les offres présentées sur le site peuvent évoluer d’ici là.',
      ],
    },
    {
      titre: 'Portée des estimations',
      blocs: [
        'Les coûts calculés par Diagly sont des estimations indicatives, à plus ou moins 15 %. Ils ne remplacent ni le devis d’une entreprise ni une expertise.',
        'L’étiquette énergétique affichée par Diagly est une estimation tirée du relevé. Ce n’est pas un certificat énergétique : seul un expert certifié en délivre un.',
      ],
    },
    {
      titre: 'Propriété intellectuelle',
      blocs: [
        'Les textes, l’identité graphique, le logo, les interfaces et le code du site et de l’application appartiennent à Finalyn, sauf mention contraire. Toute reproduction sans accord écrit est interdite.',
        'Les normes, classifications et marques citées, notamment CFC et SIA, appartiennent à leurs détenteurs respectifs.',
      ],
    },
    {
      titre: 'Crédits',
      blocs: [
        [
          'Police de caractères : Inter, sous licence SIL Open Font License, hébergée par Diagly (aucun appel à un service tiers).',
          'Icônes : Lucide, sous licence ISC.',
          'Cartes de l’application : fond de carte © CARTO, données © les contributeurs d’OpenStreetMap.',
          'Adresses et données des bâtiments : services de la Confédération suisse (geo.admin.ch, Office fédéral de topographie swisstopo, registres fédéraux).',
          'Images : les captures de l’application sont réelles, prises sur un dossier d’exemple. Les images d’immeubles sont des illustrations générées par intelligence artificielle, avec Magnific.',
          'Photos du blog : images du domaine public (licence CC0), issues de rawpixel et de StockSnap.',
        ],
      ],
    },
    {
      titre: 'Liens externes',
      blocs: ['Le site peut renvoyer vers des sites tiers. Finalyn n’a pas la main sur leur contenu ni sur leur façon de traiter les données.'],
    },
    {
      titre: 'Données personnelles',
      blocs: ['Le traitement des données personnelles est décrit dans la politique de confidentialité, et les mesures de protection dans la page Sécurité.'],
    },
    {
      titre: 'Droit applicable',
      blocs: ['Le site et son utilisation sont régis par le droit suisse. Le for est dans le canton de Vaud, sous réserve des fors impératifs prévus par la loi.'],
    },
  ],
}

export const CONFIDENTIALITE: DocumentLegal = {
  slug: 'confidentialite',
  nom: 'Confidentialité',
  titre: 'Politique de confidentialité',
  texte: 'Quelles données Diagly traite, pourquoi, où elles sont et comment vous gardez la main dessus.',
  sections: [
    {
      titre: 'Qui est responsable',
      blocs: [
        `Le responsable du traitement est ${EDITEUR}. Pour toute question : ${EMAIL}.`,
        'Cette politique couvre le site diagly.ch, l’application dans le navigateur et l’application iPhone et iPad. Elle suit la loi fédérale sur la protection des données (LPD) et, lorsqu’il s’applique, le règlement européen (RGPD).',
      ],
    },
    {
      titre: 'Les données que nous traitons',
      blocs: [
        [
          'Votre compte : adresse e-mail, prénom, nom, bureau, téléphone, rôle et préférences. Votre mot de passe n’est pas conservé en clair, seulement son empreinte. Si vous vous connectez avec Google ou Apple, l’identifiant que ce service nous transmet.',
          'Vos dossiers : l’adresse et les caractéristiques des bâtiments, les plans, les photos, les relevés, les coûts et les rapports, ainsi que les coordonnées des interlocuteurs du bâtiment que vous saisissez et les e-mails de visite envoyés depuis le dossier.',
          'Une réservation de démo : nom, adresse e-mail, bureau, téléphone, message et créneau choisi.',
          'Le support : vos messages et les captures que vous joignez.',
          'Des données techniques : adresse IP, date et requête dans les journaux du serveur, date de votre dernière visite, et l’identifiant de l’appareil ou du navigateur si vous activez les notifications.',
          'Les clés d’API : le journal de leurs appels (date, adresse appelée, résultat, adresse IP).',
        ],
      ],
    },
    {
      titre: 'Pourquoi nous les traitons',
      blocs: [
        [
          'Fournir le service : créer vos dossiers, calculer, produire vos rapports.',
          'Protéger les comptes : limiter les tentatives de connexion, détecter les abus.',
          'Vous répondre : démos, support, e-mails de service et notifications, que vous réglez dans vos paramètres.',
        ],
        'Nous ne faisons ni publicité ni profilage, et nous ne vendons aucune donnée.',
      ],
    },
    {
      titre: 'Les personnes citées dans vos dossiers',
      blocs: [
        'Vous décidez de ce que vous saisissez sur des tiers (propriétaires, gérances, locataires, concierges). Pour ces données, vous êtes responsable du traitement, et Diagly agit comme votre sous-traitant : nous ne les utilisons que pour faire fonctionner votre dossier.',
      ],
    },
    {
      titre: 'Où sont les données, et qui y accède',
      blocs: [
        [
          `Hébergement : ${HEBERGEUR}. L’application, la base de données et les fichiers y sont hébergés, en Suisse.`,
          'Intelligence artificielle : Anthropic (États-Unis), dont Diagly utilise les modèles Claude. Quand vous utilisez une fonction d’IA (lecture des plans, Guide IA sur une photo, assistant, import d’un document), le contenu concerné lui est transmis pour analyse : textes du dossier, plans ou photos. Ce traitement a lieu hors de Suisse. Sans ces fonctions, rien ne lui est transmis.',
          'Connexion avec Google ou Apple : seulement si vous choisissez ce mode de connexion.',
          'Notifications : Apple pour l’application iPhone et iPad, le service de notification de votre navigateur pour le web.',
          'Carte et adresses : le fond de carte est chargé auprès de CARTO, et la recherche d’adresse interroge le service de la Confédération (geo.admin.ch). Ces services reçoivent votre adresse IP et la requête.',
          'E-mails : ils partent par notre prestataire de messagerie.',
          'Démos : le rendez-vous est inscrit dans l’agenda de Finalyn.',
        ],
      ],
    },
    {
      titre: 'Cookies et stockage sur votre appareil',
      blocs: [
        'Diagly n’utilise aucun cookie publicitaire ni outil de mesure d’audience, et ne charge aucun script d’un tiers.',
        [
          'Votre session est gardée dans le stockage de votre navigateur, pour que vous restiez connecté.',
          'Un cookie technique de quelques minutes sert pendant une connexion avec Google ou Apple, puis disparaît.',
          'Pour le relevé hors connexion, le dossier que vous préparez est gardé sur votre appareil, puis envoyé au retour du réseau.',
        ],
      ],
    },
    {
      titre: 'Les liens de partage',
      blocs: [
        'Le lien de partage d’un rapport s’ouvre sans compte, en lecture seule, pour toute personne qui le détient. Vous le révoquez quand vous voulez depuis le dossier.',
        'Les fichiers de plans s’ouvrent par des liens signés, délivrés aux seuls utilisateurs connectés, et qui expirent au bout de 30 jours.',
      ],
    },
    {
      titre: 'Combien de temps',
      blocs: [
        'Vos données sont conservées tant que votre compte existe. Vous supprimez votre compte vous-même, depuis l’application : vos dossiers, relevés, photos et plans partent avec lui. Si vous êtes membre d’une équipe, les dossiers créés pour elle lui restent.',
        'Les sauvegardes de l’hébergeur sont remplacées au fil de leur rotation. Les réservations de démo sont gardées le temps du suivi de la démo.',
      ],
    },
    {
      titre: 'Vos droits',
      blocs: [
        'Vous pouvez demander l’accès à vos données, leur rectification, leur effacement ou leur remise, et vous opposer à un traitement. Les exports Excel, CSV et JSON vous permettent déjà de récupérer vos diagnostics.',
        `Écrivez à ${EMAIL} : nous répondons dans les 30 jours. Vous pouvez aussi vous adresser au Préposé fédéral à la protection des données et à la transparence (PFPDT) ou, dans l’Union européenne, à l’autorité de votre pays.`,
      ],
    },
    {
      titre: 'Modifications',
      blocs: ['Cette politique peut évoluer avec le service. La date de mise à jour figure en haut de la page ; un changement important vous est annoncé par e-mail ou dans l’application.'],
    },
  ],
}

export const CGU: DocumentLegal = {
  slug: 'cgu',
  nom: 'Conditions d’utilisation',
  titre: 'Conditions générales d’utilisation',
  texte: 'Les règles d’utilisation de Diagly : votre compte, vos contenus, les offres et les limites du service.',
  sections: [
    {
      titre: 'Objet',
      blocs: [
        `Ces conditions règlent l’utilisation de Diagly, logiciel de diagnostic de bâtiment édité par ${EDITEUR}. Créer un compte, c’est les accepter.`,
      ],
    },
    {
      titre: 'Un service en phase de test',
      blocs: [
        'Diagly est en phase de test ; sa mise en ligne est prévue en 2027. Pendant cette phase, le service peut changer, s’interrompre ou comporter des erreurs. Nous vous demandons de vérifier ses résultats avant de les utiliser.',
      ],
    },
    {
      titre: 'Votre compte',
      blocs: [
        [
          'Vous donnez des informations exactes et vous les tenez à jour.',
          'Vos identifiants sont personnels : un accès par personne. Nous recommandons d’activer la double authentification.',
          'Vous nous prévenez sans attendre si vous pensez que votre compte a été utilisé par quelqu’un d’autre.',
        ],
      ],
    },
    {
      titre: 'Offres et prix',
      blocs: [
        'Diagly se paie au diagnostic, à l’unité, ou par abonnement avec des diagnostics compris chaque mois ; l’offre Entreprise est sur devis. Les offres et leurs prix sont ceux de la page Offres au moment de la commande.',
        'La commande, les prix, la facturation et la durée des abonnements sont réglés par les conditions générales de vente.',
      ],
    },
    {
      titre: 'Vos contenus',
      blocs: [
        'Les plans, photos, relevés, prix et rapports que vous déposez ou produisez restent à vous. Vous nous autorisez seulement à les traiter pour faire fonctionner le service.',
        'Vous garantissez avoir le droit de déposer ces contenus, et vous informez les personnes dont vous saisissez les coordonnées.',
      ],
    },
    {
      titre: 'L’intelligence artificielle',
      blocs: [
        'Les fonctions d’IA proposent : des métrés lus sur les plans, un état d’après une photo, une réponse de l’assistant. Rien n’entre dans les totaux sans votre validation, et vous restez responsable de ce que vous validez.',
        'Ces fonctions transmettent le contenu concerné à un prestataire d’IA situé hors de Suisse, comme le décrit la politique de confidentialité.',
      ],
    },
    {
      titre: 'Portée des résultats',
      blocs: [
        [
          'Les coûts sont des estimations indicatives, à plus ou moins 15 % : ils ne remplacent ni le devis d’une entreprise ni une expertise.',
          'L’étiquette énergétique est indicative. Ce n’est pas un certificat énergétique.',
          'Les données proposées à partir d’une adresse viennent des registres fédéraux : ce sont des estimations, à vérifier.',
        ],
      ],
    },
    {
      titre: 'Usage du service',
      blocs: [
        'Vous utilisez Diagly pour vos diagnostics et vos dossiers. Vous ne cherchez pas à contourner ses protections, à accéder aux données d’un autre bureau, à surcharger le service ni à en revendre l’accès.',
      ],
    },
    {
      titre: 'L’annuaire des prestataires',
      blocs: [
        'Diagly met en relation avec des prestataires ajoutés à son annuaire après vérification. Le contrat que vous concluez avec l’un d’eux ne concerne que vous et lui : Finalyn n’y est pas partie.',
      ],
    },
    {
      titre: 'Disponibilité',
      blocs: [
        'Nous faisons de notre mieux pour que Diagly soit disponible, sans le garantir : une maintenance ou un incident peut l’interrompre. La base est sauvegardée par l’hébergeur ; nous vous recommandons d’exporter régulièrement vos rapports et vos données.',
      ],
    },
    {
      titre: 'Propriété de Diagly',
      blocs: [
        'Le logiciel, ses interfaces, sa marque et sa documentation appartiennent à Finalyn. Ces conditions vous donnent un droit d’utilisation, pour la durée de votre compte, et rien de plus.',
      ],
    },
    {
      titre: 'Responsabilité',
      blocs: [
        'Vous restez responsable de vos diagnostics, des chiffres que vous remettez à vos clients et des décisions qui en découlent.',
        'Dans les limites admises par la loi, la responsabilité de Finalyn est exclue en cas de faute légère, ainsi que pour les dommages indirects, le manque à gagner et la perte de données.',
      ],
    },
    {
      titre: 'Durée et fin',
      blocs: [
        'Vous pouvez supprimer votre compte à tout moment, depuis l’application ; pensez à exporter vos données avant. Un abonnement en cours reste dû jusqu’à son terme.',
        'Nous pouvons suspendre ou fermer un compte qui ne respecte pas ces conditions, après vous avoir prévenu, sauf urgence.',
      ],
    },
    {
      titre: 'Modifications',
      blocs: ['Ces conditions peuvent évoluer. Nous vous annonçons un changement important par e-mail ou dans l’application, avant qu’il ne s’applique.'],
    },
    {
      titre: 'Droit applicable',
      blocs: ['Ces conditions sont régies par le droit suisse. Le for est dans le canton de Vaud, sous réserve des fors impératifs prévus par la loi.'],
    },
  ],
}

export const CGV: DocumentLegal = {
  slug: 'cgv',
  nom: 'Conditions de vente',
  titre: 'Conditions générales de vente',
  texte: 'Comment se commandent et se paient les offres Diagly : prix, facturation, durée et fin d’un abonnement.',
  sections: [
    {
      titre: 'Champ d’application',
      blocs: [
        `Ces conditions s’appliquent à toute commande d’une offre Diagly auprès de ${EDITEUR}. Elles complètent les conditions générales d’utilisation, qui règlent l’usage du service.`,
      ],
    },
    {
      titre: 'Les offres',
      blocs: [
        [
          'À l’unité : vous payez chaque diagnostic, sans abonnement.',
          'L’abonnement : vous choisissez un nombre de diagnostics par mois, le prix du diagnostic baisse avec ce nombre, et une heure de formation est comprise la première année.',
          'Entreprise : une offre sur devis, pour dix diagnostics et plus par mois, un parc immobilier ou plusieurs équipes.',
        ],
        'Le contenu et le prix de chaque offre sont ceux de la page Offres au jour de la commande.',
      ],
    },
    {
      titre: 'Commande',
      blocs: [
        'La commande se passe en ligne, depuis la page Offres, ou directement auprès de Finalyn. Aucun paiement n’est demandé en ligne. Elle est conclue quand Finalyn la confirme par écrit.',
        'Une offre sur devis vous engage une fois le devis accepté par écrit.',
      ],
    },
    {
      titre: 'Prix',
      blocs: [
        'Les prix sont indiqués en francs suisses. La TVA applicable figure sur l’offre et sur la facture.',
        'Un changement de prix ne s’applique pas à un abonnement en cours : il vous est annoncé avant son terme.',
      ],
    },
    {
      titre: 'Facturation et paiement',
      blocs: [
        'Les diagnostics à l’unité, l’abonnement et les diagnostics en plus de ceux qu’il comprend sont facturés par Finalyn, au rythme prévu à la commande. Les factures sont envoyées par e-mail, avec une QR-facture, et se règlent par virement dans le délai qu’elles indiquent.',
        'En cas de retard, nous vous envoyons un rappel. Sans règlement après ce rappel, l’accès au service peut être suspendu jusqu’au paiement.',
      ],
    },
    {
      titre: 'Durée d’un abonnement',
      blocs: [
        'Un abonnement se souscrit pour 12 mois. Ce qu’il devient à son terme (reconduction ou arrêt) est précisé à la commande.',
      ],
    },
    {
      titre: 'Démo',
      blocs: [
        'La démo est offerte et ne vous engage à rien.',
      ],
    },
    {
      titre: 'Fin du contrat',
      blocs: [
        'L’offre à l’unité ne comporte aucun engagement. Un abonnement reste dû jusqu’à son terme, y compris si vous supprimez votre compte avant.',
        'Chacune des parties peut mettre fin au contrat sans délai si l’autre manque gravement à ses obligations et n’y remédie pas après en avoir été avertie.',
      ],
    },
    {
      titre: 'Responsabilité et données',
      blocs: [
        'La portée des résultats de Diagly et les limites de responsabilité sont celles des conditions générales d’utilisation. Le traitement des données est décrit dans la politique de confidentialité.',
      ],
    },
    {
      titre: 'Droit applicable',
      blocs: ['Ces conditions sont régies par le droit suisse. Le for est dans le canton de Vaud, sous réserve des fors impératifs prévus par la loi.'],
    },
  ],
}

export const DOCUMENTS_LEGAUX: DocumentLegal[] = [MENTIONS, CONFIDENTIALITE, CGU, CGV]
