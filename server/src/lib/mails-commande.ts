/**
 * Les e-mails d'une commande passée sur le site : l'accusé de réception pour
 * le client, et l'avis pour l'équipe, qui confirme et envoie la facture.
 *
 * Même gabarit que les e-mails des démos (mails-demo.ts) : le logo, une carte
 * blanche, la commande en encadré.
 */
import { env } from "./env.js";
import { gabaritDemo, texte, type Contenu } from "./mails-demo.js";
import { francs, libelleCommande, type Offre } from "./tarifs.js";

export interface CommandePourMail {
  reference: string;
  offre: string;
  quantite: number;
  prixUnitaire: number;
  societe: string;
  adresse: string;
  npa: string;
  localite: string;
  nom: string;
  email: string;
  telephone: string | null;
  referenceClient: string | null;
  message: string | null;
}

export interface MailCommande {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

const site = () => env.APP_URL.replace(/\/$/, "");
const prenom = (nom: string) => nom.trim().split(/\s+/)[0] ?? nom;
const echapper = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Les lignes de la commande : ce qui est commandé et à quel prix. */
function lignes(c: CommandePourMail): [string, string][] {
  const offre = c.offre as Offre;
  const total = c.prixUnitaire * c.quantite;
  return [
    ["Référence", echapper(c.reference)],
    ["Commande", echapper(libelleCommande(offre, c.quantite))],
    ["Prix", `${francs(c.prixUnitaire)} par diagnostic`],
    offre === "PRO" ? ["Soit", `${francs(total)} par mois, pendant 12 mois`] : ["Total", francs(total)],
    ["Facturation", `${echapper(c.societe)}<br>${echapper(c.adresse)}<br>${echapper(c.npa)} ${echapper(c.localite)}`],
    ...(c.referenceClient ? [["Votre référence", echapper(c.referenceClient)] as [string, string]] : []),
  ];
}

/** Au client : sa commande est enregistrée, la confirmation et la facture suivent. */
export function accuseCommande(c: CommandePourMail): MailCommande {
  const contenu: Contenu = {
    surtitre: "Commande enregistrée",
    titre: `Merci ${echapper(prenom(c.nom))}, votre commande est enregistrée`,
    paragraphes: [
      "Nous la confirmons par e-mail, avec la facture et sa QR-facture, à régler par virement.",
      "Dès cette confirmation, vos diagnostics sont disponibles dans votre compte.",
    ],
    details: lignes(c),
    bouton: { libelle: "Ouvrir Diagly", url: `${site()}/app/dashboard` },
    apres: [
      "Les prix sont en francs suisses ; la TVA applicable figure sur la facture.",
      "Une question, une correction ? Répondez simplement à ce message.",
    ],
    pied: "Vous recevez ce message parce qu’une commande a été passée sur diagly.ch, depuis votre compte, avec cette adresse.",
  };
  return {
    to: c.email,
    subject: `Votre commande Diagly ${c.reference}`,
    html: gabaritDemo(contenu),
    text: texte(contenu),
    replyTo: env.COMMANDES_EMAIL,
  };
}

/**
 * Au client : Finalyn a confirmé sa commande, ses diagnostics sont sur son
 * compte (routes/admin.ts). La facture part à part, de la main de Finalyn.
 */
export function confirmationCommande(c: CommandePourMail): MailCommande {
  const abonnement = c.offre === "PRO";
  const diag = c.quantite > 1 ? "diagnostics" : "diagnostic";
  const contenu: Contenu = {
    surtitre: "Commande confirmée",
    titre: abonnement
      ? `${echapper(prenom(c.nom))}, votre abonnement est ouvert`
      : `${echapper(prenom(c.nom))}, ${c.quantite > 1 ? "vos diagnostics sont disponibles" : "votre diagnostic est disponible"}`,
    paragraphes: [
      abonnement
        ? `Votre compte reçoit ${c.quantite} ${diag} chaque mois, pendant 12 mois. Ceux du premier mois sont disponibles dès maintenant.`
        : `Votre compte est crédité de ${c.quantite} ${diag}. Chaque diagnostic créé en utilise un.`,
      "La facture, avec sa QR-facture, vous parvient par e-mail.",
    ],
    details: lignes(c),
    bouton: { libelle: "Créer un diagnostic", url: `${site()}/app/projects/new` },
    apres: ["Une question ? Répondez simplement à ce message."],
    pied: "Vous recevez ce message parce qu’une commande passée sur diagly.ch, depuis votre compte, vient d’être confirmée.",
  };
  return {
    to: c.email,
    subject: `Commande ${c.reference} confirmée`,
    html: gabaritDemo(contenu),
    text: texte(contenu),
    replyTo: env.COMMANDES_EMAIL,
  };
}

/** À l'équipe : une commande est arrivée, à confirmer et à facturer. `compte` : l'e-mail du compte qui a commandé. */
export function avisCommande(c: CommandePourMail, compte: string): MailCommande {
  const contenu: Contenu = {
    surtitre: "Nouvelle commande",
    titre: `${echapper(c.societe)} : ${echapper(libelleCommande(c.offre as Offre, c.quantite))}`,
    paragraphes: [
      "Une commande vient d’être passée sur le site. Elle reste à facturer, et à confirmer dans Diagly : c’est la confirmation qui crédite le compte du client.",
    ],
    bouton: { libelle: "Ouvrir les commandes", url: `${site()}/app/admin` },
    details: [
      ...lignes(c),
      ["Contact", `${echapper(c.nom)}<br>${echapper(c.email)}${c.telephone ? `<br>${echapper(c.telephone)}` : ""}`],
      ["Compte Diagly", echapper(compte)],
      ...(c.message ? [["Message", echapper(c.message).replace(/\n/g, "<br>")] as [string, string]] : []),
    ],
    pied: "Répondre à ce message écrit au client.",
  };
  return {
    to: env.COMMANDES_EMAIL,
    subject: `Commande ${c.reference} : ${c.societe}`,
    html: gabaritDemo(contenu),
    text: texte(contenu),
    replyTo: c.email,
  };
}
