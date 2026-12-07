import { Router, type Request } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { adressesDeLaListe, doubleAuthEnPlace } from "../lib/acces-regles.js";
import { adressesAdmin, exigerAdministration } from "../lib/admin-finalyn.js";
import { env } from "../lib/env.js";
import { conflict, notFound } from "../lib/http-error.js";
import {
  accesAuxDiagnostics, adresseEnLigne, crediterLesMoisEchus, etatDeLaLicence, soldeDuCompte,
} from "../lib/licence.js";
import { DUREE_ABONNEMENT_MOIS, ajouterMois } from "../lib/licence-regles.js";
import { logger } from "../lib/logger.js";
import { mailConfigured, sendMail } from "../lib/mail.js";
import { confirmationCommande } from "../lib/mails-commande.js";
import { prisma } from "../lib/prisma.js";
import { avecReprise } from "../lib/reprise.js";
import { requireAuth } from "../middlewares/auth.js";
import { adminLimiter } from "../middlewares/rate-limit.js";
import { validateBody } from "../middlewares/validate.js";

/**
 * L'administration de Finalyn : ce qui ne se fait pas depuis un compte client.
 *
 * - les commandes : en confirmer une crédite le compte (un lot de diagnostics
 *   pour une commande à l'unité, un abonnement pour une commande Pro) ;
 * - les comptes : leur solde, un geste, un abonnement posé à la main (offre
 *   Entreprise, compte interne), un retrait ;
 * - l'adresse d'un diagnostic, que son propriétaire ne peut plus changer
 *   (lib/adresse-dossier.ts) : c'est ce que fait le support quand on lui écrit.
 *
 * Qui entre : un administrateur Finalyn dont la double authentification est en
 * place (lib/admin-finalyn.ts), vérifié en base à chaque requête, dans la
 * limite d'un quota par compte. Un refus est noté dans les logs du serveur.
 *
 * Ce qui reste : chaque geste s'écrit au journal (table journal_admin) dans la
 * transaction qui le fait. Pas de geste sans sa ligne, pas de ligne sans geste.
 */
const router = Router();
router.use(requireAuth);
router.use(adminLimiter);
router.use((req, _res, next) => {
  exigerAdministration(req.auth!.sub).then(() => next(), (e) => {
    logger.warn({ compte: req.auth!.sub, chemin: req.path, ip: req.ip }, "admin : accès refusé");
    next(e);
  });
});

