/**
 * Le contenu de la page Sécurité (/securite). Rien n'est brodé : chaque phrase
 * décrit une mesure qui existe dans le code ou dans l'installation de
 * production, relevée le 30 novembre 2026 (server/src/index.ts pour les
 * en-têtes et les fichiers, routes/auth.ts pour la connexion, lib/org-context.ts
 * pour le cloisonnement, DEPLOIEMENT.md pour l'hébergement). Ce qui n'a pas pu
 * être vérifié (chiffrement au repos, certification) n'est pas affirmé.
 */

/** Les six principes, en cartes : une clé d'icône (PageSecurite.tsx), un titre, une phrase. */
export const PRINCIPES: { icone: 'suisse' | 'connexion' | 'bureau' | 'liens' | 'traceurs' | 'donnees'; titre: string; texte: string }[] = [
  { icone: 'suisse', titre: 'Hébergé en Suisse', texte: 'Le site, l’application et la base de données tournent chez Infomaniak, en Suisse. La base est sauvegardée automatiquement.' },
  { icone: 'connexion', titre: 'Une connexion protégée', texte: 'Double authentification par application ou par code reçu par e-mail. Votre mot de passe n’est jamais conservé en clair.' },
  { icone: 'bureau', titre: 'Chaque bureau chez soi', texte: 'Un bureau ne voit que ses dossiers. Chaque membre y a son rôle : propriétaire, administrateur, membre ou lecture seule.' },
  { icone: 'liens', titre: 'Des liens maîtrisés', texte: 'Les plans s’ouvrent par des liens signés qui expirent. Le lien de partage d’un rapport est en lecture seule, et vous le révoquez quand vous voulez.' },
  { icone: 'traceurs', titre: 'Aucun traceur', texte: 'Ni publicité, ni mesure d’audience, ni script venu d’ailleurs : le site et l’application ne chargent que le code de Diagly.' },
  { icone: 'donnees', titre: 'Vos données restent les vôtres', texte: 'Vous exportez vos diagnostics en Excel, CSV ou JSON, et vous supprimez votre compte vous-même, avec ses dossiers.' },
]

/** Le détail, partie par partie : un titre court à gauche, des lignes à droite. */
export const DETAILS: { titre: string; lignes: { quoi: string; texte: string }[] }[] = [
  {
    titre: 'L’hébergement',
    lignes: [
      { quoi: 'Où', texte: 'Chez Infomaniak Network SA, en Suisse : l’application, la base de données et les fichiers au même endroit.' },
      { quoi: 'Les sauvegardes', texte: 'La base de données est sauvegardée automatiquement par l’hébergeur.' },
      { quoi: 'Le transport', texte: 'Tout passe par une connexion chiffrée (HTTPS), que le navigateur est tenu d’utiliser.' },
    ],
  },
  {
    titre: 'La connexion',
    lignes: [
      { quoi: 'Le mot de passe', texte: 'Seule son empreinte est conservée (bcrypt). Personne chez Diagly ne peut le lire.' },
      { quoi: 'La double authentification', texte: 'Par une application d’authentification ou par un code envoyé par e-mail. Vous pouvez aussi vous connecter avec Google ou Apple.' },
      { quoi: 'Les sessions', texte: 'Elles sont de courte durée et se renouvellent toutes seules. Se déconnecter ou changer de mot de passe ferme les sessions ouvertes.' },
      { quoi: 'Les tentatives', texte: 'Les essais de connexion, de code et de réinitialisation du mot de passe sont limités.' },
    ],
  },
  {
    titre: 'Les accès',
    lignes: [
      { quoi: 'Le cloisonnement', texte: 'Chaque requête est limitée aux dossiers de votre bureau, ou aux vôtres si vous travaillez seul.' },
      { quoi: 'Les rôles', texte: 'Propriétaire, administrateur, membre, lecture seule : chacun a les droits de son rôle.' },
      { quoi: 'Les clés d’API', texte: 'Elles sont conservées sous forme d’empreinte, soumises à un quota, et leurs appels sont journalisés.' },
    ],
  },
  {
    titre: 'Les fichiers et le partage',
    lignes: [
      { quoi: 'Les plans', texte: 'Ils s’ouvrent par un lien signé, remis aux seuls utilisateurs connectés, et qui expire au bout de 30 jours.' },
      { quoi: 'Le rapport partagé', texte: 'Son lien s’ouvre sans compte, en lecture seule, pour qui le détient. Vous le révoquez depuis le dossier.' },
      { quoi: 'Le relevé hors connexion', texte: 'Le dossier préparé pour le terrain est gardé sur votre appareil, puis envoyé au retour du réseau.' },
    ],
  },
  {
    titre: 'L’intelligence artificielle',
    lignes: [
      { quoi: 'Ce qui est transmis', texte: 'Quand vous utilisez une fonction d’IA, le contenu concerné (texte du dossier, plan ou photo) est transmis à Anthropic, dont Diagly utilise les modèles Claude. Ce traitement a lieu hors de Suisse.' },
      { quoi: 'Quand', texte: 'Seulement pour la lecture des plans, le Guide IA, l’assistant et l’import d’un document. Le Guide IA se règle sur « Sans guide ».' },
      { quoi: 'Qui décide', texte: 'L’IA propose. Rien n’entre dans les totaux avant votre validation.' },
    ],
  },
  {
    titre: 'En toute franchise',
    lignes: [
      { quoi: 'Où nous en sommes', texte: 'Diagly est en phase de test, avant sa mise en ligne en 2027. Nous ne revendiquons aucune certification.' },
      { quoi: 'Signaler une faille', texte: 'Écrivez-nous : nous répondons, et nous corrigeons.' },
    ],
  },
]
