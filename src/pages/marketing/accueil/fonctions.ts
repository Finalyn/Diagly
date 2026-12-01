/**
 * Les fonctionnalités de Diagly : une entrée par outil, rangées en groupes
 * (GROUPES, plus bas) qui reprennent les rubriques de l'application :
 * Bâtiment, Métrés, Relevé, Analyse, Documents, puis ce qui sert tout le
 * bureau. Chacune a sa page (/fonctionnalites/<slug>), sa carte sur la page
 * principale (/fonctionnalites) et sa ligne dans le sommaire.
 *
 * Rien n'est brodé : chaque phrase décrit ce que l'application fait
 * aujourd'hui, avec les mots qu'elle affiche.
 *
 * `id` est l'ancienne ancre de la page unique (/fonctionnalites#metres) : la
 * page principale renvoie encore ces adresses vers la bonne page. C'est aussi
 * la clé du visuel (sections/Fonctionnalites.tsx).
 */
export interface Fonction {
  id: string
  /** La fin de l'adresse de sa page. */
  slug: string
  /** Son nom, dans le sommaire, le menu et le fil d'Ariane. */
  nom: string
  /** Le grand titre de sa page. */
  titre: string
  /** Deux lignes : ce que fait l'outil. */
  texte: string
  /** Trois points à retenir, cochés. */
  coches: string[]
  /** Le détail : quelques points, un titre court et une ou deux phrases. */
  details: { titre: string; texte: string }[]
}

