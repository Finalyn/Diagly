import type { Article } from './articles'

/**
 * La suite des articles du blog (1er décembre 2026, Jack : « on peut faire
 * mille fois plus de blog »). Mêmes règles que les premiers (articles.ts) :
 * un « En bref » qui répond tout de suite, des faits vérifiables, et ce qui
 * concerne Diagly décrit ce que fait l'application aujourd'hui.
 *
 * Prudence voulue sur le droit et les normes : quand une règle dépend du
 * canton, du contrat ou de l'édition d'une norme, l'article le dit et renvoie
 * à la source, plutôt que d'avancer un chiffre. À FAIRE RELIRE par Jack et
 * Chloé (métier) avant de s'en servir comme référence : en particulier
 * l'article sur l'amiante et celui sur la précision des coûts.
 *
 * Les photos sont du domaine public (CC0), trouvées par l'API ouverte
 * d'Openverse :
 * - reunion : stocksnap.io/photo/team-meeting-VQXYE2ZEHC
 * - toit-tuiles : rawpixel.com/image/5927366
 * - agenda : rawpixel.com/image/5912649
 * - document : stocksnap.io/photo/office-work-UP9J4EZYNJ
 * - village-lac : stocksnap.io/photo/coastal-village-ZWPFXLWDKH
 * - cage-escalier : stocksnap.io/photo/spiral-staircase-COJQ6XJU0V
 * - cles : rawpixel.com/image/5969541
 * - fenetre : wordpress.org/photos/photo/8764905dd9
 * - peinture : rawpixel.com/image/5904917
 * - tablette-rapport : stocksnap.io/photo/office-work-C2N64OP21L
 */
