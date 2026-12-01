import type { Article } from './articles'

/**
 * Les articles sur les lois (1er décembre 2026, Jack : « dans le blog mets les
 * lois, notamment les nouvelles lois récentes »).
 *
 * RÈGLE DE CES ARTICLES : chaque fait vient d'une page officielle, relue le
 * 1er décembre 2026 et citée dans `sources` (affichées en bas de l'article).
 * Rien n'est repris de sites tiers ni écrit de mémoire : quand la page
 * officielle ne donne pas un détail (une échéance intermédiaire, un délai de
 * travaux), l'article ne le donne pas et renvoie au texte. `verifie` est la
 * date de cette relecture, affichée sous le titre.
 *
 * LE DROIT CHANGE : à relire avant chaque échéance citée (1er janvier 2027
 * pour Vaud et pour le seuil genevois, 1er janvier 2029 pour la valeur
 * locative), et à faire relire par Jack et Chloé.
 *
 * Les photos sont du domaine public (CC0), trouvées par l'API ouverte
 * d'Openverse :
 * - livre-de-loi : rawpixel.com/image/6030458
 * - facade-moderne : rawpixel.com/image/3292850
 * - cle-porte : stocksnap.io/photo/keys-door-Z1TKDI29FZ
 * - pieces : stocksnap.io/photo/money-coins-E5RETXVN7R
 * - lucarne-solaire : rawpixel.com/image/5945431
 */

const MENTION = 'Cet article résume des textes officiels à la date indiquée. Il ne remplace ni le texte de loi ni un conseil juridique ou fiscal : pour un cas précis, adressez-vous à l’autorité compétente.'