const LISTE: Fonction[] = [
  {
    id: 'demarrer',
    slug: 'creation-du-dossier',
    nom: 'Création du dossier',
    titre: 'Partez de ce que vous avez.',
    texte: 'Des plans, une adresse, un document ou un certificat énergétique : Diagly pré-remplit le dossier, et vous relisez avant de créer.',
    coches: ['Quatre façons de commencer', 'Les fichiers lus par l’assistant Diagly', 'Vous relisez tout avant de créer'],
    details: [
      { titre: 'Des plans', texte: 'Les plans d’architecte à l’échelle, étages, façades et coupe, en PDF ou en photos. L’IA y lit les mesures du bâtiment : périmètre, emprise, étages, hauteur d’étage, vitrages. Les plans sont rangés dans le dossier.' },
      { titre: 'Une adresse', texte: 'Saisissez l’adresse : les registres fédéraux proposent l’année, les surfaces et les étages. Ce sont des estimations, que vous vérifiez ou remplacez par vos propres valeurs.' },
      { titre: 'Un document', texte: 'Un ancien rapport, un relevé Excel, un état des lieux Word ou PDF. Le bâtiment et les éléments décrits sont repris, avec leur état, pour être vérifiés sur place.' },
      { titre: 'Un certificat énergétique', texte: 'Le certificat énergétique cantonal du bâtiment, en PDF. Diagly reprend le bâtiment, son étiquette énergétique et les éléments visés par les mesures recommandées.' },
    ],
  },
  {
    id: 'metres',
    slug: 'metres-ia',
    nom: 'Métrés par l’IA',
    titre: 'L’IA tire les métrés de vos plans.',
    texte: 'Déposez les plans du bâtiment : l’IA lit chaque feuille comme un métreur, et vous ne validez que ce qui est juste.',
    coches: ['L’échelle vérifiée sur une cote', 'Les pièces, façades et fenêtres dessinées', 'Rien ne compte avant votre validation'],
    details: [
      { titre: 'L’échelle d’abord', texte: 'L’échelle de chaque feuille est contrôlée sur une cote avant d’être posée.' },
      { titre: 'Des formes à valider', texte: 'L’IA dessine les pièces, les façades, les fenêtres et les portes. Chaque forme proposée porte son niveau de confiance et ce que disent les cotes. Rien n’entre dans les totaux avant votre validation.' },
      { titre: 'Vos outils pour corriger', texte: 'Étalonner, tracer une zone, mesurer, compter, découper : vous reprenez la main sur chaque feuille.' },
      { titre: 'Tous vos plans', texte: 'Des PDF vectoriels ou scannés, des images PNG, JPEG ou WebP, jusqu’à 30 Mo par fichier. Un plan papier se photographie depuis Diagly : vous ajustez les quatre coins.' },
    ],
  },
  {
    id: 'quantites',
    slug: 'plan-et-tableau',
    nom: 'Plan et tableau',
    titre: 'Les quantités, en plan ou en tableau.',
    texte: 'Chaque forme validée s’additionne, étage par étage. Le plan et le tableau montrent les mêmes métrés.',
    coches: ['Les étages types multipliés', 'Les surfaces SIA 416', 'L’export Excel en un clic'],
    details: [
      { titre: 'Trois vues, les mêmes métrés', texte: 'Le plan, le tableau et le bâtiment monté en 3D à partir des formes validées montrent les mêmes quantités.' },
      { titre: 'Les étages types', texte: 'Un étage type se dessine une fois et se compte autant de fois qu’il y a d’étages.' },
      { titre: 'Rangées par classification', texte: 'Pièces, surfaces SIA 416, façades, fenêtres, portes, dalles et emprise, éléments comptés : chaque quantité est rangée dans sa classification, que vous affichez ou masquez sur le plan.' },
      { titre: 'Vers le dossier et vers Excel', texte: 'Les quantités validées se reportent au dossier, où elles servent au chiffrage, et s’exportent en Excel.' },
    ],
  },
  {
    id: 'presentation',
    slug: 'presentation',
    nom: 'Présentation 16:9',
    titre: 'Vos métrés, prêts à projeter.',
    texte: 'Un bouton fait de vos métrés une présentation 16:9, à montrer en réunion ou à envoyer en PDF.',
    coches: ['Chaque élément repéré sur son plan', 'Le total par niveau', 'À l’écran ou en PDF'],
    details: [
      { titre: 'Un bouton', texte: 'Depuis les métrés, « Présentation » fait de vos plans et de vos quantités une suite de pages 16:9.' },
      { titre: 'Chaque élément sur son plan', texte: 'Les portes, les fenêtres, les pièces : chaque élément est repéré sur son plan, avec son total par niveau.' },
      { titre: 'À l’écran ou en PDF', texte: 'Vous la projetez en réunion, ou vous l’envoyez en PDF.' },
    ],
  },
  {
    id: 'visite',
    slug: 'organisation-de-la-visite',
    nom: 'Organisation de la visite',
    titre: 'La visite se prépare dans le dossier.',
    texte: 'Les interlocuteurs du bâtiment, le rendez-vous qui part dans le calendrier, les documents, les accès et le matériel à prévoir, et les e-mails de chaque étape, déjà rédigés.',
    coches: ['Cinq étapes, des interlocuteurs à la visite', 'Un e-mail pré-rempli à chaque étape', 'Le rendez-vous dans votre calendrier'],
    details: [
      { titre: 'Cinq étapes, dans l’ordre', texte: 'Interlocuteurs, prise de contact, rendez-vous, occupants prévenus, visite : la page montre où vous en êtes.' },
      { titre: 'Les interlocuteurs', texte: 'Gérance, propriétaire, concierge, locataire, entreprise : les personnes à qui écrire pour ce bâtiment sont réunies dans le dossier, avec leur e-mail et leur téléphone.' },
      { titre: 'Le rendez-vous', texte: 'La date, l’heure, la durée, le lieu et qui ouvre les locaux. Il s’inscrit dans votre calendrier, avec un rappel, et devient la date de visite du diagnostic.' },
      { titre: 'Un e-mail par étape', texte: 'Demande de visite, proposition de créneaux, demande de documents, confirmation, avis aux locataires, rappel, remerciements : chaque e-mail est pré-rempli avec le dossier. Vous le relisez et l’ajustez avant de l’envoyer.' },
      { titre: 'Ce qu’il faut prévoir', texte: 'Trois listes à cocher : les documents à obtenir de la gérance ou du propriétaire, les locaux à rendre accessibles, le matériel à emporter. Les documents non reçus sont rappelés dans les e-mails.' },
      { titre: 'L’historique', texte: 'Tout ce qui est parti pour ce dossier reste dans son historique.' },
    ],
  },
  {
    id: 'releve',
    slug: 'releve-guide',
    nom: 'Relevé guidé',
    titre: 'Sur place, l’iPad vous guide.',
    texte: 'Le tour du bâtiment, ouvrage par ouvrage : une photo, l’état constaté, puis « Suivant ».',
    coches: ['Le Guide IA vérifie chaque photo', 'Les travaux suivent l’état choisi', 'Même sans réseau, au sous-sol'],
    details: [
      { titre: 'Le tour du bâtiment en 7 étapes', texte: 'Façade, cage d’escalier, structure, locaux techniques, appartements, aménagements extérieurs, autres : on commence dehors, on entre, on monte, puis on redescend.' },
      { titre: 'Un état par ouvrage', texte: 'Dans chaque étape, vous touchez l’ouvrage que vous avez devant vous et choisissez son état : très bon, bon, moyen ou mauvais. Les travaux qui vont avec s’affichent aussitôt.' },
      { titre: 'L’année et les photos', texte: 'L’année de pose est comparée à la durée de vie de référence de l’ouvrage. Les photos prises sur place restent attachées à l’ouvrage.' },
      { titre: 'Le Guide IA, quand vous le voulez', texte: 'Il analyse la photo et propose un état. Vous le réglez sur « Toujours », « À la demande » ou « Sans guide ».' },
    ],
  },
  {
    id: 'hors-ligne',
    slug: 'hors-connexion',
    nom: 'Hors connexion',
    titre: 'Pas de réseau ? Pas de problème.',
    texte: 'Au sous-sol ou dans une cave, le relevé continue. Tout reste sur l’appareil et part dès que le réseau revient.',
    coches: ['« Préparer pour le terrain » met le dossier sur l’appareil', 'Les relevés et les photos gardés sur place', 'L’envoi se fait tout seul au retour du réseau'],
    details: [
      { titre: 'Avant la visite', texte: '« Préparer pour le terrain » met le dossier sur l’appareil : vous l’avez sous la main, même sans réseau.' },
      { titre: 'Pendant la visite', texte: 'Les relevés et les photos restent sur l’appareil. Le relevé continue comme avec du réseau.' },
      { titre: 'Au retour du réseau', texte: 'L’envoi se fait tout seul, dès que le réseau revient.' },
    ],
  },
  {
    id: 'photos',
    slug: 'photos-du-dossier',
    nom: 'Photos du dossier',
    titre: 'Toutes les photos du relevé, au même endroit.',
    texte: 'Toutes les photos du relevé réunies au même endroit. Vous choisissez celle de la page de garde, et l’ensemble se télécharge en une archive.',
    coches: ['Rangées par ouvrage, avec son état', 'Un signet pour la page de garde', 'Toutes les photos en une archive ZIP'],
    details: [
      { titre: 'Rangées par ouvrage', texte: 'Chaque photo est rangée sous l’ouvrage qu’elle montre, avec son code CFC et l’état constaté.' },
      { titre: 'La page de garde', texte: 'Le signet d’une photo la met en page de garde des rapports.' },
      { titre: 'En grand', texte: 'Une photo s’ouvre en grand, et vous passez de l’une à l’autre.' },
      { titre: 'En une archive', texte: 'Depuis les rapports, toutes les photos du dossier se téléchargent en une archive ZIP.' },
      { titre: 'Le rapport photo', texte: 'Les photos font aussi un document à part : le rapport photo.' },
    ],
  },
  {
    id: 'base',
    slug: 'base-de-prix-cfc',
    nom: 'Base de prix CFC',
    titre: 'Votre base de prix CFC.',
    texte: 'Chaque ouvrage avec ses travaux et son prix pour chaque état. Commune au bureau : une correction profite à tous les devis.',
    coches: ['Rangée selon la nomenclature CFC', 'Un prix et des travaux par état', 'Chaque modification garde son auteur'],
    details: [
      { titre: 'Rangée par code CFC', texte: 'Chaque ouvrage porte son code CFC, son unité, ses travaux et son prix.' },
      { titre: 'Un prix par état', texte: 'Un même ouvrage n’appelle pas les mêmes travaux selon qu’il est moyen ou mauvais : la base tient un prix et des travaux pour chaque état.' },
      { titre: 'La base du bureau', texte: 'Elle est commune à tout le bureau : une correction profite à tous les devis, et chaque modification garde son auteur.' },
    ],
  },
  {
    id: 'chiffrage',
    slug: 'chiffrage-cfc',
    nom: 'Chiffrage CFC',
    titre: 'Le chiffrage se fait tout seul.',
    texte: 'Les quantités du bâtiment, multipliées par les prix de votre base. Chaque montant dit d’où il vient.',
    coches: ['Honoraires, réserve et TVA 8,1 % inclus', 'Des variantes comparées, avec leur écart', 'Une estimation à plus ou moins 15 %'],
    details: [
      { titre: 'Quantités fois prix', texte: 'Chaque ligne du devis vient d’un ouvrage relevé : sa quantité, multipliée par le prix de votre base pour l’état constaté.' },
      { titre: 'Un prix à vous', texte: 'Saisissez votre prix sur une ligne : elle et les totaux se recalculent. Vous revenez au prix de la base quand vous voulez.' },
      { titre: 'Les postes de chantier', texte: 'L’installation de chantier et l’échafaudage se comptent d’office, à partir des ouvrages qui les déclenchent.' },
      { titre: 'Honoraires, réserve et TVA', texte: 'La synthèse ajoute les honoraires, la réserve et la TVA à 8,1 %, avec les taux du dossier. Le résultat est une estimation à plus ou moins 15 %.' },
    ],
  },
  {
    id: 'variantes',
    slug: 'variantes-de-renovation',
    nom: 'Variantes de rénovation',
    titre: 'Plusieurs solutions, comparées au diagnostic.',
    texte: 'Isoler par l’intérieur plutôt que par l’extérieur, changer de chauffage : chaque variante repart du diagnostic, avec son montant et son écart. Un ouvrage corrigé une fois l’est partout.',
    coches: ['Chaque variante repart du diagnostic', 'Son total et son écart avec le diagnostic', 'À jour dès que le diagnostic change'],
    details: [
      { titre: 'Elle repart du diagnostic', texte: 'Une variante reprend tout le diagnostic et ne change que ce que vous désignez : l’ouvrage remplacé sort du total, la solution retenue prend sa place.' },
      { titre: 'L’écart, ligne par ligne', texte: 'Pour chaque arbitrage : ce qu’on remplace, ce qu’on retient, son montant et son écart. Un tableau compare les travaux, le total et l’écart de chaque scénario avec le diagnostic de base.' },
      { titre: 'Toujours à jour', texte: 'Corriger le diagnostic met à jour toutes les variantes d’un coup.' },
    ],
  },
  {
    id: 'energie',
    slug: 'estimation-energetique',
    nom: 'Estimation énergétique',
    titre: 'Une étiquette indicative, avant et après travaux.',
    texte: 'Une étiquette indicative de A à G, estimée à partir du relevé, avant et après travaux. Ce n’est pas un certificat énergétique : seul un expert certifié en délivre un.',
    coches: ['De A à G, aujourd’hui et après travaux', 'Les mesures proposées d’après le relevé', 'Le gain estimé, en kWh par an'],
    details: [
      { titre: 'À partir du relevé', texte: 'L’état énergétique de la toiture, des façades, des fenêtres, de la dalle sur sous-sol, de la ventilation et de la production de chaleur est repris du diagnostic.' },
      { titre: 'Les données du bâtiment', texte: 'L’année de construction, la catégorie, la surface de référence énergétique, l’agent énergétique du chauffage, l’eau chaude et le photovoltaïque installé.' },
      { titre: 'Les mesures proposées', texte: 'Isoler la toiture, les façades ou les fenêtres, remplacer la production de chaleur, poser du photovoltaïque : les mesures que le diagnostic justifie sont cochées d’office. Le résultat se recalcule à chaque changement.' },
      { titre: 'Aujourd’hui et après travaux', texte: 'Deux étiquettes, l’enveloppe et le global, chacune aujourd’hui et après travaux, avec le gain estimé et les kWh économisés par an. Le calcul s’affiche en détail.' },
      { titre: 'Une estimation, pas un certificat', texte: 'L’étiquette est indicative. Seul un expert certifié délivre un certificat énergétique ; si le bâtiment en a un, vous l’importez, et ses valeurs remplacent l’estimation.' },
    ],
  },
  {
    id: 'rapports',
    slug: 'rapports',
    nom: 'Rapports',
    titre: 'Le rapport, à votre en-tête.',
    texte: 'Le rapport se construit pendant la visite. Il sort à votre logo, prêt à remettre au client.',
    coches: ['À votre logo et votre couleur', 'En PDF, ou par lien au client', 'Les données en Excel, CSV ou JSON'],
    details: [
      { titre: 'Plusieurs documents, un seul relevé', texte: 'Le rapport complet, le devis, le rapport photo, l’étiquette énergétique, les plans de repérage et métrés : tous sortent du même dossier.' },
      { titre: 'À votre en-tête', texte: 'Votre logo et votre couleur se posent sur chaque document.' },
      { titre: 'Un contrôle avant l’envoi', texte: 'Diagly signale ce qui manque avant que le rapport parte, par exemple un ouvrage en mauvais état sans observation.' },
      { titre: 'En PDF, par lien, ou en données', texte: 'Le rapport se télécharge en PDF ou se partage par lien au client. Les données du diagnostic sortent en Excel, CSV ou JSON.' },
    ],
  },
  {
    id: 'prestataires',
    slug: 'prestataires',
    nom: 'Prestataires',
    titre: 'À qui confier la suite.',
    texte: 'Un annuaire pour confier la suite : architectes, experts en certificat énergétique, entreprises générales. Vous les contactez depuis le dossier, avec son résumé si vous le souhaitez.',
    coches: ['Un annuaire tenu et vérifié par Diagly', 'La demande part avec le dossier, si vous le voulez', 'Vos demandes suivies au même endroit'],
    details: [
      { titre: 'Un annuaire tenu par Diagly', texte: 'Architectes, experts en certificat énergétique, entreprises générales : chaque partenaire est ajouté par l’équipe Diagly, après vérification.' },
      { titre: 'Par besoin', texte: 'Un certificat énergétique, un projet de rénovation, des offres pour les travaux, des images du projet, un autre spécialiste : vous cherchez par ce qu’il vous faut.' },
      { titre: 'Ce que reçoit le prestataire', texte: 'Votre demande lui arrive par e-mail. Si vous le souhaitez, elle porte le résumé du bâtiment (adresse, type, année, éléments relevés, priorités, coût estimé) et le rapport en lecture seule.' },
      { titre: 'Vos demandes, suivies', texte: 'Chaque demande reste dans « Mes demandes », pour en suivre l’issue. La réponse du prestataire arrive directement dans votre messagerie.' },
      { titre: 'Des certifications contrôlées', texte: 'Une certification marquée d’un écusson a été contrôlée auprès de l’organisme qui la délivre.' },
      { titre: 'Des outils aussi', texte: 'Des services en ligne qui prolongent Diagly, avec une offre réservée à ses utilisateurs.' },
    ],
  },
  {
    id: 'assistant',
    slug: 'assistant',
    nom: 'Assistant Diagly',
    titre: 'Une question ? Demandez à l’assistant.',
    texte: 'Il lit les relevés et les coûts de vos dossiers, et répond avec vos chiffres.',
    coches: ['Plusieurs dossiers à la fois', 'Des réponses à toucher', 'Une API pour vos propres outils'],
    details: [
      { titre: 'Il connaît vos dossiers', texte: 'L’assistant lit les relevés et les coûts de vos dossiers, et répond avec vos chiffres.' },
      { titre: 'Plusieurs dossiers à la fois', texte: 'Une question peut porter sur plusieurs bâtiments, par exemple un budget pour une gérance.' },
      { titre: 'Dans vos propres outils', texte: 'Une API en lecture, des webhooks et un serveur MCP relient vos dossiers à vos outils.' },
    ],
  },
  {
    id: 'integrations',
    slug: 'exports-et-integrations',
    nom: 'Exports et intégrations',
    titre: 'Vos données sortent, et se branchent.',
    texte: 'Les données d’un diagnostic en Excel, CSV ou JSON, une API en lecture et des webhooks pour relier Diagly aux outils du bureau.',
    coches: ['Excel, CSV, JSON et PDF', 'Une API en lecture seule, documentée', 'Des webhooks signés et un serveur MCP'],
    details: [
      { titre: 'Les exports', texte: 'Les données d’un diagnostic sortent en Excel, CSV ou JSON, les métrés en Excel, les rapports en PDF.' },
      { titre: 'Une API en lecture', texte: 'Diagnostics, bâtiments, portefeuille : vos outils lisent les dossiers de votre compte par une API REST, décrite en OpenAPI. Toutes les routes sont en lecture seule.' },
      { titre: 'Une clé par outil', texte: 'Vous créez une clé par outil : vous coupez l’accès d’un partenaire sans toucher aux autres.' },
      { titre: 'Des webhooks', texte: 'Diagnostic finalisé, rapport généré, élément modifié, plan de travaux mis à jour : vos systèmes sont prévenus dès que l’événement se produit, par une requête signée.' },
      { titre: 'Votre assistant IA', texte: 'Par le serveur MCP, votre propre assistant IA interroge vos diagnostics : « Budget fenêtres en 2028 », « Bâtiments en priorité I ».' },
      { titre: 'L’EGID comme repère', texte: 'Les bâtiments sortent avec leur identifiant fédéral EGID, pour les retrouver dans votre ERP ou votre logiciel de gérance.' },
    ],
  },
  {
    id: 'equipe',
    slug: 'equipe',
    nom: 'Le bureau au complet',
    titre: 'Tout le bureau sur les mêmes dossiers.',
    texte: 'Chaque membre du bureau a son accès et ses droits. Tous travaillent sur les mêmes dossiers et la même base de prix.',
    coches: ['Un accès par personne', 'Quatre rôles, du propriétaire à la lecture seule', 'Une seule base de prix pour tout le bureau'],
    details: [
      { titre: 'Une équipe, les mêmes dossiers', texte: 'Vous créez l’équipe de votre bureau : vos diagnostics deviennent ceux de l’organisation, et tous travaillent sur les mêmes dossiers.' },
      { titre: 'Des invitations par e-mail', texte: 'Chaque personne invitée rejoint l’équipe avec le rôle choisi. Un rôle se change ensuite depuis la liste des membres.' },
      { titre: 'Quatre rôles', texte: 'Propriétaire, administrateur, membre, lecture seule. Un membre crée et modifie les diagnostics ; la lecture seule consulte les diagnostics et les rapports, sans rien modifier.' },
      { titre: 'La base de prix protégée', texte: 'La base de prix est commune au bureau. Seuls le propriétaire et les administrateurs la modifient, et chaque modification garde son auteur.' },
      { titre: 'Des droits tenus par le serveur', texte: 'Ces règles sont appliquées par le serveur, pas seulement par l’affichage : un bouton masqué ne suffit pas à protéger une donnée.' },
    ],
  },
  {
    id: 'app',
    slug: 'apps',
    nom: 'iPhone, iPad, Mac et PC',
    titre: 'Diagly sur tous vos appareils.',
    texte: 'L’app iPhone et iPad pour le terrain, Diagly installable sur Mac et PC pour le bureau, et tout le reste dans le navigateur, sans rien installer.',
    coches: ['L’app iPhone et iPad, avec la navigation d’iOS', 'Installable sur Mac et PC', 'Ou directement dans le navigateur'],
    details: [
      { titre: 'Sur le terrain', texte: 'L’app iPhone et iPad : la navigation d’iOS, son scanner de documents, le relevé hors connexion.' },
      { titre: 'Au bureau', texte: 'Sur Mac et PC, Diagly s’installe comme une application.' },
      { titre: 'Sans rien installer', texte: 'Tout fonctionne aussi dans le navigateur.' },
    ],
  },
]