export const SUITE: Article[] = [
  {
    slug: 'fonds-renovation-ppe-diagnostic',
    titre: 'Fonds de rénovation en PPE : le dimensionner à partir d’un diagnostic',
    description: 'Comment passer d’une cotisation fixée au jugé à un fonds de rénovation calé sur l’état réel de l’immeuble : les travaux à venir, leur échéance et leur coût.',
    enBref: 'En propriété par étages, le fonds de rénovation sert à payer les gros travaux des parties communes sans appel de fonds brutal. Sa création relève de l’assemblée des copropriétaires. Un diagnostic donne la base qui manque souvent : la liste des travaux à prévoir, leur échéance et leur coût, d’où se déduit le montant à mettre de côté chaque année.',
    date: '2026-12-01',
    lecture: 4,
    sujet: 'Fonds de rénovation PPE',
    theme: 'Planification',
    blocs: [
      {
        titre: 'À quoi sert le fonds de rénovation ?',
        paragraphes: [
          'Une toiture, une façade ou une chaufferie se remplacent une fois par génération, pour un montant qui dépasse de loin les charges courantes. Le fonds de rénovation lisse cette dépense : chaque copropriétaire cotise un peu chaque année, selon sa quote-part, au lieu de devoir sortir une grosse somme le jour des travaux.',
          'Le Code civil suisse en confie la création à l’assemblée des copropriétaires. Le règlement de la PPE en fixe ensuite l’alimentation et l’usage.',
        ],
      },
      {
        titre: 'Les limites d’une cotisation fixée au jugé',
        paragraphes: [
          'Beaucoup de communautés cotisent selon une règle simple, par exemple un pourcentage de la valeur d’assurance du bâtiment. La règle a le mérite d’exister, mais elle ne dit rien de l’état réel de l’immeuble : deux bâtiments de même valeur peuvent avoir l’un une toiture refaite l’an dernier, l’autre une toiture en fin de vie.',
        ],
      },
      {
        titre: 'Partir de l’état de l’immeuble',
        ordonnee: true,
        liste: [
          'Relever l’état de chaque ouvrage des parties communes : enveloppe, toiture, installations techniques, cage d’escalier, aménagements extérieurs.',
          'En déduire les travaux à prévoir et leur échéance : tout de suite, dans cinq ans, dans dix ans, au-delà.',
          'Chiffrer chaque intervention, par code CFC, à partir des quantités du bâtiment.',
          'Additionner les montants par échéance et les comparer à ce que contient déjà le fonds.',
          'En déduire la cotisation annuelle qui permet d’arriver à chaque échéance avec la somme nécessaire.',
        ],
      },
      {
        titre: 'Présenter le résultat à l’assemblée',
        paragraphes: [
          'Un tableau par échéance parle mieux qu’un total : il montre ce qui est urgent, ce qui peut attendre, et ce que coûte un report. Des variantes aident à décider, par exemple remplacer les fenêtres seules ou les traiter avec la façade.',
          'Le diagnostic donne une estimation, pas un devis d’entreprise : il sert à budgéter. Les montants se précisent ensuite avec le projet et les offres.',
        ],
      },
      {
        titre: 'Avec Diagly',
        paragraphes: [
          'Diagly produit le relevé, le chiffrage par code CFC et le plan de travaux d’un même dossier. Les variantes se comparent au diagnostic de base, avec leur écart, et le rapport sort à l’en-tête de votre bureau, prêt à être présenté.',
        ],
      },
    ],
    faq: [
      { q: 'Le fonds de rénovation est-il obligatoire ?', r: 'Le Code civil donne à l’assemblée des copropriétaires la compétence de le créer ; il ne l’impose pas. Le règlement de la PPE peut le prévoir.' },
      { q: 'À quelle fréquence refaire le diagnostic ?', r: 'Il n’y a pas de règle. Le mettre à jour après de gros travaux, ou tous les quelques années, garde le plan de financement fidèle à l’état de l’immeuble.' },
    ],
    lien: { libelle: 'Le chiffrage par code CFC dans Diagly', ancre: 'chiffrage' },
    image: { nom: 'reunion', alt: 'Plusieurs personnes autour d’une table, avec des documents et un ordinateur.' },
  },
  {
    slug: 'duree-de-vie-elements-batiment',
    titre: 'Durée de vie des éléments d’un bâtiment : savoir quand remplacer',
    description: 'Ce qu’est une durée de vie de référence, pourquoi elle ne suffit pas, et comment l’année de pose et l’état constaté se complètent dans un diagnostic.',
    enBref: 'Chaque ouvrage d’un bâtiment a une durée de vie de référence : quelques années pour une peinture, plusieurs dizaines pour une toiture. Ce n’est qu’un repère. Un diagnostic croise l’âge de l’ouvrage, connu par son année de pose, avec l’état réellement constaté sur place : c’est ce croisement qui dit quand remplacer.',
    date: '2026-12-01',
    lecture: 4,
    sujet: 'Durée de vie des ouvrages',
    theme: 'Diagnostic',
    blocs: [
      {
        titre: 'Une durée de vie de référence, pas une date de péremption',
        paragraphes: [
          'Les tables de durée de vie donnent, pour chaque type d’ouvrage, le nombre d’années qu’on peut en attendre dans des conditions normales. Elles servent de repère commun : en droit du bail, par exemple, bailleurs et locataires s’appuient sur une table paritaire pour calculer l’amortissement d’une installation.',
          'Ce sont des moyennes. Une fenêtre bien entretenue, à l’abri de la pluie battante, dépasse sa durée de référence ; la même, exposée plein ouest et jamais repeinte, ne l’atteint pas.',
        ],
      },
      {
        titre: 'Des ordres de grandeur',
        paragraphes: [
          'À titre indicatif seulement, les ouvrages se rangent en trois familles. Les valeurs exactes dépendent de la table utilisée, du matériau et de l’entretien.',
        ],
        liste: [
          'Les finitions (peintures, revêtements de sol souples) : de l’ordre d’une dizaine d’années.',
          'Les installations techniques (production de chaleur, appareils sanitaires, ascenseur) : de l’ordre de vingt à trente ans.',
          'L’enveloppe et la structure (toiture, façade, fenêtres, gros œuvre) : de trente ans à bien davantage.',
        ],
      },
      {
        titre: 'L’âge et l’état : deux informations, pas une',
        paragraphes: [
          'L’âge dit où l’ouvrage en est en théorie ; l’état dit où il en est vraiment. Les deux sont utiles. Un ouvrage âgé mais en bon état peut attendre, sous surveillance. Un ouvrage récent en mauvais état signale un défaut de pose ou d’entretien, à comprendre avant de remplacer.',
          'C’est pourquoi un diagnostic note pour chaque ouvrage son état, sur une échelle simple, et si possible son année de pose.',
        ],
      },
      {
        titre: 'Retrouver l’année de pose',
        liste: [
          'Les factures et les contrats d’entretien conservés par la gérance.',
          'La plaque signalétique des installations techniques.',
          'Les dates des dernières rénovations, demandées au propriétaire avant la visite.',
          'À défaut, l’année de construction du bâtiment, pour les ouvrages d’origine.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'Pendant le relevé, vous choisissez l’état de l’ouvrage : très bon, bon, moyen ou mauvais. L’année de pose est comparée à la durée de vie de référence de l’ouvrage, et les travaux qui vont avec l’état choisi s’affichent aussitôt.',
        ],
      },
    ],
    faq: [
      { q: 'Faut-il remplacer un ouvrage qui a dépassé sa durée de vie ?', r: 'Pas forcément. La durée de référence invite à regarder de près ; c’est l’état constaté qui décide.' },
      { q: 'Quelle table de durée de vie utiliser ?', r: 'Celle qui correspond à votre usage. Pour l’amortissement en droit du bail, la table paritaire des associations de bailleurs et de locataires fait référence.' },
    ],
    lien: { libelle: 'Le relevé guidé dans Diagly', ancre: 'releve' },
    image: { nom: 'toit-tuiles', alt: 'Un toit de vieilles tuiles, patinées par le temps.' },
  },
  {
    slug: 'plan-travaux-pluriannuel-immeuble',
    titre: 'Plan de travaux sur dix ans : prioriser et étaler les dépenses',
    description: 'Comment transformer la liste des travaux d’un diagnostic en plan pluriannuel : les priorités, les horizons, les travaux à grouper et le budget par année.',
    enBref: 'Un plan de travaux range les interventions d’un diagnostic dans le temps : ce qui est à faire tout de suite, dans les cinq ans, dans les dix ans, plus tard. Il sert à étaler les dépenses, à grouper les travaux qui partagent un échafaudage et à éviter de refaire deux fois le même endroit.',
    date: '2026-12-01',
    lecture: 4,
    sujet: 'Planification des travaux',
    theme: 'Planification',
    blocs: [
      {
        titre: 'Du constat au calendrier',
        paragraphes: [
          'Un diagnostic qui s’arrête à la liste des défauts laisse le propriétaire devant un total, souvent élevé, sans savoir par où commencer. Le plan de travaux répond à cette question : il donne à chaque intervention une priorité et un horizon.',
        ],
      },
      {
        titre: 'Donner une priorité',
        liste: [
          'La sécurité des personnes passe avant tout : un garde-corps instable ou une installation électrique dangereuse ne se planifient pas, ils se traitent.',
          'Ce qui protège le bâtiment vient ensuite : une toiture ou une étanchéité défaillante abîme tout ce qui se trouve dessous.',
          'Puis ce qui assure le fonctionnement : production de chaleur, distribution d’eau, ventilation.',
          'Enfin le confort et l’aspect : finitions, aménagements.',
        ],
      },
      {
        titre: 'Grouper ce qui va ensemble',
        paragraphes: [
          'Certains travaux partagent leurs frais fixes. Une façade, des fenêtres et des stores se traitent derrière le même échafaudage. Une colonne d’eau se remplace avant de refaire les salles de bains qu’elle traverse, pas après.',
          'Le plan y gagne deux fois : l’installation de chantier n’est payée qu’une fois, et aucun ouvrage neuf n’est démoli pour atteindre celui d’à côté.',
        ],
      },
      {
        titre: 'Lire le budget par année',
        paragraphes: [
          'Une fois les travaux placés sur un horizon, le plan donne un montant par période. C’est cette lecture qui permet d’alimenter un fonds de rénovation, de négocier un financement ou d’arbitrer entre deux immeubles d’un même parc.',
          'Les montants d’un diagnostic sont des estimations, à plus ou moins 15 %. Ils se précisent quand le projet avance.',
        ],
      },
      {
        titre: 'Tenir le plan à jour',
        paragraphes: [
          'Un plan de travaux vit : un ouvrage se dégrade plus vite que prévu, un autre est remplacé, les prix évoluent. Dans Diagly, le plan de travaux est recalculé à chaque modification du relevé, et les variantes se mettent à jour avec le diagnostic.',
        ],
      },
    ],
    faq: [
      { q: 'Sur quelle durée planifier ?', r: 'Dix ans donnent une vue utile pour le budget. Au-delà, on indique surtout les grosses échéances (toiture, façade, production de chaleur).' },
      { q: 'Que faire si le budget ne suit pas ?', r: 'Garder l’ordre des priorités et repousser ce qui peut l’être, en notant ce que coûte l’attente : une étanchéité repoussée finit souvent par coûter plus cher.' },
    ],
    lien: { libelle: 'Le chiffrage par code CFC dans Diagly', ancre: 'chiffrage' },
    image: { nom: 'agenda', alt: 'Un agenda ouvert, un stylo posé dessus.' },
  },
  {
    slug: 'estimation-devis-precision-couts',
    titre: 'Estimation, devis, soumission : quelle précision attendre des coûts ?',
    description: 'Pourquoi un diagnostic donne une estimation et non un devis, ce que vaut un chiffre à chaque étape d’un projet, et comment en parler au propriétaire.',
    enBref: 'Le coût d’une rénovation se précise par étapes : une estimation au stade du diagnostic, un devis une fois le projet étudié, puis les prix réels des entreprises à la soumission. Chaque chiffre vaut pour son étape. Celui d’un diagnostic sert à décider et à budgéter ; il ne remplace ni un devis ni une offre d’entreprise.',
    date: '2026-12-01',
    lecture: 4,
    sujet: 'Précision des coûts',
    theme: 'Chiffrage',
    blocs: [
      {
        titre: 'Trois chiffres, trois moments',
        liste: [
          'L’estimation : établie tôt, à partir de l’état du bâtiment, de ses quantités et de prix de référence. Elle donne un ordre de grandeur fiable pour décider.',
          'Le devis : établi quand le projet est étudié, avec des choix arrêtés (matériaux, détails, étapes). Sa marge d’erreur est plus serrée.',
          'La soumission : les entreprises remettent leurs prix sur un descriptif précis. Ce sont les prix du marché, au moment de l’appel d’offres.',
        ],
      },
      {
        titre: 'La marge fait partie du chiffre',
        paragraphes: [
          'Un coût annoncé sans sa précision est trompeur. Les règlements de la SIA sur les prestations des architectes associent d’ailleurs un degré de précision à chaque phase du projet, sauf convention contraire : plus on avance, plus la marge se resserre.',
          'Au stade du diagnostic, on parle d’une estimation à plus ou moins 15 %. Annoncer « 400’000 francs, à 15 % près » est plus honnête, et plus utile, qu’un total au franc près.',
        ],
      },
      {
        titre: 'Ce que contient le total',
        paragraphes: [
          'Au coût des travaux s’ajoutent les honoraires, une réserve pour imprévus et la TVA, à 8,1 % en Suisse. Les oublier, c’est annoncer un budget que le projet dépassera à coup sûr.',
          'L’installation de chantier et l’échafaudage se comptent aussi : ils pèsent lourd dès qu’on touche à l’enveloppe.',
        ],
      },
      {
        titre: 'D’où viennent les écarts',
        liste: [
          'Ce que la visite ne montre pas : l’état d’une structure sous un revêtement, une conduite dans une gaine.',
          'Les choix du projet : une variante retenue plus tard change le total.',
          'Le marché : les prix des entreprises varient avec la région et la période.',
          'Les quantités : une surface mal mesurée se multiplie par tous les prix qui s’y appliquent.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'Chaque ligne du devis estimatif vient d’un ouvrage relevé : sa quantité, multipliée par le prix de votre base pour l’état constaté. La synthèse ajoute les honoraires, la réserve et la TVA, avec les taux du dossier, et le résultat est présenté comme une estimation à plus ou moins 15 %.',
        ],
      },
    ],
    faq: [
      { q: 'Peut-on signer un contrat d’entreprise sur la base d’un diagnostic ?', r: 'Non. Le diagnostic sert à décider et à budgéter. Un contrat d’entreprise repose sur un descriptif et une offre.' },
      { q: 'Comment resserrer la marge ?', r: 'En mesurant les quantités sur des plans à l’échelle, en tenant sa base de prix à jour et en levant les inconnues par des sondages quand l’enjeu le justifie.' },
    ],
    lien: { libelle: 'Le chiffrage par code CFC dans Diagly', ancre: 'chiffrage' },
    image: { nom: 'document', alt: 'Un document sur un bureau en bois, un stylo à côté.' },
  },
  {
    slug: 'egid-regbl-identifier-batiment',
    titre: 'EGID et RegBL : identifier un bâtiment sans ambiguïté',
    description: 'Ce que sont le Registre fédéral des bâtiments et des logements et l’identificateur EGID, ce qu’on y trouve, et pourquoi s’en servir dans un diagnostic.',
    enBref: 'Le Registre fédéral des bâtiments et des logements (RegBL), tenu par l’Office fédéral de la statistique, recense les bâtiments de Suisse. Chacun y porte un identificateur unique, l’EGID. Dans un diagnostic, l’EGID évite les confusions d’adresse et permet de rapprocher un dossier des autres logiciels du propriétaire ou de la gérance.',
    date: '2026-12-01',
    lecture: 4,
    sujet: 'EGID et RegBL',
    theme: 'Diagnostic',
    blocs: [
      {
        titre: 'Le RegBL en quelques mots',
        paragraphes: [
          'Le RegBL est le registre de référence des bâtiments et des logements en Suisse. Il est tenu par l’Office fédéral de la statistique, avec les cantons et les communes, et sert à la statistique, à l’administration et à la planification.',
          'Chaque bâtiment y a un identificateur fédéral, l’EGID. Chaque logement a le sien, l’EWID. Ces numéros ne changent pas quand une rue est renommée ou qu’une adresse est corrigée.',
        ],
      },
      {
        titre: 'Ce qu’on y trouve',
        liste: [
          'L’adresse et les coordonnées du bâtiment.',
          'Sa catégorie et son époque de construction.',
          'Sa surface au sol et son nombre de niveaux.',
          'Le nombre de logements.',
          'Des indications sur le chauffage et l’eau chaude.',
        ],
      },
      {
        titre: 'Des données à vérifier',
        paragraphes: [
          'Le registre donne un point de départ, pas un relevé. Ses données viennent de sources administratives et ne suivent pas toujours les transformations du bâtiment : un chauffage remplacé, des combles aménagés.',
          'Dans un diagnostic, on les traite donc comme des estimations : on part de ce que dit le registre, puis on vérifie sur les plans et sur place.',
        ],
      },
      {
        titre: 'Pourquoi noter l’EGID dans un dossier',
        paragraphes: [
          'Une adresse s’écrit de dix façons ; un EGID, d’une seule. Pour une régie qui gère un parc, c’est la clé qui relie le diagnostic d’un immeuble à sa fiche dans le logiciel de gérance, sans ressaisie ni doublon.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'À la création d’un dossier, vous saisissez l’adresse : les registres fédéraux proposent l’année, les surfaces et les étages. Ce sont des estimations, que vous vérifiez ou remplacez par vos propres valeurs. Par l’API, les bâtiments sortent avec leur identifiant EGID.',
        ],
      },
    ],
    faq: [
      { q: 'Où trouver l’EGID d’un bâtiment ?', r: 'Sur le géoportail de la Confédération (map.geo.admin.ch), en affichant la couche du Registre des bâtiments et des logements, puis en cliquant sur le bâtiment.' },
      { q: 'L’EGID remplace-t-il le numéro de parcelle ?', r: 'Non. La parcelle relève du registre foncier et désigne le terrain ; l’EGID désigne le bâtiment.' },
    ],
    lien: { libelle: 'La création du dossier dans Diagly', ancre: 'demarrer' },
    image: { nom: 'village-lac', alt: 'Des maisons au milieu des vignes, au bord d’un lac.' },
  },
  {
    slug: 'amiante-avant-travaux-diagnostic',
    titre: 'Amiante avant travaux : ce que le diagnostic de bâtiment doit signaler',
    description: 'Où l’amiante peut se trouver dans un immeuble ancien, pourquoi il faut le repérer avant de toucher au bâtiment, et la place de ce repérage à côté du diagnostic.',
    enBref: 'L’amiante est interdit en Suisse depuis 1990, mais il reste présent dans de nombreux bâtiments construits avant cette date. Il devient dangereux quand des travaux libèrent ses fibres. Avant de rénover un immeuble ancien, un repérage par un spécialiste s’impose ; le diagnostic de bâtiment ne le remplace pas, mais il doit le prévoir.',
    date: '2026-12-01',
    lecture: 4,
    sujet: 'Amiante',
    theme: 'Diagnostic',
    blocs: [
      {
        titre: 'Pourquoi la question se pose encore',
        paragraphes: [
          'L’amiante a été très utilisé dans la construction jusqu’à son interdiction en Suisse, en 1990. Un bâtiment construit ou transformé avant cette date peut en contenir.',
          'Tant que le matériau est intact et qu’on n’y touche pas, le risque est limité. Il apparaît quand on perce, ponce, casse ou démonte : les fibres libérées dans l’air sont dangereuses pour ceux qui les respirent.',
        ],
      },
      {
        titre: 'Où il peut se trouver',
        liste: [
          'Le fibrociment : plaques ondulées de toiture, plaques de façade, conduits, bacs.',
          'Les colles de carrelage et de faïence.',
          'Les revêtements de sol souples et leurs colles.',
          'Les isolations de conduites, les flocages et les panneaux coupe-feu.',
          'Certains mastics de fenêtres et certains crépis.',
        ],
      },
      {
        titre: 'Avant les travaux, un repérage par un spécialiste',
        paragraphes: [
          'Quand la présence de substances dangereuses comme l’amiante est à craindre, elle doit être identifiée avant le début des travaux : c’est une obligation de protection des travailleurs. Plusieurs cantons demandent en outre un diagnostic amiante avec la demande de permis pour les bâtiments anciens ; les exigences varient, il faut se renseigner auprès de l’autorité cantonale ou communale.',
          'Ce repérage est un métier : il passe par des prélèvements et des analyses en laboratoire, et se confie à un diagnostiqueur spécialisé.',
        ],
      },
      {
        titre: 'Ce que fait, et ne fait pas, un diagnostic de bâtiment',
        paragraphes: [
          'Le diagnostic de bâtiment décrit l’état des ouvrages et chiffre les travaux. Il ne dit pas si un matériau contient de l’amiante : l’œil ne suffit pas.',
          'En revanche, il doit poser la question : le bâtiment date-t-il d’avant 1990, existe-t-il déjà un diagnostic amiante, les travaux proposés touchent-ils des matériaux suspects ? Si oui, le rapport recommande le repérage, et le budget en tient compte.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'Diagly ne fait pas de diagnostic amiante. La préparation de la visite compte, parmi les documents à obtenir de la gérance ou du propriétaire, le diagnostic amiante s’il existe : vous savez avant d’arriver s’il est au dossier.',
        ],
      },
    ],
    faq: [
      { q: 'Un bâtiment d’après 1990 est-il sûr ?', r: 'Le risque est bien moindre, mais des matériaux en stock ont pu être posés après l’interdiction. En cas de doute, on fait analyser.' },
      { q: 'Qui paie le diagnostic amiante ?', r: 'En général le maître de l’ouvrage, qui a la charge d’identifier les dangers avant les travaux.' },
    ],
    mention: 'Cet article donne des repères généraux et ne remplace ni un avis juridique ni le repérage d’un spécialiste. Les exigences varient d’un canton à l’autre.',
    lien: { libelle: 'L’organisation de la visite dans Diagly', ancre: 'visite' },
    image: { nom: 'cage-escalier', alt: 'La cage d’escalier en colimaçon d’un immeuble ancien, vue d’en bas.' },
  },
  {
    slug: 'preparer-visite-diagnostic-immeuble',
    titre: 'Préparer la visite d’un immeuble : la liste complète',
    description: 'Les documents à demander, les locaux à faire ouvrir, les personnes à prévenir et le matériel à emporter pour ne pas devoir revenir.',
    enBref: 'Une visite de diagnostic réussie se joue avant d’arriver. Il faut avoir demandé les documents du bâtiment, s’être assuré que les locaux techniques, les combles et un ou deux logements seront ouverts, avoir prévenu les occupants et emporté le bon matériel. Une visite mal préparée, c’est une seconde visite.',
    date: '2026-12-01',
    lecture: 4,
    sujet: 'Préparation de la visite',
    theme: 'Terrain',
    blocs: [
      {
        titre: 'Les interlocuteurs',
        paragraphes: [
          'Avant tout, savoir à qui écrire : la gérance, le propriétaire, le concierge, parfois un locataire ou une entreprise d’entretien. Le concierge est souvent celui qui a les clés et qui connaît l’histoire du bâtiment.',
        ],
      },
      {
        titre: 'Les documents à demander',
        liste: [
          'Les plans du bâtiment.',
          'Les dates des dernières rénovations.',
          'Les contrats et les rapports d’entretien des installations.',
          'Les décomptes de chauffage des trois dernières années.',
          'Le certificat énergétique cantonal, s’il existe.',
          'Le diagnostic amiante, s’il existe.',
        ],
      },
      {
        titre: 'Les locaux à faire ouvrir',
        liste: [
          'Les parties communes et la cage d’escalier.',
          'Les combles, et la toiture si elle est praticable.',
          'Les caves et la buanderie.',
          'La chaufferie.',
          'Le local électrique et le local de ventilation.',
          'Un ou deux logements représentatifs.',
        ],
      },
      {
        titre: 'Le rendez-vous et les occupants',
        paragraphes: [
          'Proposer deux ou trois créneaux plutôt qu’une date fait gagner des échanges. Une fois le rendez-vous fixé, il se confirme par écrit, avec le lieu de rencontre et le nom de la personne qui ouvre les locaux.',
          'Les locataires dont le logement sera visité sont prévenus à l’avance, et l’immeuble est informé du passage. Un rappel la veille évite les portes closes.',
        ],
      },
      {
        titre: 'Le matériel',
        liste: [
          'La tablette, chargée, avec le dossier disponible hors connexion.',
          'Une lampe frontale.',
          'Une échelle.',
          'Un mètre laser.',
          'Un humidimètre.',
          'Une caméra thermique, selon la saison.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'La page Visite d’un dossier suit ces étapes : les interlocuteurs, la prise de contact, le rendez-vous, les occupants prévenus, puis la visite. Les documents, les accès et le matériel se cochent dans trois listes, et chaque étape a son e-mail pré-rempli avec le dossier, que vous relisez avant de l’envoyer.',
        ],
      },
    ],
    faq: [
      { q: 'Combien de temps prévoir sur place ?', r: 'Cela dépend de la taille de l’immeuble et du nombre de locaux à voir. Mieux vaut prévoir large : ce qui n’est pas vu le jour de la visite demande de revenir.' },
      { q: 'Faut-il visiter tous les logements ?', r: 'Rarement. Un ou deux logements représentatifs suffisent en général, en choisissant des situations différentes : un dernier étage, un logement jamais rénové.' },
    ],
    lien: { libelle: 'L’organisation de la visite dans Diagly', ancre: 'visite' },
    image: { nom: 'cles', alt: 'Un trousseau de clés dans une main, devant des maisons.' },
  },
  {
    slug: 'photos-diagnostic-batiment',
    titre: 'Photos de diagnostic : les prendre pour qu’elles servent',
    description: 'Quelles photos prendre pendant un relevé, dans quel ordre et sous quel angle, pour qu’elles prouvent l’état constaté et illustrent le rapport.',
    enBref: 'Une photo de diagnostic a deux rôles : prouver l’état constaté et le faire comprendre à quelqu’un qui n’était pas là. Pour chaque ouvrage, une vue d’ensemble qui le situe et une vue rapprochée qui montre le défaut suffisent le plus souvent. L’essentiel est que chaque photo reste attachée à l’ouvrage qu’elle montre.',
    date: '2026-12-01',
    lecture: 4,
    sujet: 'Photos de diagnostic',
    theme: 'Terrain',
    blocs: [
      {
        titre: 'À quoi sert une photo dans un rapport',
        paragraphes: [
          'Le propriétaire qui lit « façade en mauvais état » veut voir pourquoi. La photo justifie l’état retenu, donc les travaux proposés, donc le montant. Elle garde aussi une trace datée, utile quand on revient sur le bâtiment quelques années plus tard.',
        ],
      },
      {
        titre: 'Deux vues par ouvrage',
        liste: [
          'Une vue d’ensemble : l’ouvrage dans son contexte, pour qu’on sache où il se trouve.',
          'Une vue rapprochée : le défaut lui-même, net, avec un repère d’échelle si sa taille compte (une fissure, un décollement).',
        ],
      },
      {
        titre: 'Les bons réflexes sur place',
        liste: [
          'Suivre le même ordre que le relevé : dehors, puis dedans, de bas en haut ou de haut en bas, mais toujours pareil.',
          'Photographier ce qui va bien aussi : un ouvrage en bon état se documente en une image.',
          'Soigner la lumière dans les locaux sombres : une lampe d’appoint vaut mieux que le flash de face, qui écrase les reliefs.',
          'Prendre de face les éléments à mesurer ou à compter, de biais ceux dont on veut montrer le relief.',
          'Éviter les personnes, les plaques de voiture et les intérieurs reconnaissables des locataires.',
        ],
      },
      {
        titre: 'Ranger tout de suite',
        paragraphes: [
          'Trois cents photos dans la galerie d’un téléphone, triées le soir de mémoire : c’est là que les erreurs entrent. Une photo prise depuis la fiche de l’ouvrage est rangée au moment où elle est prise.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'Pendant le relevé, les photos prises sur place restent attachées à l’ouvrage. Le Guide IA peut analyser la photo et proposer un état, que vous validez. Toutes les photos du dossier sont ensuite réunies au même endroit : vous choisissez celle de la page de garde, et elles font un document à part, le rapport photo.',
        ],
      },
    ],
    faq: [
      { q: 'Combien de photos par immeuble ?', r: 'Assez pour que chaque état moyen ou mauvais soit justifié. Mieux vaut vingt photos utiles que deux cents qu’on ne retrouve pas.' },
      { q: 'Peut-on photographier l’intérieur d’un logement ?', r: 'Avec l’accord de l’occupant, et en cadrant l’ouvrage plutôt que ses affaires.' },
    ],
    lien: { libelle: 'Les photos du dossier dans Diagly', ancre: 'photos' },
    image: { nom: 'fenetre', alt: 'Une fenêtre ancienne à petits carreaux, ouverte sur un jardin.' },
  },
  {
    slug: 'isolation-interieure-exterieure-variantes',
    titre: 'Isolation par l’intérieur ou par l’extérieur : comparer deux variantes',
    description: 'Ce qui distingue les deux façons d’isoler une façade, ce que chacune implique pour le bâtiment et ses occupants, et comment les comparer dans un diagnostic.',
    enBref: 'Isoler une façade par l’extérieur traite toute l’enveloppe d’un coup, mais change son aspect et demande un échafaudage. Isoler par l’intérieur préserve la façade, mais prend de la surface habitable et laisse des ponts thermiques. Il n’y a pas de bonne réponse générale : on compare les deux variantes sur le même bâtiment, coût compris.',
    date: '2026-12-01',
    lecture: 4,
    sujet: 'Variantes de rénovation',
    theme: 'Énergie',
    blocs: [
      {
        titre: 'Par l’extérieur',
        liste: [
          'L’isolant enveloppe le bâtiment sans interruption : les ponts thermiques des dalles et des refends sont traités.',
          'Les murs restent du côté chaud, ce qui les protège et garde leur inertie.',
          'Les logements restent habités pendant les travaux, et ne perdent pas de surface.',
          'L’aspect de la façade change, les embrasures de fenêtres s’approfondissent, les avant-toits peuvent devenir trop courts.',
          'Il faut un échafaudage, et le plus souvent une autorisation.',
        ],
      },
      {
        titre: 'Par l’intérieur',
        liste: [
          'La façade garde son aspect : c’est souvent la seule voie pour un bâtiment protégé ou une façade en limite de propriété.',
          'Les travaux peuvent se faire logement par logement, au fil des changements de locataires.',
          'Chaque pièce perd quelques centimètres sur ses murs extérieurs.',
          'Les dalles et les murs de refend continuent de conduire le froid : des ponts thermiques subsistent.',
          'Le mur devient froid : la migration de la vapeur d’eau doit être étudiée, sous peine de condensation dans la paroi.',
        ],
      },
      {
        titre: 'Ce qui fait pencher la décision',
        paragraphes: [
          'La protection du patrimoine, les limites de propriété et le règlement communal tranchent parfois avant tout calcul. Vient ensuite l’état de la façade : si le crépi est de toute façon à refaire et l’échafaudage à monter, l’isolation extérieure n’ajoute qu’une partie de son coût.',
          'Les fenêtres comptent aussi. Les remplacer en même temps que l’isolation permet de soigner le raccord, là où se logent les défauts.',
        ],
      },
      {
        titre: 'Comparer sur le même bâtiment',
        paragraphes: [
          'Une comparaison honnête met les deux variantes sur les mêmes quantités et compte tout ce que chacune entraîne : l’échafaudage et le crépi d’un côté, les finitions intérieures et les surfaces perdues de l’autre.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'Une variante reprend tout le diagnostic et ne change que ce que vous désignez : l’ouvrage remplacé sort du total, la solution retenue prend sa place. Un tableau compare les travaux, le total et l’écart de chaque scénario avec le diagnostic de base. L’estimation énergétique donne en plus une étiquette indicative, aujourd’hui et après travaux.',
        ],
      },
    ],
    faq: [
      { q: 'Peut-on combiner les deux ?', r: 'Oui, par exemple l’extérieur sur les façades sur cour et l’intérieur sur une façade protégée sur rue. Le raccord entre les deux demande alors une étude.' },
      { q: 'L’isolation suffit-elle ?', r: 'Un bâtiment plus étanche se ventile autrement. L’isolation, les fenêtres et la ventilation se pensent ensemble.' },
    ],
    lien: { libelle: 'Les variantes de rénovation dans Diagly', ancre: 'variantes' },
    image: { nom: 'peinture', alt: 'Des pinceaux, un rouleau et du ruban de masquage sur une bâche.' },
  },
  {
    slug: 'rapport-diagnostic-batiment-contenu',
    titre: 'Rapport de diagnostic : ce que le propriétaire veut y lire',
    description: 'Comment construire un rapport de diagnostic qui se lit en dix minutes et se consulte pendant dix ans : la synthèse, le détail par ouvrage, les coûts et les annexes.',
    enBref: 'Un bon rapport de diagnostic répond d’abord à trois questions : dans quel état est le bâtiment, que faut-il faire et quand, pour combien. La synthèse tient en une page. Le détail, ouvrage par ouvrage, avec ses photos et ses montants, vient ensuite pour celui qui veut vérifier.',
    date: '2026-12-01',
    lecture: 4,
    sujet: 'Rapport de diagnostic',
    theme: 'Diagnostic',
    blocs: [
      {
        titre: 'Deux lecteurs, un seul document',
        paragraphes: [
          'Le propriétaire ou l’assemblée veut comprendre vite et décider. L’architecte ou l’entreprise qui reprendra le dossier veut le détail. Le rapport sert les deux s’il sépare clairement la synthèse du reste.',
        ],
      },
      {
        titre: 'La synthèse, en une page',
        liste: [
          'Le bâtiment : adresse, année, type, surfaces.',
          'L’état général, en quelques lignes.',
          'Les travaux prioritaires.',
          'Le coût total, avec sa précision, et sa répartition dans le temps.',
        ],
      },
      {
        titre: 'Le détail, ouvrage par ouvrage',
        paragraphes: [
          'Chaque ouvrage a sa fiche : son code CFC, l’état constaté, une observation, ses photos, les travaux proposés et leur montant. L’ordre suit celui de la visite ou celui de la nomenclature, mais reste le même d’un rapport à l’autre : un lecteur régulier s’y retrouve.',
          'Un état moyen ou mauvais sans observation ni photo affaiblit tout le rapport : c’est le premier point à contrôler avant l’envoi.',
        ],
      },
      {
        titre: 'Les coûts',
        paragraphes: [
          'Le devis estimatif reprend chaque ligne avec sa quantité, son unité et son prix, regroupées par code CFC. La synthèse ajoute les honoraires, la réserve et la TVA. La précision de l’estimation est écrite en toutes lettres.',
        ],
      },
      {
        titre: 'Les annexes',
        liste: [
          'Le rapport photo.',
          'Les plans de repérage et les métrés.',
          'L’estimation énergétique, clairement présentée comme indicative.',
          'Les variantes étudiées et leur écart.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'Le rapport complet, le devis, le rapport photo, l’étiquette énergétique, les plans de repérage et métrés sortent du même dossier, à votre logo et à votre couleur. Avant l’envoi, Diagly signale ce qui manque, par exemple un ouvrage en mauvais état sans observation. Le rapport se télécharge en PDF ou se partage par lien au client.',
        ],
      },
    ],
    faq: [
      { q: 'Quelle longueur pour un rapport ?', r: 'Celle du bâtiment. Ce qui compte, c’est qu’on puisse s’arrêter après la synthèse et avoir compris l’essentiel.' },
      { q: 'Faut-il remettre les données en plus du PDF ?', r: 'C’est utile à une gérance ou à un bureau qui les reprend dans ses outils. Diagly exporte les données d’un diagnostic en Excel, CSV ou JSON.' },
    ],
    lien: { libelle: 'Les rapports dans Diagly', ancre: 'rapports' },
    image: { nom: 'tablette-rapport', alt: 'Une tablette et des documents imprimés, avec des graphiques, sur une table en bois.' },
  },
]