const nomDe = (u: { firstName: string | null; lastName: string | null; email: string }) =>
  [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email;

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

// ------------------------------------------------------------------ journal

type ActionAdmin =
  | "COMMANDE_CONFIRMEE" | "COMMANDE_ANNULEE"
  | "DIAGNOSTICS_ACCORDES" | "DIAGNOSTICS_RETIRES"
  | "ABONNEMENT_OUVERT" | "ABONNEMENT_ARRETE"
  | "ADRESSE_CHANGEE";

/** Écrit un geste au journal, dans la transaction du geste. */
async function journaliser(
  tx: Prisma.TransactionClient, req: Request,
  ligne: { action: ActionAdmin; compteId?: string | null; cible: string; detail: string },
): Promise<void> {
  await tx.journalAdmin.create({
    data: {
      auteurId: req.auth!.sub, auteurEmail: req.auth!.email.slice(0, 200),
      action: ligne.action, compteId: ligne.compteId ?? null,
      cible: ligne.cible.slice(0, 300), detail: ligne.detail.slice(0, 700),
      ip: req.ip?.slice(0, 60) ?? null,
    },
  });
}

router.get("/journal", async (req, res) => {
  const compte = typeof req.query.compte === "string" ? req.query.compte.slice(0, 40) : "";
  const lignes = await prisma.journalAdmin.findMany({
    where: compte ? { compteId: compte } : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  res.json({ lignes });
});

/**
 * Qui a des droits par son rôle ou par les réglages du serveur : les comptes
 * qui ouvrent l'administration, et ceux qui créent sans compter. À relire de
 * temps en temps : un nom qui n'a rien à faire là se voit tout de suite.
 */
router.get("/acces", async (_req, res) => {
  const listees = adressesAdmin();
  const offertes = adressesDeLaListe(env.COMPTES_SANS_LIMITE);
  const choisir = {
    id: true, email: true, firstName: true, lastName: true, role: true, vuLe: true,
    twoFactorEnabled: true, twoFactorMethod: true, twoFactorSecret: true,
  } as const;
  const [admins, offerts] = await Promise.all([
    prisma.user.findMany({
      where: { OR: [{ role: "ADMIN" }, { email: { in: listees } }] },
      orderBy: { createdAt: "asc" }, take: 100, select: choisir,
    }),
    prisma.user.findMany({ where: { email: { in: offertes } }, orderBy: { createdAt: "asc" }, select: choisir }),
  ]);
  // Le secret de la double authentification ne sort jamais d'ici : seul « en place ou non ».
  const lire = (u: (typeof admins)[number]) => ({
    id: u.id, email: u.email, nom: nomDe(u), vuLe: u.vuLe, doubleAuth: doubleAuthEnPlace(u),
    parRole: u.role === "ADMIN", parReglage: listees.includes(u.email.toLowerCase()),
  });
  const aUnCompte = (liste: { email: string }[]) => (adresse: string) => liste.some((u) => u.email.toLowerCase() === adresse);
  res.json({
    administrateurs: admins.map(lire),
    /** Adresses de FINALYN_ADMINS sans compte : réservées, personne ne peut les prendre par mot de passe. */
    adminsSansCompte: listees.filter((a) => !aUnCompte(admins)(a)),
    sansLimite: offerts.map(lire),
    sansLimiteSansCompte: offertes.filter((a) => !aUnCompte(offerts)(a)),
  });
});

// ---------------------------------------------------------------- commandes

/** Le compte d'une commande : celui qui l'a passée, sinon celui de son adresse e-mail. */
async function compteDeLaCommande(c: { userId: string | null; email: string }) {
  const choisir = { id: true, email: true, firstName: true, lastName: true } as const;
  if (c.userId) {
    const u = await prisma.user.findUnique({ where: { id: c.userId }, select: choisir });
    if (u) return u;
  }
  return prisma.user.findUnique({ where: { email: c.email.toLowerCase() }, select: choisir });
}

router.get("/commandes", async (_req, res) => {
  const commandes = await prisma.commande.findMany({ orderBy: { createdAt: "desc" }, take: 150 });
  const lues = await Promise.all(commandes.map(async (c) => {
    const compte = await compteDeLaCommande(c);
    return { ...c, compte: compte ? { id: compte.id, email: compte.email, nom: nomDe(compte) } : null };
  }));
  res.json({ commandes: lues, mailConfigured: mailConfigured() });
});

const confirmerSchema = z.object({
  /** Écrire au client que ses diagnostics sont disponibles. */
  prevenir: z.boolean().default(true),
});

router.post("/commandes/:id/confirmer", validateBody(confirmerSchema), async (req, res) => {
  const { prevenir } = req.body as z.infer<typeof confirmerSchema>;
  const commande = await prisma.commande.findUnique({ where: { id: req.params.id } });
  if (!commande) throw notFound("Commande introuvable.");
  if (commande.statut !== "RECUE") throw conflict("Cette commande a déjà été traitée.");
  const compte = await compteDeLaCommande(commande);
  if (!compte) {
    throw conflict(`Aucun compte Diagly n'utilise l'adresse ${commande.email}. Le client doit créer son compte avec cette adresse ; sinon, créditez son compte à la main.`);
  }

  const maintenant = new Date();
  await avecReprise(() => prisma.$transaction(async (tx) => {
    // Conditionnel : deux clics, ou deux personnes, ne créditent qu'une fois.
    const prise = await tx.commande.updateMany({
      where: { id: commande.id, statut: "RECUE" },
      data: { statut: "CONFIRMEE", traiteeLe: maintenant, userId: compte.id },
    });
    if (prise.count !== 1) throw conflict("Cette commande vient d'être traitée.");
    if (commande.offre === "PRO") {
      await tx.abonnement.create({
        data: {
          userId: compte.id, parMois: commande.quantite, debut: maintenant,
          fin: ajouterMois(maintenant, DUREE_ABONNEMENT_MOIS), commandeId: commande.id, auteurId: req.auth!.sub,
        },
      });
    } else {
      await tx.lotDeDiagnostics.create({
        data: {
          userId: compte.id, quantite: commande.quantite, restant: commande.quantite,
          origine: "COMMANDE", commandeId: commande.id, auteurId: req.auth!.sub,
        },
      });
    }
    await journaliser(tx, req, {
      action: "COMMANDE_CONFIRMEE", compteId: compte.id, cible: `${commande.reference} · ${compte.email}`,
      detail: commande.offre === "PRO"
        ? `Abonnement ouvert : ${pluriel(commande.quantite, "diagnostic", "diagnostics")} par mois pendant ${DUREE_ABONNEMENT_MOIS} mois.`
        : `${pluriel(commande.quantite, "diagnostic crédité", "diagnostics crédités")}.`,
    });
  }));
  // Le premier mois d'un abonnement est crédité tout de suite, sans attendre la lecture du solde.
  await crediterLesMoisEchus([compte.id], new Date());
  logger.info({ commande: commande.reference, compte: compte.id, par: req.auth!.sub }, "admin : commande confirmée, compte crédité");

  let prevenu = false;
  if (prevenir) {
    prevenu = await sendMail(confirmationCommande(commande));
    if (!prevenu) logger.warn({ commande: commande.reference }, "admin : e-mail de confirmation non envoyé");
  }
  res.json({ ok: true, prevenu });
});

router.post("/commandes/:id/annuler", async (req, res) => {
  const commande = await prisma.commande.findUnique({
    where: { id: req.params.id },
    select: { id: true, reference: true, email: true, userId: true },
  });
  if (!commande) throw notFound("Commande introuvable.");
  await prisma.$transaction(async (tx) => {
    const prise = await tx.commande.updateMany({
      where: { id: commande.id, statut: "RECUE" },
      data: { statut: "ANNULEE", traiteeLe: new Date() },
    });
    if (prise.count !== 1) throw conflict("Cette commande n'est plus en attente : elle ne s'annule pas ici.");
    await journaliser(tx, req, {
      action: "COMMANDE_ANNULEE", compteId: commande.userId, cible: `${commande.reference} · ${commande.email}`,
      detail: "Commande annulée : rien n'est crédité.",
    });
  });
  logger.info({ commande: commande.reference, par: req.auth!.sub }, "admin : commande annulée");
  res.json({ ok: true });
});

// ------------------------------------------------------------------ comptes

router.get("/comptes", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
  const personnes = await prisma.user.findMany({
    where: q
      ? { OR: [{ email: { contains: q } }, { firstName: { contains: q } }, { lastName: { contains: q } }, { companyName: { contains: q } }] }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 40,
    select: {
      id: true, email: true, firstName: true, lastName: true, companyName: true, createdAt: true,
      organization: { select: { name: true } },
      _count: { select: { projects: true } },
    },
  });
  const comptes = [];
  for (const u of personnes) {
    const acces = await accesAuxDiagnostics(u.id);
    comptes.push({
      id: u.id, email: u.email, nom: nomDe(u), societe: u.companyName, organisation: u.organization?.name ?? null,
      creeLe: u.createdAt, dossiers: u._count.projects,
      illimite: acces.illimite, interne: acces.interne, offert: acces.offert,
      solde: acces.illimite ? 0 : await soldeDuCompte(acces.titulaires),
    });
  }
  res.json({ comptes });
});

async function compteOuErreur(id: string) {
  const u = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true, email: true, firstName: true, lastName: true, companyName: true, createdAt: true,
      organization: { select: { name: true } },
    },
  });
  if (!u) throw notFound("Compte introuvable.");
  return u;
}