export const LOIS: Article[] = [
  {
    slug: 'loi-energie-vaud-2027-batiments',
    titre: 'Nouvelle loi vaudoise sur l’énergie : ce qui change pour les bâtiments dès 2027',
    description: 'La loi vaudoise sur l’énergie adoptée en février 2026 entre en vigueur le 1er janvier 2027 : assainissement des grands bâtiments F et G, fin des chauffages fossiles, solaire en toiture.',
    enBref: 'La nouvelle loi vaudoise sur l’énergie, adoptée par le Grand Conseil le 3 février 2026, entre en vigueur le 1er janvier 2027 avec son règlement d’application. Les grands bâtiments classés F ou G devront être assainis au plus tard d’ici 2042, les chauffages au mazout et au gaz en fin de vie remplacés par un système renouvelable au plus tard d’ici 2047, et les toitures équipées de photovoltaïque à la construction comme à la rénovation.',
    date: '2026-12-01',
    verifie: '2026-12-01',
    lecture: 4,
    sujet: 'Loi vaudoise sur l’énergie',
    theme: 'Lois',
    blocs: [
      {
        titre: 'Le calendrier',
        liste: [
          '3 février 2026 : le Grand Conseil adopte la loi vaudoise sur l’énergie (LVLEne).',
          'Octobre 2026 : le Conseil d’État adopte le règlement d’application et en précise les modalités.',
          '1er janvier 2027 : la loi et le règlement entrent en vigueur.',
        ],
      },
      {
        titre: 'Les trois mesures qui touchent les bâtiments',
        liste: [
          'L’assainissement : les bâtiments F et G de grande taille, soit plus de 750 m², devront être assainis au plus tard d’ici 2042. F et G sont les deux classes les moins bonnes de l’étiquette énergétique.',
          'Le chauffage : les chauffages fossiles, au mazout et au gaz, en fin de vie doivent être remplacés par un système renouvelable, au plus tard d’ici 2047.',
          'Le solaire : pour les nouvelles constructions et en cas de rénovation, les toitures doivent être équipées d’installations photovoltaïques.',
        ],
      },
      {
        titre: 'Les garde-fous et les aides',
        paragraphes: [
          'Dans sa mise en œuvre, la loi tient compte des contraintes techniques et patrimoniales du bâtiment, ainsi que des difficultés financières du propriétaire.',
          'Le canton annonce près de 800 millions de francs de mesures d’accompagnement, en particulier par les subventions du Programme Bâtiments. Une subvention est prévue pour les propriétaires qui s’engagent à ne pas répercuter les frais de rénovation sur les loyers. Un guichet cantonal, le Guichet Énergie Vaud, renseigne les propriétaires.',
        ],
      },
      {
        titre: 'Ce que cela change pour un diagnostic',
        paragraphes: [
          'Un diagnostic de bâtiment dans le canton de Vaud doit désormais poser trois questions de plus : le bâtiment dépasse-t-il 750 m², quelle est sa classe énergétique, et quel âge a sa production de chaleur ? Les réponses fixent des échéances, donc l’ordre des travaux.',
          'Le règlement d’application précise les échéances intermédiaires, les cas particuliers et les dérogations. Avant d’annoncer une date à un propriétaire, il faut se reporter au texte ou au guichet cantonal.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'Diagly relève l’état de l’enveloppe et de la production de chaleur, chiffre les travaux par code CFC et donne une étiquette énergétique indicative, aujourd’hui et après travaux. Cette étiquette est une estimation : seul un certificat énergétique établi par un expert certifié dit la classe officielle du bâtiment.',
        ],
      },
    ],
    faq: [
      { q: 'Tous les bâtiments F et G sont-ils concernés ?', r: 'La mesure annoncée par le canton vise les bâtiments F et G de grande taille, de plus de 750 m². Pour les autres cas, il faut se reporter à la loi et à son règlement.' },
      { q: 'Faut-il remplacer tout de suite une chaudière à mazout ?', r: 'La loi vise les chauffages fossiles en fin de vie, avec une échéance au plus tard d’ici 2047. Les délais applicables à une installation donnée sont dans le règlement d’application.' },
    ],
    mention: MENTION,
    sources: [
      { libelle: 'État de Vaud, communiqué du 9 octobre 2026 : le Conseil d’État précise les modalités d’application de la nouvelle loi sur l’énergie', url: 'https://www.vd.ch/actualites/actualite/news/26700-le-conseil-detat-precise-les-modalites-dapplication-de-la-nouvelle-loi-sur-lenergie' },
      { libelle: 'État de Vaud, pages Énergie et Guichet Énergie Vaud', url: 'https://www.vd.ch/environnement/energie' },
    ],
    lien: { libelle: 'L’estimation énergétique dans Diagly', ancre: 'energie' },
    image: { nom: 'livre-de-loi', alt: 'Un marteau de juge posé sur un livre ouvert.' },
  },
  {
    slug: 'idc-geneve-seuils-renovation-2027',
    titre: 'IDC à Genève : les seuils qui obligent à rénover, et celui qui baisse en 2027',
    description: 'L’indice de dépense de chaleur est obligatoire pour tous les bâtiments chauffés du canton de Genève. Les seuils, ce que chacun déclenche, et la baisse du 1er janvier 2027.',
    enBref: 'À Genève, chaque bâtiment chauffé doit calculer son indice de dépense de chaleur (IDC) chaque année. Au-dessus de 450 MJ/m² par an en moyenne sur trois ans, un audit et des mesures d’amélioration sont exigés. Au-dessus du seuil dit significatif, des travaux de rénovation énergétique sont obligatoires. Ce seuil significatif passe de 800 à 650 MJ/m² le 1er janvier 2027, puis à 550 le 1er janvier 2031.',
    date: '2026-12-01',
    verifie: '2026-12-01',
    lecture: 4,
    sujet: 'IDC Genève',
    theme: 'Lois',
    blocs: [
      {
        titre: 'Ce qu’est l’IDC',
        paragraphes: [
          'L’indice de dépense de chaleur mesure l’énergie qu’un bâtiment consomme pour son chauffage et son eau chaude, rapportée à sa surface. Il s’exprime en mégajoules ou en kilowattheures par mètre carré et par an.',
          'Son calcul est obligatoire pour tous les bâtiments chauffés du canton. Le propriétaire d’un immeuble chauffé le calcule et le remet chaque année à l’office cantonal de l’énergie (OCEN), au plus tard le 30 juin de l’année suivante, en passant par un concessionnaire agréé ou par le formulaire de l’office. À défaut, l’OCEN fait lui-même le calcul.',
        ],
      },
      {
        titre: 'Trois situations',
        paragraphes: ['L’IDC retenu est une moyenne sur trois ans.'],
        liste: [
          'Moins de 450 MJ/m² par an (125 kWh/m² par an) : pas d’obligation légale.',
          'Plus de 450 MJ/m² par an : le bâtiment doit faire l’objet d’un audit énergétique et de mesures d’amélioration, notamment l’optimisation des installations techniques.',
          'Plus que le seuil significatif : le propriétaire est dans l’obligation de procéder à des travaux de rénovation énergétique, pour ramener l’IDC au moins sous 450 MJ/m² par an.',
        ],
      },
      {
        titre: 'Le seuil significatif baisse par paliers',
        liste: [
          'Depuis 2022 et jusqu’au 31 décembre 2026 : 800 MJ/m² par an (222 kWh/m² par an).',
          'Du 1er janvier 2027 au 31 décembre 2030 : 650 MJ/m² par an (180 kWh/m² par an).',
          'Dès le 1er janvier 2031 : 550 MJ/m² par an (153 kWh/m² par an).',
        ],
      },
      {
        titre: 'Ce que cela change pour un diagnostic',
        paragraphes: [
          'Un immeuble dont l’IDC se situe entre 650 et 800 MJ/m² n’avait jusqu’ici qu’à s’optimiser. Dès le 1er janvier 2027, il passe dans l’obligation de travaux. La première pièce à demander à la gérance d’un immeuble genevois est donc son IDC des trois dernières années.',
          'Le diagnostic dit ensuite quels travaux feraient baisser l’indice, dans quel ordre et pour quel budget. Les délais accordés pour l’audit et pour les travaux sont fixés par le règlement et par les décisions de l’office : ils ne se devinent pas, ils se vérifient.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'La préparation de la visite demande les décomptes de chauffage des trois dernières années. Le relevé décrit l’enveloppe et les installations, le chiffrage donne le coût des travaux, et les variantes permettent de comparer plusieurs scénarios de rénovation. Diagly ne calcule pas l’IDC officiel : ce calcul revient à un concessionnaire agréé.',
        ],
      },
    ],
    faq: [
      { q: 'Qui calcule l’IDC ?', r: 'Le propriétaire, par l’intermédiaire d’un concessionnaire agréé ou du formulaire de l’office cantonal de l’énergie. S’il ne le fait pas, l’office le calcule et lui communique le résultat.' },
      { q: 'Sur quoi repose cette obligation ?', r: 'Sur la loi genevoise sur l’énergie (articles 6 et 15C) et son règlement d’application (articles 14 et 14A).' },
    ],
    mention: MENTION,
    sources: [
      { libelle: 'République et canton de Genève : connaître la consommation d’énergie de son bâtiment (IDC)', url: 'https://www.ge.ch/connaitre-consommation-energie-batiment-idc' },
      { libelle: 'République et canton de Genève : que faire selon le résultat de l’IDC de votre immeuble', url: 'https://www.ge.ch/connaitre-consommation-energie-batiment-idc/que-faire-resultat-idc-votre-immeuble' },
      { libelle: 'République et canton de Genève : propriétaires d’immeubles, calcul et remise de l’IDC', url: 'https://www.ge.ch/connaitre-consommation-energie-batiment-idc/proprietaires-immeubles' },
    ],
    lien: { libelle: 'Les variantes de rénovation dans Diagly', ancre: 'variantes' },
    image: { nom: 'facade-moderne', alt: 'L’angle d’un immeuble moderne, vu d’en bas.' },
  },
  {
    slug: 'valeur-locative-2029-travaux-renovation',
    titre: 'Fin de la valeur locative en 2029 : ce que cela change pour les travaux',
    description: 'La valeur locative est supprimée au 1er janvier 2029 pour les logements occupés par leur propriétaire, et avec elle la déduction des frais d’entretien. Ce qui change, ce qui reste.',
    enBref: 'Acceptée en votation le 28 septembre 2025, la réforme de l’imposition du logement entre en vigueur le 1er janvier 2029. Pour un logement occupé par son propriétaire, la valeur locative n’est plus imposée, mais les frais d’entretien ne sont plus déductibles, et les investissements d’économie d’énergie ne le sont plus de l’impôt fédéral direct. Rien ne change pour les immeubles loués.',
    date: '2026-12-01',
    verifie: '2026-12-01',
    lecture: 4,
    sujet: 'Valeur locative',
    theme: 'Lois',
    blocs: [
      {
        titre: 'Le calendrier',
        liste: [
          '28 septembre 2025 : le peuple et les cantons acceptent la réforme, par 57,7 % de oui.',
          '1er avril 2026 : le Conseil fédéral fixe l’entrée en vigueur au 1er janvier 2029.',
          '18 novembre 2026 : ouverture de la consultation sur la révision de l’ordonnance sur les frais relatifs aux immeubles.',
          '1er janvier 2029 : la réforme s’applique.',
        ],
      },
      {
        titre: 'Ce qui change pour un logement occupé par son propriétaire',
        liste: [
          'La valeur locative n’est plus imposée.',
          'Les frais d’entretien ne sont plus déductibles, aux niveaux fédéral, cantonal et communal.',
          'Les investissements destinés à économiser l’énergie et à ménager l’environnement ne sont plus déductibles de l’impôt fédéral direct. Les cantons peuvent choisir de maintenir ces déductions, de manière limitée dans le temps.',
          'Les intérêts passifs ne sont plus déductibles qu’en proportion de la part des biens loués dans la fortune. Une déduction limitée est prévue pour l’achat d’un premier logement.',
        ],
      },
      {
        titre: 'Ce qui ne change pas',
        liste: [
          'Les immeubles loués ou affermés : leurs frais d’entretien restent déductibles comme aujourd’hui.',
          'Les travaux de restauration de monuments historiques : leurs frais restent déductibles.',
        ],
        paragraphes: [
          'En contrepartie, les cantons peuvent introduire un impôt immobilier sur les résidences secondaires occupées principalement par leur propriétaire.',
        ],
      },
      {
        titre: 'Ce que cela change pour un diagnostic',
        paragraphes: [
          'Pour un propriétaire qui habite son bien, la date des travaux devient une question fiscale : jusqu’à fin 2028, le régime actuel s’applique. Un plan de travaux qui range les interventions par année l’aide à voir ce qui tombe avant et après le changement.',
          'Ce n’est pas au diagnostiqueur de donner un conseil fiscal. Son rôle est de fournir des montants et des échéances fiables, sur lesquels le propriétaire et son conseiller peuvent décider. Pour une régie ou un immeuble de rendement, rien ne change.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'Diagly chiffre chaque intervention par code CFC et range les travaux dans un plan par année. Les variantes permettent de comparer un chantier groupé avec des travaux étalés, avec leur total et leur écart.',
        ],
      },
    ],
    faq: [
      { q: 'Les déductions pour rénovation énergétique disparaissent-elles partout ?', r: 'Elles disparaissent de l’impôt fédéral direct. Chaque canton peut choisir de les maintenir pour ses propres impôts, de manière limitée dans le temps : il faut se renseigner auprès de l’administration fiscale de son canton.' },
      { q: 'Les immeubles locatifs sont-ils touchés ?', r: 'Non. Pour les immeubles loués ou affermés, le droit en vigueur ne change pas.' },
    ],
    mention: MENTION,
    sources: [
      { libelle: 'Conseil fédéral, communiqué du 1er avril 2026 : le Conseil fédéral met en vigueur l’abolition de l’imposition de la valeur locative', url: 'https://www.admin.ch/fr/newnsb/yGTqBPowRqyVh0zPokW-q' },
      { libelle: 'Département fédéral des finances : changement du système d’imposition de la propriété du logement', url: 'https://www.efd.admin.ch/fr/propriete-du-logement' },
    ],
    lien: { libelle: 'Le chiffrage par code CFC dans Diagly', ancre: 'chiffrage' },
    image: { nom: 'cle-porte', alt: 'Une clé dans la serrure d’une porte ouverte sur un jardin.' },
  },
  {
    slug: 'programme-batiments-programme-impulsion-aides',
    titre: 'Programme Bâtiments et Programme d’impulsion : les aides à la rénovation',
    description: 'Les deux programmes de subventions de la Confédération et des cantons pour l’assainissement énergétique : leur base légale, ce qu’ils soutiennent et où déposer une demande.',
    enBref: 'Deux programmes soutiennent la rénovation énergétique en Suisse. Le Programme Bâtiments, financé par la Confédération et les cantons, repose sur la loi sur le CO2. Depuis le 1er janvier 2025, le Programme d’impulsion, issu de la loi sur le climat et l’innovation, le complète pour le remplacement des chauffages électriques, des grandes installations fossiles et pour l’efficacité de l’enveloppe. Les demandes se déposent auprès des cantons.',
    date: '2026-12-01',
    verifie: '2026-12-01',
    lecture: 4,
    sujet: 'Subventions à la rénovation',
    theme: 'Lois',
    blocs: [
      {
        titre: 'Le Programme Bâtiments',
        paragraphes: [
          'Le Programme Bâtiments est l’instrument commun de la Confédération et des cantons pour l’assainissement énergétique des bâtiments. Il repose sur l’article 34 de la loi sur le CO2. Ce sont les cantons qui fixent les mesures soutenues chez eux et qui traitent les demandes.',
          'En 2025, environ 516 millions de francs ont été versés dans ce cadre, et 522 millions de francs de nouveaux engagements ont été pris.',
        ],
      },
      {
        titre: 'Le Programme d’impulsion',
        paragraphes: [
          'La loi sur le climat et l’innovation, adoptée en 2023 et en vigueur depuis le 1er janvier 2025, a créé la base légale du Programme d’impulsion. Il complète le Programme Bâtiments sur trois points :',
        ],
        liste: [
          'Le remplacement des chauffages électriques décentralisés à résistances et des chauffages décentralisés à combustibles fossiles.',
          'Les grandes installations de plus de 70 kW : chauffage à bois automatique, pompe à chaleur, raccordement à un réseau de chaleur renouvelable, capteurs solaires sur un bâtiment existant.',
          'Un bonus pour l’efficacité de l’enveloppe du bâtiment.',
        ],
      },
      {
        titre: 'Les chiffres de la première année',
        paragraphes: [
          'Pour sa première année, 114 millions de francs ont été engagés au titre du Programme d’impulsion, soit environ 90 % des fonds mis à disposition pour 2025. Avec le Programme Bâtiments, le total des aides engagées en 2025 par la Confédération et les cantons atteint 636 millions de francs.',
        ],
      },
      {
        titre: 'Où et quand déposer la demande',
        paragraphes: [
          'Les demandes se déposent auprès du centre de traitement du canton où se trouve le bâtiment. Les conditions, les montants et les mesures soutenues varient d’un canton à l’autre : c’est la page cantonale qui fait foi.',
          'Une règle revient partout et mérite d’être vérifiée avant de signer quoi que ce soit : la demande de subvention se dépose en général avant le début des travaux.',
        ],
      },
      {
        titre: 'Ce que cela change pour un diagnostic',
        paragraphes: [
          'Un diagnostic qui chiffre des travaux sans signaler les aides possibles donne au propriétaire un budget trop lourd. Sans les calculer à sa place, le rapport peut indiquer les postes susceptibles d’être soutenus (enveloppe, production de chaleur) et renvoyer au canton.',
          'Dans Diagly, le chiffrage par code CFC isole ces postes, et les variantes montrent ce que coûte un scénario plus ambitieux pour l’enveloppe.',
        ],
      },
    ],
    faq: [
      { q: 'Peut-on cumuler les deux programmes ?', r: 'Le Programme d’impulsion complète le Programme Bâtiments. Ce qui peut se cumuler pour un projet donné dépend des règles du canton : il faut le vérifier auprès de son centre de traitement.' },
      { q: 'Les subventions sont-elles les mêmes dans tous les cantons ?', r: 'Non. Chaque canton fixe ses mesures et ses montants.' },
    ],
    mention: MENTION,
    sources: [
      { libelle: 'Le Programme Bâtiments : le Programme d’impulsion', url: 'https://www.leprogrammebatiments.ch/fr/le-programme-batiments/programme-d-impulsion/' },
      { libelle: 'Office fédéral de l’énergie, communiqué du 25 août 2026 : plus de 636 millions de francs engagés en 2025', url: 'https://www.bfe.admin.ch/fr/newnsb/qGTPQ1ZqqKag' },
      { libelle: 'Office fédéral de l’environnement : loi sur le climat et l’innovation', url: 'https://www.bafu.admin.ch/fr/loi-climat' },
    ],
    lien: { libelle: 'Le chiffrage par code CFC dans Diagly', ancre: 'chiffrage' },
    image: { nom: 'pieces', alt: 'Des piles de pièces de monnaie sur une table.' },
  },
  {
    slug: 'obligation-solaire-batiments-suisse',
    titre: 'Obligation solaire : ce que disent la loi fédérale et les cantons',
    description: 'Depuis le 1er janvier 2025, la loi fédérale sur l’énergie impose une installation solaire sur les nouveaux bâtiments de plus de 300 m². Les cantons vont plus loin, notamment à la rénovation des toitures.',
    enBref: 'Depuis le 1er janvier 2025, la loi fédérale sur l’énergie oblige à équiper d’une installation solaire les toits ou les façades des nouveaux bâtiments dont la surface déterminante de construction dépasse 300 m². Les cantons peuvent aller plus loin : le modèle de prescriptions des cantons de 2025 vise aussi la rénovation des toitures, et le canton de Vaud l’impose dès 2027.',
    date: '2026-12-01',
    verifie: '2026-12-01',
    lecture: 3,
    sujet: 'Obligation solaire',
    theme: 'Lois',
    blocs: [
      {
        titre: 'La règle fédérale',
        paragraphes: [
          'La loi fédérale sur l’énergie prévoit, depuis le 1er janvier 2025, l’obligation d’équiper d’une installation solaire les toits ou les façades des nouveaux bâtiments, lorsque la surface déterminante de construction dépasse 300 m².',
          'Elle vise donc les constructions neuves d’une certaine taille. Pour les bâtiments existants, ce sont les cantons qui fixent les règles.',
        ],
      },
      {
        titre: 'Les cantons vont plus loin',
        liste: [
          'Le modèle de prescriptions énergétiques des cantons, dans sa version 2025, précise que les exigences de production propre d’électricité s’appliquent aux nouvelles constructions, mais aussi en cas de rénovation de toitures. Chaque canton décide ensuite de ce qu’il reprend dans sa loi.',
          'Dans le canton de Vaud, la nouvelle loi sur l’énergie, en vigueur le 1er janvier 2027, demande que les toitures soient équipées d’installations photovoltaïques pour les nouvelles constructions et en cas de rénovation.',
        ],
      },
      {
        titre: 'Où en est le débat',
        paragraphes: [
          'Une initiative populaire demande d’aller plus loin sur le solaire. Le 6 mars 2026, le Conseil fédéral a annoncé qu’il la rejetait sans contre-projet, en rappelant le droit en vigueur. Le Parlement doit encore se prononcer.',
        ],
      },
      {
        titre: 'Ce que cela change pour un diagnostic',
        paragraphes: [
          'Quand un diagnostic propose de refaire une toiture, la question du solaire se pose en même temps : selon le canton, elle peut être une obligation, et dans tous les cas l’échafaudage et l’étanchéité se mutualisent.',
          'Le rapport gagne à le dire, et à compter le poste. Avant d’écrire qu’une installation est obligatoire, il faut vérifier la règle du canton, et les exceptions qu’elle prévoit.',
        ],
      },
      {
        titre: 'Dans Diagly',
        paragraphes: [
          'L’estimation énergétique tient compte du photovoltaïque installé et propose, parmi ses mesures, la pose de panneaux : l’étiquette indicative se recalcule avec ou sans. Le chiffrage compte d’office l’échafaudage, à partir des ouvrages qui le déclenchent.',
        ],
      },
    ],
    faq: [
      { q: 'Un bâtiment existant doit-il poser des panneaux ?', r: 'La règle fédérale vise les nouveaux bâtiments de plus de 300 m². Pour un bâtiment existant, tout dépend du canton, en particulier lorsqu’on rénove la toiture.' },
      { q: 'Toit ou façade ?', r: 'La loi fédérale parle des toits ou des façades : l’installation peut se trouver sur l’un ou sur l’autre.' },
    ],
    mention: MENTION,
    sources: [
      { libelle: 'Conseil fédéral, communiqué du 6 mars 2026 : le Conseil fédéral rejette l’« initiative sur le solaire » (rappel du droit en vigueur)', url: 'https://www.seco-cooperation.admin.ch/fr/newnsb/6W4Sgl1AMtgno9RxQRhNA' },
      { libelle: 'État de Vaud, communiqué du 9 octobre 2026 sur la nouvelle loi sur l’énergie', url: 'https://www.vd.ch/actualites/actualite/news/26700-le-conseil-detat-precise-les-modalites-dapplication-de-la-nouvelle-loi-sur-lenergie' },
    ],
    lien: { libelle: 'L’estimation énergétique dans Diagly', ancre: 'energie' },
    image: { nom: 'lucarne-solaire', alt: 'Une lucarne en bois sur un toit de tuiles, des panneaux solaires au premier plan.' },
  },
]
