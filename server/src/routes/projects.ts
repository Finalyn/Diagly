import { Router } from "express";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { BuildingType, Prisma, ProjectStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { notifierSansAttendre } from "../lib/notifications.js";
import { requireAuth } from "../middlewares/auth.js";
import { validateBody } from "../middlewares/validate.js";
import { HttpError, notFound, badRequest } from "../lib/http-error.js";
import { fireEvent } from "../lib/webhook.js";
import { ownerScopeFor } from "../lib/org-context.js";
import { blockViewerWrites } from "../middlewares/org.js";
import { comptagesSchema } from "../lib/comptages.js";
import { accesAuxDiagnostics, adresseEnLigne, debiterUnDiagnostic } from "../lib/licence.js";
import { champsVerrouillesTouches, MESSAGE_ADRESSE_VERROUILLEE } from "../lib/adresse-dossier.js";
import { avecReprise } from "../lib/reprise.js";

const router = Router();
router.use(requireAuth);
router.use(blockViewerWrites);

/**
 * Les typologies sont stockées en JSON : Prisma veut une valeur JSON explicite, et
 * `null` doit passer par JsonNull pour vider la colonne plutôt qu'ignorer le champ.
 */
function typologiesPourPrisma(v: Record<string, number> | null | undefined) {
  if (v === undefined) return {};
  return { apartmentTypes: v === null ? Prisma.JsonNull : (v as Prisma.InputJsonValue) };
}

/**
 * L'apparence du dossier, prête pour Prisma.
 *
 * Absente de la requête : on n'y touche pas. Explicitement null : le dossier
 * repasse sur les réglages de l'utilisateur, et c'est JsonNull qu'il faut
 * écrire, pas DbNull, pour que la colonne porte bien « rien » et non « vide ».
 */
function apparencePourPrisma(v: unknown) {
  if (v === undefined) return {};
  return { reportBranding: v === null ? Prisma.JsonNull : (v as Prisma.InputJsonValue) };
}

/**
 * Les éléments comptés du dossier, prêts pour Prisma. Même règle que
 * l'apparence : absents, on n'y touche pas ; null, on vide la colonne.
 */
function comptagesPourPrisma(v: unknown) {
  if (v === undefined) return {};
  return { comptages: v === null ? Prisma.JsonNull : (v as Prisma.InputJsonValue) };
}

/** Les sources des dimensions et les majorations : même règle que l'apparence. */
function jsonPourPrisma<K extends "sources" | "majorations" | "batiments">(cle: K, v: unknown) {
  if (v === undefined) return {};
  return { [cle]: v === null ? Prisma.JsonNull : (v as Prisma.InputJsonValue) } as Record<K, Prisma.InputJsonValue | typeof Prisma.JsonNull>;
}

const sourceDimension = z.object({
  source: z.enum(["plans", "registre", "saisie", "defaut"]),
  valeur: z.number().nullable().optional(),
  majLe: z.string().max(40).optional(),
}).strict();

/** Les dimensions dont la fiche peut dire la source. */
const sourcesSchema = z.partialRecord(
  z.enum(["floorArea", "builtArea", "facadeArea", "perimeter", "nbFloors", "floorHeight", "windowPct", "roofArea", "nbApartments", "nbStaircases"]),
  sourceDimension,
);

const majorationsSchema = z.object({
  installation: z.object({
    pct: z.number().min(0).max(100).nullable(),
    minimum: z.number().min(0).max(10_000_000).nullable(),
  }).strict().nullable().optional(),
  frais: z.array(z.object({
    libelle: z.string().min(1).max(120),
    pct: z.number().min(0).max(100).nullable(),
    montant: z.number().min(0).max(10_000_000).nullable(),
  }).strict()).max(12).optional(),
  /** Prix d'un poste de chantier propre à ce dossier, déjà indexé : { "211.1": 32 }. */
  prixPostes: z.record(z.string().min(1).max(40), z.number().min(0).max(10_000_000)).optional(),
}).strict();

/** Vérifie que l'opération (si fournie) est accessible (parc de l'organisation ou compte solo). */
async function assertOperationOwnership(operationId: string | null | undefined, ownerId: string) {
  if (!operationId) return;
  const op = await prisma.operation.findFirst({ where: { id: operationId, ...(await ownerScopeFor(ownerId)) } });
  if (!op) throw badRequest("Operation not found");
}

const projectBaseSchema = z.object({
  name: z.string().min(1).max(255),
  // L'adresse peut rester vide : un dossier ouvert depuis l'outil Métrés naît
  // d'un dépôt de plans, avant que l'analyse n'ait lu l'adresse au cartouche.
  // Le formulaire de création, lui, continue de l'exiger.
  address: z.string().max(255),
  postalCode: z.string().max(10).optional(),
  city: z.string().max(150),
  canton: z.string().min(1).max(50),
  parcelNumber: z.string().max(50).optional(),
  operationId: z.string().optional().nullable(),
  buildingType: z.nativeEnum(BuildingType),
  roofType: z.enum(['PLATE', 'PENTE', 'MIXTE']).nullable().optional(),
  yearBuilt: z.number().int().min(1500).max(2100).optional(),
  renovationYear: z.number().int().min(1500).max(2100).optional(),
  nbApartments: z.number().int().min(0).optional(),
  renovatedApartments: z.number().int().min(0).max(10_000).nullable().optional(),
  // Typologies suisses : « 1.5 », « 2.5 »… en clef, nombre de logements en valeur.
  apartmentTypes: z.record(z.string().regex(/^[0-9]+(\.5)?$/), z.number().int().min(0).max(10_000))
    .nullable().optional(),
  nbFloors: z.number().int().min(0).nullable().optional(),
  floorHeight: z.number().positive().nullable().optional(),
  nbStaircases: z.number().int().min(0).nullable().optional(),
  floorArea: z.number().positive().nullable().optional(),
  builtArea: z.number().positive().nullable().optional(),
  facadeArea: z.number().positive().nullable().optional(),
  terrainArea: z.number().positive().nullable().optional(),
  perimeter: z.number().positive().nullable().optional(),
  roofArea: z.number().positive().nullable().optional(),
  windowPct: z.number().min(0).max(100).optional(),
  honoraryPct: z.number().min(0).max(100).optional(),
  reservePct: z.number().min(0).max(100).optional(),
  /** Référence de la photo de garde (releveId:empreinte), ou null pour la règle par défaut. */
  photoDeGarde: z.string().max(255).nullable().optional(),
  /**
   * Apparence propre a ce dossier. Memes regles que le logo des preferences :
   * seulement une image en data URL, parce qu'une URL externe fuiterait vers un
   * tiers depuis le rapport du client et serait bloquee par la CSP.
   * null remet le dossier sur les reglages de l'utilisateur.
   */
  reportBranding: z.object({
    name: z.string().max(150).nullish(),
    auteur: z.string().max(150).nullish(),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Couleur invalide.").nullish(),
    logo: z.string().max(400_000).regex(/^data:image\/(png|jpeg|webp|svg\+xml);base64,/, "Logo invalide.").nullish(),
    sansLogo: z.boolean().nullish(),
  }).strict().partial().nullable().optional(),
  status: z.nativeEnum(ProjectStatus).optional(),
  /**
   * Éléments comptés : portes, fenêtres, balcons… par catégorie connue
   * (lib/comptages.ts). null les retire tous ; un dossier sans comptage
   * garde les règles de quantité de la base.
   */
  comptages: comptagesSchema.nullable().optional(),
  /**
   * Les batiments du dossier, quand il en compte plusieurs. Leurs grandeurs se
   * cumulent ; le perimetre et la facade restent ceux du dossier, mesures sur
   * l'ensemble (src/lib/base-cfc/batiments.ts).
   */
  batiments: z.array(z.object({
    id: z.string().min(1).max(40),
    adresse: z.string().max(255).nullish(),
    egid: z.string().max(20).nullish(),
    floorArea: z.number().nonnegative().max(1e7).nullish(),
    builtArea: z.number().nonnegative().max(1e7).nullish(),
    nbFloors: z.number().int().min(0).max(200).nullish(),
    nbApartments: z.number().int().min(0).max(5000).nullish(),
    nbStaircases: z.number().int().min(0).max(500).nullish(),
    apartmentTypes: z.record(z.string().max(10), z.number().int().min(0).max(5000)).nullish(),
    yearBuilt: z.number().int().min(1000).max(2200).nullish(),
  }).strict()).max(60).nullable().optional(),
  sources: sourcesSchema.nullable().optional(),
  majorations: majorationsSchema.nullable().optional(),
  // Données énergétiques (import certificat)
  sre: z.number().nonnegative().nullable().optional(),
  energyConsumptionHeat: z.number().nonnegative().nullable().optional(),
  energyConsumptionElec: z.number().nonnegative().nullable().optional(),
  energyAgent: z.string().max(120).nullable().optional(),
  energyClassEnvelope: z.string().max(1).nullable().optional(),
  energyClassGlobal: z.string().max(1).nullable().optional(),
  energyRefYear: z.number().int().min(1500).max(2100).nullable().optional(),
  energySource: z.string().max(60).nullable().optional(),
  energyCertDate: z.coerce.date().nullable().optional(),
  energyData: z.any().optional(),
  // Enrichissement géographique (geo.admin)
  east: z.number().nullable().optional(),
  north: z.number().nullable().optional(),
  egid: z.string().max(20).nullable().optional(),
  egrid: z.string().max(30).nullable().optional(),
  geoSource: z.string().max(60).nullable().optional(),
  geoFetchedAt: z.coerce.date().nullable().optional(),
  geoData: z.any().optional(),
});

const createSchema = projectBaseSchema;
const updateSchema = projectBaseSchema.partial();

router.get("/", async (req, res) => {
  const rows = await prisma.project.findMany({
    where: await ownerScopeFor(req.auth!.sub),
    orderBy: { updatedAt: "desc" },
  });
  // `geoData` est le dump brut des registres (plusieurs Ko par batiment) : inutile en liste,
  // il n'est lu que sur la fiche du diagnostic, qui passe par GET /projects/:id.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- retiré exprès de la réponse
  const projects = rows.map(({ geoData: _geoData, ...rest }) => rest);
  res.json({ projects, count: projects.length });
});

// Créer un diagnostic en prend un sur le compte (lib/licence.ts) : sans
// diagnostic disponible, la création est refusée (402). Le retrait et la
// création vont dans la même transaction : un dossier qui ne naît pas ne coûte
// rien, et le décompte garde la trace de ce qui a été créé.
router.post("/", validateBody(createSchema), async (req, res) => {
  const { apartmentTypes, reportBranding, comptages, batiments, sources, majorations, ...data } = req.body as z.infer<typeof createSchema>;
  const userId = req.auth!.sub;
  await assertOperationOwnership(data.operationId, userId);
  const acces = await accesAuxDiagnostics(userId);
  // Rejouée si elle perd une course : deux créations sur le dernier diagnostic
  // du compte ne passent pas toutes les deux, et la seconde doit lire un refus
  // net (402), pas une erreur de la base (lib/reprise.ts).
  const project = await avecReprise(() => prisma.$transaction(async (tx) => {
    const lotId = acces.illimite ? null : await debiterUnDiagnostic(tx, acces.titulaires);
    const cree = await tx.project.create({
      data: {
        ...data,
        ...typologiesPourPrisma(apartmentTypes),
        ...apparencePourPrisma(reportBranding),
        ...comptagesPourPrisma(comptages),
        ...jsonPourPrisma("batiments", batiments),
        ...jsonPourPrisma("sources", sources),
        ...jsonPourPrisma("majorations", majorations),
        ownerId: userId,
      },
    });
    await tx.diagnosticDecompte.create({
      data: { projectId: cree.id, nom: cree.name, adresse: adresseEnLigne(cree), userId, lotId },
    });
    return cree;
  }));
  res.status(201).json({ project });
});

async function loadOwnedProject(id: string, ownerId: string) {
  const project = await prisma.project.findFirst({ where: { id, ...(await ownerScopeFor(ownerId)) } });
  if (!project) throw notFound("Project not found");
  return project;
}

router.get("/:id", async (req, res) => {
  const project = await loadOwnedProject(req.params.id, req.auth!.sub);
  const diagnostics = await prisma.diagnostic.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { items: true } } },
  });
  res.json({ project, diagnostics });
});