router.get("/comptes/:id", async (req, res) => {
  const u = await compteOuErreur(req.params.id);
  const [licence, acces, commandes] = await Promise.all([
    etatDeLaLicence(u.id),
    accesAuxDiagnostics(u.id),
    prisma.commande.findMany({
      where: { OR: [{ userId: u.id }, { email: u.email }] },
      orderBy: { createdAt: "desc" }, take: 20,
      select: { id: true, reference: true, offre: true, quantite: true, prixUnitaire: true, statut: true, createdAt: true },
    }),
  ]);
  res.json({
    compte: {
      id: u.id, email: u.email, nom: nomDe(u), societe: u.companyName,
      organisation: u.organization?.name ?? null, creeLe: u.createdAt, interne: acces.interne, offert: acces.offert,
    },
    licence,
    commandes,
  });
});

const lotSchema = z.object({
  quantite: z.number().int().min(1).max(500),
  note: z.string().trim().max(300).optional(),
});

/** Un geste : des diagnostics accordés à la main, sans échéance. */
router.post("/comptes/:id/lots", validateBody(lotSchema), async (req, res) => {
  const u = await compteOuErreur(req.params.id);
  const { quantite, note } = req.body as z.infer<typeof lotSchema>;
  const lot = await prisma.$transaction(async (tx) => {
    const cree = await tx.lotDeDiagnostics.create({
      data: { userId: u.id, quantite, restant: quantite, origine: "GESTE", note: note || null, auteurId: req.auth!.sub },
    });
    await journaliser(tx, req, {
      action: "DIAGNOSTICS_ACCORDES", compteId: u.id, cible: u.email,
      detail: `${pluriel(quantite, "diagnostic accordé", "diagnostics accordés")}.${note ? ` Note : ${note}` : ""}`,
    });
    return cree;
  });
  logger.info({ compte: u.id, quantite, lot: lot.id, par: req.auth!.sub }, "admin : diagnostics accordés");
  res.status(201).json({ ok: true });
});

