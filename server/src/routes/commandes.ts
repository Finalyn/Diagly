import { Router } from "express";
import rateLimit from "express-rate-limit";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";
import { mailConfigured, sendMail } from "../lib/mail.js";
import { dateSuisse } from "../lib/heure-suisse.js";
import { accuseCommande, avisCommande } from "../lib/mails-commande.js";
import { prixUnitaire } from "../lib/tarifs.js";
import { requireAuth } from "../middlewares/auth.js";

/**
 * La commande en ligne de diagly.ch (page Offres, puis /commander).
 *
 * Il faut un compte pour commander (Jack, 1er décembre 2026) : la commande est
 * rattachée à la personne connectée. Aucun paiement ici : la commande est
 * enregistrée, le client en reçoit l'accusé, l'équipe l'avis. Finalyn la
 * confirme ensuite par écrit et envoie la facture (conditions de vente : la
 * commande est conclue à cette confirmation). Le prix vient du serveur
 * (lib/tarifs.ts), jamais du navigateur.
 */

const router = Router();
router.use(requireAuth);

const limiteur = rateLimit({
  windowMs: 60 * 60_000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de commandes depuis cette adresse, réessayez plus tard." },
});

const commandeSchema = z.object({
  offre: z.enum(["UNITE", "PRO"]),
  quantite: z.coerce.number().int().min(1).max(50),
  societe: z.string().trim().min(2).max(150),
  adresse: z.string().trim().min(3).max(200),
  npa: z.string().trim().min(4).max(10),
  localite: z.string().trim().min(2).max(100),
  nom: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  telephone: z.string().trim().max(40).optional(),
  referenceClient: z.string().trim().max(100).optional(),
  message: z.string().trim().max(2000).optional(),
  /** Les conditions de vente : la commande ne part pas sans. */
  conditions: z.literal(true),
});

/** « CMD-20261201-K7QX » : la date du jour, puis quatre caractères sans ambiguïté. */
function referenceDeCommande(): string {
  const lettres = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const fin = Array.from(randomBytes(4), (o) => lettres[o % lettres.length]).join("");
  return `CMD-${dateSuisse(new Date()).replace(/-/g, "")}-${fin}`;
}

/** POST /api/commandes : enregistrer la commande de la personne connectée. */
router.post("/", limiteur, async (req, res) => {
  const lu = commandeSchema.safeParse(req.body);
  if (!lu.success) return res.status(400).json({ error: "Informations incomplètes ou invalides." });
  const b = lu.data;

  const prix = prixUnitaire(b.offre, b.quantite);
  if (prix === null) return res.status(400).json({ error: "Cette quantité ne se commande pas en ligne : demandez un devis." });

  const compte = await prisma.user.findUnique({ where: { id: req.auth!.sub }, select: { id: true, email: true } });
  if (!compte) return res.status(401).json({ error: "Compte introuvable. Reconnectez-vous." });

  const donnees = {
    userId: compte.id,
    offre: b.offre, quantite: b.quantite, prixUnitaire: prix,
    societe: b.societe, adresse: b.adresse, npa: b.npa, localite: b.localite,
    nom: b.nom, email: b.email.toLowerCase(), telephone: b.telephone || null,
    referenceClient: b.referenceClient || null, message: b.message || null,
    conditionsAccepteesLe: new Date(),
  };
  // La référence est tirée au hasard : en cas de doublon, on en tire une autre.
  let commande;
  for (let essai = 0; !commande; essai++) {
    try {
      commande = await prisma.commande.create({ data: { ...donnees, reference: referenceDeCommande() } });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") || essai >= 4) throw e;
    }
  }

  for (const m of [accuseCommande(commande), avisCommande(commande, compte.email)]) {
    void sendMail(m).then((ok) => { if (!ok) logger.warn({ to: m.to, subject: m.subject }, "commandes : e-mail non envoyé"); });
  }
  logger.info({ commande: commande.reference, offre: commande.offre, quantite: commande.quantite, compte: compte.id }, "commandes : commande enregistrée");

  // `mail` : la page ne promet l'accusé par e-mail que si le serveur sait l'envoyer.
  res.status(201).json({ ok: true, reference: commande.reference, prixUnitaire: prix, mail: mailConfigured() });
});

export default router;