router.put("/:id", validateBody(updateSchema), async (req, res) => {
  const before = await loadOwnedProject(req.params.id, req.auth!.sub);
  const { apartmentTypes, reportBranding, comptages, batiments, sources, majorations, ...data } = req.body as z.infer<typeof updateSchema>;
  // L'adresse posée ne se change plus ici : le support le fait (lib/adresse-dossier.ts).
  const verrouilles = champsVerrouillesTouches(before, data);
  if (verrouilles.length > 0) throw new HttpError(403, MESSAGE_ADRESSE_VERROUILLEE, { code: "ADRESSE_VERROUILLEE", champs: verrouilles });
  await assertOperationOwnership(data.operationId, req.auth!.sub);
  const project = await prisma.project.update({
    where: { id: req.params.id },
    data: { ...data, ...typologiesPourPrisma(apartmentTypes), ...apparencePourPrisma(reportBranding), ...comptagesPourPrisma(comptages), ...jsonPourPrisma("batiments", batiments), ...jsonPourPrisma("sources", sources), ...jsonPourPrisma("majorations", majorations) },
  });
  // Finalisation (transition vers TERMINE uniquement).
  if (data.status === "TERMINE" && before.status !== "TERMINE") {
    fireEvent(req.auth!.sub, "diagnostic.finalise", { projectId: project.id, egid: project.egid ?? null });
  }
  res.json({ project });
});