/** Retire ce qui reste d'un lot. Ce qui a déjà servi reste compté. */
router.post("/lots/:id/retirer", async (req, res) => {
  const lot = await prisma.lotDeDiagnostics.findUnique({ where: { id: req.params.id } });
  if (!lot) throw notFound("Lot introuvable.");
  if (lot.restant === 0) throw conflict("Il ne reste rien à retirer dans ce lot.");
  const titulaire = await prisma.user.findUnique({ where: { id: lot.userId }, select: { email: true } });
  const jour = new Date().toLocaleDateString("fr-CH", { timeZone: "Europe/Zurich" });
  const note = [lot.note, `${lot.restant} retiré${lot.restant > 1 ? "s" : ""} le ${jour}`].filter(Boolean).join(" · ").slice(0, 300);
  await prisma.$transaction(async (tx) => {
    // Conditionnel : si un diagnostic vient d'être créé sur ce lot, le compte n'est plus celui qu'on a lu.
    const pris = await tx.lotDeDiagnostics.updateMany({ where: { id: lot.id, restant: lot.restant }, data: { restant: 0, note } });
    if (pris.count !== 1) throw conflict("Ce lot vient de changer. Rouvrez le compte et recommencez.");
    await journaliser(tx, req, {
      action: "DIAGNOSTICS_RETIRES", compteId: lot.userId, cible: titulaire?.email ?? lot.userId,
      detail: `${pluriel(lot.restant, "diagnostic retiré", "diagnostics retirés")} d'un lot de ${lot.quantite}.`,
    });
  });
  logger.info({ compte: lot.userId, lot: lot.id, retires: lot.restant, par: req.auth!.sub }, "admin : diagnostics retirés");
  res.json({ ok: true });
});

const abonnementSchema = z.object({
  /** Diagnostics par mois. null : sans limite. */
  parMois: z.number().int().min(1).max(1000).nullable(),
  /** La durée, en mois. null : sans terme. */
  mois: z.number().int().min(1).max(120).nullable(),
  note: z.string().trim().max(300).optional(),
});

const rythme = (parMois: number | null) =>
  parMois === null ? "sans limite de diagnostics" : `${pluriel(parMois, "diagnostic", "diagnostics")} par mois`;

/** Un abonnement posé à la main : offre Entreprise, renouvellement, compte interne. */
router.post("/comptes/:id/abonnements", validateBody(abonnementSchema), async (req, res) => {
  const u = await compteOuErreur(req.params.id);
  const { parMois, mois, note } = req.body as z.infer<typeof abonnementSchema>;
  const maintenant = new Date();
  const abonnement = await prisma.$transaction(async (tx) => {
    const cree = await tx.abonnement.create({
      data: {
        userId: u.id, parMois, debut: maintenant, fin: mois === null ? null : ajouterMois(maintenant, mois),
        note: note || null, auteurId: req.auth!.sub,
      },
    });
    await journaliser(tx, req, {
      action: "ABONNEMENT_OUVERT", compteId: u.id, cible: u.email,
      detail: `Abonnement ouvert : ${rythme(parMois)}, ${mois === null ? "sans terme" : `pendant ${mois} mois`}.${note ? ` Note : ${note}` : ""}`,
    });
    return cree;
  });
  await crediterLesMoisEchus([u.id], new Date());
  logger.info({ compte: u.id, abonnement: abonnement.id, parMois, mois, par: req.auth!.sub }, "admin : abonnement ouvert");
  res.status(201).json({ ok: true });
});