/**
 * Les groupes, dans l'ordre de la page, avec les mots du menu de l'application
 * (Bâtiment, Métrés, Analyse, Documents dans un dossier ; le relevé sur
 * place ; puis les outils du bureau). Chaque fonctionnalité est dans un groupe
 * et un seul ; c'est cet ordre que suivent la page principale, le sommaire et
 * les liens « précédente » et « suivante ».
 */
export interface Groupe {
  id: string
  nom: string
  /** Une ligne : ce que réunit le groupe. */
  texte: string
  fonctions: Fonction[]
}

const parId = (id: string): Fonction => {
  const f = LISTE.find((x) => x.id === id)
  if (!f) throw new Error(`Fonctionnalité inconnue : ${id}`)
  return f
}

export const GROUPES: Groupe[] = [
  { id: 'batiment', nom: 'Bâtiment', texte: 'Le dossier du bâtiment : le créer, préparer la visite, décrire l’immeuble.', fonctions: ['demarrer', 'visite', 'energie'].map(parId) },
  { id: 'metres', nom: 'Métrés', texte: 'Les quantités tirées des plans, validées par vous.', fonctions: ['metres', 'quantites', 'presentation'].map(parId) },
  { id: 'releve', nom: 'Relevé', texte: 'L’état de chaque ouvrage, constaté sur place.', fonctions: ['releve', 'hors-ligne'].map(parId) },
  { id: 'analyse', nom: 'Analyse', texte: 'Le coût des travaux, par code CFC.', fonctions: ['base', 'chiffrage', 'variantes'].map(parId) },
  { id: 'documents', nom: 'Documents', texte: 'Ce que vous gardez et ce que vous remettez au client.', fonctions: ['photos', 'rapports', 'integrations'].map(parId) },
  { id: 'bureau', nom: 'Bureau', texte: 'Ce qui sert tout le bureau, sur tous les dossiers.', fonctions: ['assistant', 'prestataires', 'equipe', 'app'].map(parId) },
]

/** Toutes les fonctionnalités, à plat, dans l'ordre des groupes. */
export const FONCTIONS: Fonction[] = GROUPES.flatMap((g) => g.fonctions)

export const PAGE_FONCTIONS = '/fonctionnalites'

/** L'adresse de la page d'une fonctionnalité, par son ancienne ancre. */
export function cheminFonction(id: string): string {
  const f = FONCTIONS.find((x) => x.id === id)
  return f ? `${PAGE_FONCTIONS}/${f.slug}` : PAGE_FONCTIONS
}

export const fonctionParSlug = (slug: string | undefined) => FONCTIONS.find((f) => f.slug === slug)