router.delete("/:id", async (req, res) => {
  await loadOwnedProject(req.params.id, req.auth!.sub);
  await prisma.project.delete({ where: { id: req.params.id } });
  res.status(204).end();
});

// ---------- Partage client en lecture seule ----------

// Active (ou renvoie) le lien de partage. Le front compose l'URL avec son origine.
router.post("/:id/share", async (req, res) => {
  const project = await loadOwnedProject(req.params.id, req.auth!.sub);
  let token = project.shareToken;
  if (!token) {
    token = randomBytes(24).toString("base64url");
    await prisma.project.update({ where: { id: project.id }, data: { shareToken: token, sharedAt: new Date() } });
    // Un rapport partageable vient d'être publié.
    fireEvent(req.auth!.sub, "rapport.genere", { projectId: project.id, egid: project.egid ?? null, kind: "share" });
  }
  res.json({ token });
});

// Revoque le lien.
router.delete("/:id/share", async (req, res) => {
  const project = await loadOwnedProject(req.params.id, req.auth!.sub);
  if (project.shareToken) {
    await prisma.project.update({ where: { id: project.id }, data: { shareToken: null, sharedAt: null } });
  }
  res.status(204).end();
});

// ---------- diagnostics nichés sous un project ----------

const createDiagnosticSchema = z.object({
  visitDate: z.coerce.date().optional(),
  notes: z.string().max(10_000).optional(),
});