/** Arrête un abonnement : plus aucun mois n'est crédité, et ce qu'il avait crédité sans être utilisé est retiré. */
router.post("/abonnements/:id/arreter", async (req, res) => {
  const abonnement = await prisma.abonnement.findUnique({ where: { id: req.params.id } });
  if (!abonnement) throw notFound("Abonnement introuvable.");
  if (abonnement.arreteLe) throw conflict("Cet abonnement est déjà arrêté.");
  const titulaire = await prisma.user.findUnique({ where: { id: abonnement.userId }, select: { email: true } });
  const maintenant = new Date();
  await prisma.$transaction(async (tx) => {
    const pris = await tx.abonnement.updateMany({ where: { id: abonnement.id, arreteLe: null }, data: { arreteLe: maintenant } });
    if (pris.count !== 1) throw conflict("Cet abonnement est déjà arrêté.");
    await tx.lotDeDiagnostics.updateMany({
      where: { abonnementId: abonnement.id, restant: { gt: 0 }, OR: [{ expireLe: null }, { expireLe: { gt: maintenant } }] },
      data: { expireLe: maintenant },
    });
    await journaliser(tx, req, {
      action: "ABONNEMENT_ARRETE", compteId: abonnement.userId, cible: titulaire?.email ?? abonnement.userId,
      detail: `Abonnement arrêté (${rythme(abonnement.parMois)}).`,
    });
  });
  logger.info({ compte: abonnement.userId, abonnement: abonnement.id, par: req.auth!.sub }, "admin : abonnement arrêté");
  res.json({ ok: true });
});

// -------------------------------------------------------------- diagnostics

router.get("/diagnostics", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
  if (q.length < 2) { res.json({ diagnostics: [] }); return; }
  const dossiers = await prisma.project.findMany({
    where: { OR: [{ name: { contains: q } }, { address: { contains: q } }, { city: { contains: q } }, { owner: { email: { contains: q } } }] },
    orderBy: { updatedAt: "desc" },
    take: 30,
    select: {
      id: true, name: true, address: true, postalCode: true, city: true, canton: true, createdAt: true,
      owner: { select: { email: true, firstName: true, lastName: true } },
    },
  });
  res.json({
    diagnostics: dossiers.map(({ owner, ...d }) => ({ ...d, proprietaire: { email: owner.email, nom: nomDe(owner) } })),
  });
});

const adresseSchema = z.object({
  address: z.string().trim().min(1).max(255),
  postalCode: z.string().trim().max(10),
  city: z.string().trim().min(1).max(150),
  canton: z.string().trim().min(1).max(50),
});

/**
 * Change l'adresse d'un diagnostic, à la demande de son propriétaire.
 *
 * Les données tirées de l'ancienne adresse (coordonnées, identifiants du
 * registre, contraintes du terrain) sont effacées : la fiche les relit pour la
 * nouvelle à sa prochaine ouverture. Les dimensions saisies restent : c'est au
 * client de les revoir si le bâtiment n'est plus le même.
 */
router.put("/diagnostics/:id/adresse", validateBody(adresseSchema), async (req, res) => {
  const adresse = req.body as z.infer<typeof adresseSchema>;
  const avant = await prisma.project.findUnique({
    where: { id: req.params.id },
    select: {
      id: true, name: true, address: true, postalCode: true, city: true, canton: true,
      owner: { select: { id: true, email: true } },
    },
  });
  if (!avant) throw notFound("Diagnostic introuvable.");
  const enLigne = (a: { address: string; postalCode: string | null; city: string; canton: string }) => `${adresseEnLigne(a)} (${a.canton})`;
  const project = await prisma.$transaction(async (tx) => {
    const change = await tx.project.update({
      where: { id: avant.id },
      data: {
        ...adresse, postalCode: adresse.postalCode || null,
        east: null, north: null, egid: null, egrid: null, geoSource: null, geoFetchedAt: null, geoData: Prisma.JsonNull,
      },
      select: { id: true, name: true, address: true, postalCode: true, city: true, canton: true },
    });
    await journaliser(tx, req, {
      action: "ADRESSE_CHANGEE", compteId: avant.owner.id, cible: `${avant.name} · ${avant.owner.email}`,
      detail: `Adresse changée : « ${enLigne(avant)} » devient « ${enLigne(change)} ».`,
    });
    return change;
  });
  logger.info({ diagnostic: avant.id, par: req.auth!.sub }, "admin : adresse d'un diagnostic changée");
  res.json({ project });
});

export default router;