router.get("/:id/diagnostics", async (req, res) => {
  const project = await loadOwnedProject(req.params.id, req.auth!.sub);
  const diagnostics = await prisma.diagnostic.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { items: true } } },
  });
  res.json({ diagnostics, count: diagnostics.length });
});

router.post("/:id/diagnostics", validateBody(createDiagnosticSchema), async (req, res) => {
  const project = await loadOwnedProject(req.params.id, req.auth!.sub);
  const data = req.body as z.infer<typeof createDiagnosticSchema>;
  const diagnostic = await prisma.diagnostic.create({
    data: {
      projectId: project.id,
      visitDate: data.visitDate,
      notes: data.notes,
    },
  });

  // La notification part sans retenir la réponse : le dossier est créé, c'est
  // ce qui compte, et un rappel manqué ne vaut pas une création échouée.
  notifierSansAttendre(req.auth!.sub, "diagnostic_cree", {
    titre: `Diagnostic ouvert : ${project.name}`,
    texte: data.visitDate
      ? `Visite prévue le ${new Date(data.visitDate).toLocaleDateString("fr-CH", { day: "numeric", month: "long", timeZone: "Europe/Zurich" })}.`
      : "Aucune date de visite pour l'instant.",
    url: `/app/diagnostic/${diagnostic.id}`,
    cle: `diagnostic-cree-${diagnostic.id}`,
  });

  res.status(201).json({ diagnostic });
});

export default router;
