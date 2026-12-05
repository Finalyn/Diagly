import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import ExcelJS from "exceljs";
import mammoth from "mammoth";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middlewares/auth.js";
import { aiLimiter } from "../middlewares/rate-limit.js";
import { env } from "../lib/env.js";
import { logger } from "../lib/logger.js";
import { badRequest } from "../lib/http-error.js";
import { objetJson } from "../lib/flux-messages.js";
import { CONSIGNE_PLANS, blocsDesPlans, validerLecturePlans } from "../lib/lecture-plans.js";
import { demanderAuModeleDesPlans } from "../lib/modele-plans.js";
import { TachesDeFond } from "../lib/taches-de-fond.js";

/**
 * Démarrer un diagnostic à partir d'un fichier.
 *
 * Trois portes : les plans d'architecte, dont l'IA lit les mesures du
 * bâtiment (emprise, périmètre, étages, hauteur d'étage, vitrages) ; un
 * document quelconque (ancien rapport, relevé Excel, état des lieux Word ou
 * PDF), dont elle tire le bâtiment et les éléments observés ; ou un
 * certificat énergétique CECB, dont elle tire le bâtiment, l'étiquette et les
 * mesures recommandées, et, d'un rapport de conseil CECB Plus, ses variantes.
 *
 * Les éléments sont rapprochés des articles de la base CFC par l'IA, qui reçoit
 * la liste complète ; le serveur vérifie ensuite chaque rapprochement (article
 * existant, étape où il se relève) et écarte ce qui ne tient pas. Rien n'est
 * créé ici : la réponse sert à pré-remplir l'assistant de création, que
 * l'utilisateur relit avant de valider.
 */
const router = Router();
router.use(requireAuth);
// Le quota IA compte les lectures demandées, pas le suivi d'une lecture en
// cours : interrogé toutes les quelques secondes, il l'aurait épuisé en deux
// minutes.
router.use((req, res, next) => (req.method === "GET" ? next() : aiLimiter(req, res, next)));

const MO = 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * MO } });
/** Un fichier trop lourd donne un message, pas une erreur 500. */
const recevoir: import("express").RequestHandler = (req, res, next) =>
  upload.single("file")(req, res, (err: unknown) => {
    if (err && (err as { code?: string }).code === "LIMIT_FILE_SIZE") return next(badRequest("Fichier trop lourd : 12 Mo au plus."));
    return next(err as Error | undefined);
  });

/**
 * Un jeu de plans arrive en plusieurs fichiers d'un coup : un PDF par niveau,
 * ou des photos de plans papier. Douze fichiers et 30 Mo au total, soit la
 * limite d'un plan seul dans l'onglet Plans, où ils seront rangés ensuite.
 * Les noms sont lus en UTF-8, comme les navigateurs les envoient : en latin1,
 * le réglage par défaut, « Façade.pdf » arrivait en « FaÃ§ade.pdf ».
 */
const MAX_PLANS = 12;
const MAX_PLANS_TOTAL = 30 * MO;
const uploadPlans = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PLANS_TOTAL, files: MAX_PLANS },
  defParamCharset: "utf8",
});
const recevoirPlans: import("express").RequestHandler = (req, res, next) =>
  uploadPlans.array("files", MAX_PLANS)(req, res, (err: unknown) => {
    const code = err ? (err as { code?: string }).code : undefined;
    if (code === "LIMIT_FILE_SIZE") return next(badRequest("Plans trop lourds : 30 Mo au total."));
    if (code === "LIMIT_FILE_COUNT" || code === "LIMIT_UNEXPECTED_FILE") return next(badRequest(`${MAX_PLANS} fichiers au plus.`));
    return next(err as Error | undefined);
  });

/** Au-delà, le texte coûte cher et n'apporte plus rien : un relevé tient dans bien moins. */
const MAX_TEXTE = 120_000;

type Bloc =
  | { type: "text"; text: string }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } };

const extension = (nom: string) => nom.toLowerCase().split(".").pop() ?? "";

/** Le fichier, sous une forme que Claude lit : le PDF tel quel, le reste en texte. */
async function contenuDuFichier(file: Express.Multer.File): Promise<Bloc> {
  const ext = extension(file.originalname);
  if (file.mimetype === "application/pdf" || ext === "pdf") {
    return { type: "document", source: { type: "base64", media_type: "application/pdf", data: file.buffer.toString("base64") } };
  }
  if (ext === "docx") {
    const { value } = await mammoth.extractRawText({ buffer: file.buffer });
    return { type: "text", text: `Contenu du document Word « ${file.originalname} » :\n\n${value.slice(0, MAX_TEXTE)}` };
  }
  if (ext === "xlsx" || ext === "xlsm") {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(file.buffer as unknown as ArrayBuffer);
    const feuilles: string[] = [];
    wb.eachSheet((ws) => {
      const lignes: string[] = [];
      ws.eachRow({ includeEmpty: false }, (row) => {
        const valeurs = (row.values as unknown[]).slice(1).map((v) => {
          if (v === null || v === undefined) return "";
          if (typeof v === "object") {
            const o = v as { text?: string; result?: unknown; richText?: { text: string }[] };
            if (o.richText) return o.richText.map((r) => r.text).join("");
            if (o.text) return o.text;
            if (o.result !== undefined) return String(o.result);
            if (v instanceof Date) return v.toISOString().slice(0, 10);
            return "";
          }
          return String(v).replace(/\s+/g, " ").trim();
        });
        if (valeurs.some(Boolean)) lignes.push(valeurs.join(" | "));
      });
      if (lignes.length) feuilles.push(`## Feuille « ${ws.name} »\n${lignes.join("\n")}`);
    });
    return { type: "text", text: `Contenu du classeur Excel « ${file.originalname} » (colonnes séparées par |) :\n\n${feuilles.join("\n\n").slice(0, MAX_TEXTE)}` };
  }
  if (ext === "csv" || ext === "txt") {
    return { type: "text", text: `Contenu du fichier « ${file.originalname} » :\n\n${file.buffer.toString("utf8").slice(0, MAX_TEXTE)}` };
  }
  if (ext === "doc" || ext === "xls") {
    throw badRequest(`Le format .${ext} (ancien Office) n'est pas lu. Enregistrez le fichier en .${ext}x ou en PDF.`);
  }
  throw badRequest("Formats acceptés : PDF, Word (.docx), Excel (.xlsx), CSV ou texte.");
}

/**
 * La base CFC, résumée pour le prompt : une ligne par article, avec ses étapes.
 * Pour un certificat énergétique, chaque ligne dit aussi l'amélioration que
 * l'article propose : c'est elle qui distingue « isoler la façade » (une
 * amélioration de la façade crépie) de « refaire le crépi » (son état mauvais).
 */
async function baseResumee(options: { ameliorations?: boolean } = {}) {
  const [articles, etapes] = await Promise.all([
    prisma.article.findMany({
      where: { actif: true },
      select: {
        id: true, cfcCode: true, nom: true, etapes: { select: { etapeNumero: true } },
        etats: { where: { etat: "amelioration" }, select: { travaux: true } },
      },
      orderBy: { cfcCode: "asc" },
    }),
    prisma.etapeVisite.findMany({ select: { numero: true, nom: true, zone: true }, orderBy: { numero: "asc" } }),
  ]);
  const texte = [
    "ÉTAPES DE VISITE (numéro : nom, zone)",
    ...etapes.map((e) => `${e.numero} : ${e.nom} (${e.zone})`),
    "",
    "ARTICLES (id | CFC | nom | étapes où il se relève)",
    ...articles.map((a) => {
      const amelioration = options.ameliorations ? amelioree(a.etats[0]?.travaux) : null;
      return `${a.id} | ${a.cfcCode} | ${a.nom} | ${a.etapes.map((x) => x.etapeNumero).join(",")}${amelioration ? ` | amélioration : ${amelioration}` : ""}`;
    }),
  ].join("\n");
  const etapesParArticle = new Map(articles.map((a) => [a.id, a.etapes.map((x) => x.etapeNumero)]));
  const avecAmelioration = new Set(articles.filter((a) => amelioree(a.etats[0]?.travaux)).map((a) => a.id));
  return { texte, etapesParArticle, avecAmelioration };
}

/** Les travaux d'amélioration d'un article, s'il en propose : « Néant » n'en est pas une. */
const amelioree = (travaux: string | null | undefined) => {
  const t = (travaux ?? "").replace(/\s+/g, " ").trim();
  return t && !/^n[ée]ant\.?$/i.test(t) ? t.slice(0, 160) : null;
};

async function demanderAClaude(contenu: Bloc, consigne: string, maxTokens: number) {
  let r: Awaited<ReturnType<typeof fetch>>;
  try {
    r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: env.ANTHROPIC_MODEL,
        max_tokens: maxTokens,
        messages: [{ role: "user", content: [contenu, { type: "text", text: consigne }] }],
      }),
    });
  } catch {
    throw badRequest("Lecture momentanément indisponible (réseau).");
  }
  if (!r.ok) {
    const txt = await r.text().catch(() => "");
    logger.warn({ status: r.status, body: txt.slice(0, 300) }, "anthropic demarrage error");
    throw badRequest("Lecture momentanément indisponible.");
  }
  const data = (await r.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string };
  const text = (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  return { json: objetJson(text), tronque: data.stop_reason === "max_tokens" };
}

// ---------------------------------------------------------------- schémas

const num = z.number().finite().nullable().optional();
const int = z.number().int().nullable().optional();
const str = z.string().max(500).nullable().optional();

const batimentSchema = z.object({
  nom: str, adresse: str, npa: str, localite: str, canton: str, egid: str,
  anneeConstruction: int, anneeRenovation: int,
  type: z.enum(["LOGEMENT", "VILLA", "CHALET", "SCOLAIRE", "BUREAU", "ADMINISTRATIF", "INDUSTRIEL", "HOTEL", "COMMERCIAL", "AUTRE"]).nullable().optional().catch(null),
  nbLogements: int, nbEtages: int, nbCages: int,
  surfacePlancher: num, surfaceBatie: num, surfaceTerrain: num, perimetre: num,
}).partial().catch({});

const etat = z.enum(["TRES_BON", "BON", "MOYEN", "MAUVAIS"]).nullable().optional().catch(null);

const BATIMENT_JSON = `"batiment": {
  "nom": "nom usuel de l'immeuble ou null",
  "adresse": "rue et numéro", "npa": "1003", "localite": "Lausanne", "canton": "VD (abréviation à 2 lettres)",
  "egid": "identifiant fédéral du bâtiment ou null",
  "anneeConstruction": 1965, "anneeRenovation": null,
  "type": "LOGEMENT|VILLA|CHALET|SCOLAIRE|BUREAU|ADMINISTRATIF|INDUSTRIEL|HOTEL|COMMERCIAL|AUTRE",
  "nbLogements": 12, "nbEtages": 5, "nbCages": 1,
  "surfacePlancher": 1450, "surfaceBatie": 320, "surfaceTerrain": null, "perimetre": null
}`;

/** Garde un rapprochement seulement si l'article existe et se relève à l'étape donnée. */
function rapprocher(articleId: unknown, etapeNumero: unknown, etapesParArticle: Map<string, number[]>) {
  if (typeof articleId !== "string") return { articleId: null, etapeNumero: null };
  const etapes = etapesParArticle.get(articleId.trim().toUpperCase());
  if (!etapes || etapes.length === 0) return { articleId: null, etapeNumero: null };
  const n = typeof etapeNumero === "number" ? etapeNumero : Number(etapeNumero);
  return { articleId: articleId.trim().toUpperCase(), etapeNumero: etapes.includes(n) ? n : etapes[0] };
}

// ---------------------------------------------------------------- document

router.post("/document", recevoir, async (req, res) => {
  if (!env.ANTHROPIC_API_KEY) { res.json({ configured: false }); return; }
  const file = req.file;
  if (!file) throw badRequest("Aucun fichier reçu.");
  const contenu = await contenuDuFichier(file);
  const base = await baseResumee();

  const consigne = `Tu es diagnostiqueur de bâtiments en Suisse romande. Le document ci-dessus décrit un bâtiment : ancien rapport de diagnostic, relevé d'état, état des lieux, tableau Excel de suivi, ou autre.

Extrais :
1. les informations du bâtiment ;
2. chaque élément de construction dont le document parle (façade, fenêtres, toiture, chauffage, sanitaires, ascenseur, etc.), avec son état s'il est indiqué.

Rapproche chaque élément d'UN article de la base CFC ci-dessous (par son id) et de l'étape de visite où il se relève (parmi celles de l'article). Si aucun article ne correspond vraiment, mets "articleId": null. N'invente rien : un champ absent du document vaut null.

États : TRES_BON (neuf ou comme neuf), BON (usure normale), MOYEN (entretien ou réparation à prévoir), MAUVAIS (à remplacer, dégâts). Traduis l'échelle du document (notes, couleurs, « à refaire », priorités I/II/III) vers ces quatre états ; null si le document ne dit rien de l'état.

${base.texte}

Réponds UNIQUEMENT par un objet JSON valide, sans texte autour :
{
 "estUnBatiment": true,
 ${BATIMENT_JSON},
 "elements": [
  { "source": "libellé tel qu'il apparaît dans le document (court)", "articleId": "A005", "etapeNumero": 1, "etat": "MOYEN", "remarque": "observation utile reprise du document, en une phrase, ou null", "annee": null }
 ],
 "resume": "deux phrases sur ce que contient le document",
 "confiance": "high|medium|low"
}
"estUnBatiment" = false si le document ne décrit aucun bâtiment. N'utilise jamais le tiret cadratin.`;

  const { json, tronque } = await demanderAClaude(contenu, consigne, 12_000);
  const schema = z.object({
    estUnBatiment: z.boolean().optional(),
    batiment: batimentSchema.optional(),
    elements: z.array(z.object({
      source: z.string().max(300).catch(""), articleId: z.unknown(), etapeNumero: z.unknown(),
      etat, remarque: str.catch(null), annee: int.catch(null),
    }).passthrough()).max(300).catch([]),
    resume: str.catch(null),
    confiance: z.enum(["high", "medium", "low"]).nullable().optional().catch(null),
  }).passthrough();
  const lu = json ? schema.safeParse(json) : null;
  if (!lu || !lu.success) { res.json({ configured: true, lecture: null, tronque }); return; }

  const elements = lu.data.elements.map((e) => ({
    source: e.source,
    ...rapprocher(e.articleId, e.etapeNumero, base.etapesParArticle),
    etat: e.etat ?? null,
    remarque: e.remarque ?? null,
    annee: e.annee ?? null,
  }));
  res.json({
    configured: true,
    tronque,
    lecture: {
      estUnBatiment: lu.data.estUnBatiment !== false,
      batiment: lu.data.batiment ?? {},
      elements,
      resume: lu.data.resume ?? null,
      confiance: lu.data.confiance ?? null,
    },
  });
});

// ---------------------------------------------------------------- CECB

/**
 * Le certificat énergétique : le certificat seul (4 pages, une étiquette et
 * des mesures) ou le rapport de conseil CECB Plus (une soixantaine de pages,
 * l'état initial de l'enveloppe et deux à trois variantes de rénovation).
 *
 * D'un rapport de conseil, on tire les variantes et leurs mesures, chacune
 * rapprochée d'un article et dite de l'une de trois façons :
 *   - MAUVAIS : l'élément est dégradé ou non isolé, les travaux de l'état
 *     mauvais de l'article sont ceux de la mesure (dalle des combles) ;
 *   - REMPLACEMENT : l'élément est en bon état mais la variante le change
 *     quand même (fenêtres récentes de la façade nord) ;
 *   - AMELIORATION : la mesure est l'amélioration de l'article (isolation
 *     périphérique d'une façade crépie, raccordement au chauffage à distance).
 * Le diagnostiqueur choisit ensuite la variante à l'écran ; les autres
 * deviennent des variantes du dossier.
 *
 * La lecture va au modèle des plans, qui réfléchit : un rapport de conseil
 * demande de relier des tableaux d'annexe à un texte, et de voir quand ils se
 * contredisent. Elle dure plusieurs minutes, d'où la tâche de fond.
 */
const MESSAGES_CECB = {
  reseau: "Lecture momentanément indisponible (réseau).",
  indisponible: "Lecture momentanément indisponible.",
  tropLourd: "Ce certificat est trop lourd pour être lu en une fois. Retirez les annexes inutiles.",
  interrompue: "La lecture a été interrompue. Réessayez.",
  journal: "lecture CECB",
};
const LECTURES_CECB = new TachesDeFond<Record<string, unknown>>({
  introuvable: "Lecture introuvable : elle a peut-être expiré. Relancez-la.",
  dejaEnCours: "Une lecture de certificat est déjà en cours. Attendez qu'elle se termine.",
  echec: "La lecture du certificat a échoué. Réessayez.",
  journal: "lecture CECB",
});

const etatLu = z.enum(["TRES_BON", "BON", "MOYEN", "MAUVAIS"]).nullable().optional().catch(null);
const lettre = z.string().max(20).nullable().optional().catch(null);

const cecbSchema = z.object({
  estUnCertificat: z.boolean().optional(),
  rapportDeConseil: z.boolean().optional().catch(false),
  batiment: batimentSchema.optional(),
  entrees: z.array(z.object({ egid: str.catch(null), adresse: str.catch(null) })).max(20).catch([]).optional(),
  energie: z.object({
    sre: num, consumptionHeat: num, consumptionElec: num, energyAgent: str,
    classEnvelope: str, classGlobal: str, classCo2: str, refYear: int, dateCertificat: str,
  }).partial().catch({}).optional(),
  elements: z.array(z.object({
    libelle: z.string().max(300).catch(""), surface: num.catch(null), valeurU: num.catch(null),
    etatCecb: str.catch(null), etat: etatLu,
  })).max(60).catch([]).optional(),
  variantes: z.array(z.object({
    code: z.string().max(10).catch(""), nom: str.catch(null), description: z.string().max(2000).nullable().optional().catch(null),
    reprend: z.string().max(10).nullable().optional().catch(null),
    cout: num.catch(null), subventions: num.catch(null),
    classeEnveloppe: lettre, classeGlobale: lettre, classeCo2: lettre,
    mesures: z.array(z.object({
      label: z.string().max(300).catch(""), element: str.catch(null),
      quantite: num.catch(null), unite: z.string().max(10).nullable().optional().catch(null),
      uAvant: num.catch(null), uApres: num.catch(null), cout: num.catch(null),
      articleId: z.unknown(), etapeNumero: z.unknown(),
      etat: etatLu,
      mode: z.enum(["MAUVAIS", "REMPLACEMENT", "AMELIORATION"]).optional().catch("MAUVAIS"),
      annee: int.catch(null), remarque: str.catch(null),
    }).passthrough()).max(40).catch([]),
  })).max(6).catch([]).optional(),
  mesures: z.array(z.object({
    label: z.string().max(300).catch(""), priorite: z.string().max(20).nullable().optional().catch(null),
    articleId: z.unknown(), etapeNumero: z.unknown(),
  }).passthrough()).max(60).catch([]).optional(),
  remarques: z.array(z.string().max(500)).max(20).catch([]).optional(),
  confiance: z.enum(["high", "medium", "low"]).nullable().optional().catch(null),
}).passthrough();

const unite = (u: string | null | undefined) => {
  const v = (u ?? "").toLowerCase().replace("²", "2").replace(/\s/g, "");
  if (v === "m2") return "m2";
  if (v === "ml" || v === "m") return "ml";
  if (v === "pce" || v === "pc" || v === "pièce" || v === "pieces" || v === "pièces") return "pce";
  return null;
};

/**
 * Ce que le serveur garde de la lecture. Une amélioration n'est retenue que
 * si l'article en propose une : sinon la mesure redevient un remplacement,
 * qui se chiffre sur l'état mauvais de l'article. Les codes de variante sont
 * réduits à une lettre, et une variante qui en « reprend » une inconnue ne
 * reprend rien.
 */
function validerLectureCecb(json: unknown, base: Awaited<ReturnType<typeof baseResumee>>) {
  const lu = cecbSchema.safeParse(json);
  if (!lu.success) return null;
  const d = lu.data;
  const codes = new Set<string>();
  const variantes = (d.variantes ?? [])
    .map((v, i) => ({ ...v, code: (v.code.trim().toUpperCase().match(/[A-Z0-9]+/)?.[0] ?? String.fromCharCode(65 + i)).slice(0, 3) }))
    .filter((v) => (codes.has(v.code) ? false : (codes.add(v.code), true)))
    .map((v) => ({
      code: v.code,
      nom: v.nom ?? `Variante ${v.code}`,
      description: v.description ?? null,
      reprend: v.reprend && codes.has(v.reprend.trim().toUpperCase()) && v.reprend.trim().toUpperCase() !== v.code ? v.reprend.trim().toUpperCase() : null,
      cout: v.cout ?? null,
      subventions: v.subventions ?? null,
      classeEnveloppe: v.classeEnveloppe ?? null,
      classeGlobale: v.classeGlobale ?? null,
      classeCo2: v.classeCo2 ?? null,
      mesures: v.mesures.filter((m) => m.label).map((m, j) => {
        const r = rapprocher(m.articleId, m.etapeNumero, base.etapesParArticle);
        const mode = m.mode === "AMELIORATION" && !(r.articleId && base.avecAmelioration.has(r.articleId)) ? "REMPLACEMENT" : (m.mode ?? "MAUVAIS");
        return {
          id: `${v.code}-${j + 1}`,
          label: m.label, element: m.element ?? null,
          quantite: m.quantite != null && m.quantite > 0 ? m.quantite : null, unite: unite(m.unite),
          uAvant: m.uAvant ?? null, uApres: m.uApres ?? null, cout: m.cout ?? null,
          ...r, etat: m.etat ?? null, mode, annee: m.annee ?? null, remarque: m.remarque ?? null,
        };
      }),
    }));
  // Une reprise en boucle (A reprend B qui reprend A) n'en est pas une.
  for (const v of variantes) {
    const vues = new Set([v.code]);
    let suivante = v.reprend;
    while (suivante) {
      if (vues.has(suivante)) { v.reprend = null; break; }
      vues.add(suivante);
      suivante = variantes.find((x) => x.code === suivante)?.reprend ?? null;
    }
  }
  return {
    estUnCertificat: d.estUnCertificat !== false,
    rapportDeConseil: variantes.length > 0,
    batiment: d.batiment ?? {},
    entrees: (d.entrees ?? []).filter((e) => e.egid || e.adresse).map((e) => ({ egid: e.egid ?? null, adresse: e.adresse ?? null })),
    energie: d.energie ?? {},
    elements: (d.elements ?? []).filter((e) => e.libelle).map((e) => ({
      libelle: e.libelle, surface: e.surface ?? null, valeurU: e.valeurU ?? null, etatCecb: e.etatCecb ?? null, etat: e.etat ?? null,
    })),
    variantes,
    mesures: (d.mesures ?? []).filter((m) => m.label).map((m) => ({
      label: m.label, priorite: m.priorite ?? null, ...rapprocher(m.articleId, m.etapeNumero, base.etapesParArticle),
    })),
    remarques: d.remarques ?? [],
    confiance: d.confiance ?? null,
  };
}

router.post("/cecb", recevoir, async (req, res) => {
  if (!env.ANTHROPIC_API_KEY) { res.json({ configured: false }); return; }
  const file = req.file;
  if (!file) throw badRequest("Aucun fichier reçu.");
  if (file.mimetype !== "application/pdf" && extension(file.originalname) !== "pdf") throw badRequest("Le certificat doit être un PDF.");
  const contenu = await contenuDuFichier(file);
  const base = await baseResumee({ ameliorations: true });

  const consigne = `Tu es expert des certificats énergétiques cantonaux des bâtiments (CECB) en Suisse et diagnostiqueur de bâtiments. Le PDF ci-dessus est soit un certificat CECB seul, soit un rapport de conseil CECB Plus (état initial du bâtiment, puis variantes de rénovation A, B, C...). Extrais uniquement ce qui y figure ; un champ absent vaut null, n'invente jamais. Recopie les libellés avec leurs accents.

1. Le bâtiment, et ses entrées : chaque EGID listé (souvent « 883991_0 » : garde « 883991 ») avec son adresse si le rapport la donne.
2. L'étiquette de l'état initial (classes enveloppe, globale, CO₂ ; consommations en kWh/m² par an).
3. L'état initial des éléments de l'enveloppe et des installations, tel que le rapport le décrit (tableau des éléments : surface, valeur U, état général). "etat" traduit l'état général : neuf → TRES_BON, bon ou légèrement usé → BON, usé → MOYEN, vétuste ou en fin de vie → MAUVAIS.
4. Pour un rapport de conseil, chaque variante. Les variantes sont souvent cumulatives (B reprend A, C reprend B) : dans ce cas "reprend" donne le code de la variante reprise, et "mesures" ne liste QUE les mesures que la variante ajoute. Pour chaque mesure :
   - "element" : l'élément existant concerné ; "quantite" et "unite" (m2, ml ou pce) tirées du rapport ; valeurs U avant et après ; coût du rapport en CHF.
   - "articleId" : l'article de la base CFC ci-dessous qui correspond à l'élément, et "etapeNumero" l'étape où il se relève (parmi celles de l'article). null si aucun article ne convient vraiment.
   - "etat" : l'état constaté de l'élément existant (même échelle qu'au point 3), null s'il n'existe pas encore.
   - "mode", à choisir dans cet ordre :
     AMELIORATION si la mesure correspond à l'amélioration de l'article (indiquée après « amélioration : » dans la base), par exemple une isolation périphérique sur une façade crépie non isolée, ou un raccordement au chauffage à distance. Pour un changement d'agent énergétique, prends l'article de la NOUVELLE installation qui porte cette amélioration, avec "etat": null.
     MAUVAIS si l'élément est dégradé, vétuste, non isolé ou insuffisamment isolé : les travaux de l'état mauvais de l'article font la mesure (isoler une dalle, remplacer des fenêtres à simple vitrage).
     REMPLACEMENT si l'élément est en bon état mais que la variante le change quand même (fenêtres récentes remplacées avec les autres, chaudière récente).
   Si le rapport distingue des parties d'un même élément en états différents (fenêtres d'origine et fenêtres récentes d'une façade), fais deux mesures, chacune avec sa quantité.
5. Pour un certificat seul (sans variantes), les mesures recommandées dans "mesures", rapprochées de l'article de l'élément EXISTANT que le diagnostiqueur ira vérifier sur place ; "variantes" reste vide.
6. Dans "remarques", les incohérences du rapport que le diagnostiqueur doit connaître (orientation contredite par les annexes, valeur U différente entre texte et annexe, texte recopié d'un autre dossier, surfaces nettes et brutes mélangées). Une phrase chacune. Liste vide s'il n'y en a pas.

${base.texte}

Réponds UNIQUEMENT par un objet JSON valide, sans texte autour :
{
 "estUnCertificat": true,
 "rapportDeConseil": true,
 ${BATIMENT_JSON},
 "entrees": [ { "egid": "883991", "adresse": "Chemin de Champrilly 16" } ],
 "energie": {
  "sre": 2800, "consumptionHeat": 120.0, "consumptionElec": 8.0,
  "energyAgent": "Mazout|Gaz|Pompe à chaleur|Bois|Électricité|Chauffage à distance|...",
  "classEnvelope": "G", "classGlobal": "D", "classCo2": "F",
  "refYear": 2019, "dateCertificat": "2023-02-03"
 },
 "elements": [ { "libelle": "Fenêtres et portes", "surface": 313, "valeurU": 2.5, "etatCecb": "vétustes", "etat": "MAUVAIS" } ],
 "variantes": [
  { "code": "A", "nom": "Variante A", "description": "une phrase sur ce que fait la variante", "reprend": null,
    "cout": 234400, "subventions": 0, "classeEnveloppe": "E", "classeGlobale": "D", "classeCo2": "E",
    "mesures": [ { "label": "Isolation de la dalle sous combles", "element": "Plafond contre combles non chauffés", "quantite": 580, "unite": "m2", "uAvant": 0.44, "uApres": 0.15, "cout": 145000, "articleId": "N010", "etapeNumero": 3, "etat": "BON", "mode": "MAUVAIS", "annee": null, "remarque": null } ] }
 ],
 "mesures": [ { "label": "mesure recommandée, courte", "priorite": "haute|moyenne|basse", "articleId": "A010", "etapeNumero": 1 } ],
 "remarques": [ "..." ],
 "confiance": "high|medium|low"
}
"sre" en m². "estUnCertificat" = false si le PDF n'est pas un certificat énergétique. N'utilise jamais le tiret cadratin.`;

  const id = LECTURES_CECB.lancer(req.auth!.sub, async (signal) => {
    const { json, tronque, refus } = await demanderAuModeleDesPlans(
      [contenu, { type: "text", text: consigne }],
      { maxTokens: 32_000, signal, messages: MESSAGES_CECB },
    );
    return { configured: true, tronque, refus, lecture: json ? validerLectureCecb(json, base) : null };
  });
  res.status(202).json({ configured: true, enCours: id });
});

router.get("/cecb/:id", (req, res) => {
  const suivi = LECTURES_CECB.suivre(req.params.id, req.auth!.sub);
  if (suivi.etat === "en_cours") { res.json({ etat: "en_cours" }); return; }
  res.json({ etat: "prete", ...suivi.resultat });
});

router.delete("/cecb/:id", (req, res) => {
  LECTURES_CECB.arreter(req.params.id, req.auth!.sub);
  res.status(204).end();
});

// ---------------------------------------------------------------- plans

/** Les messages de la lecture des plans, quand l'appel au modèle échoue. */
const MESSAGES_LECTURE = {
  reseau: "Lecture momentanément indisponible (réseau).",
  indisponible: "Lecture momentanément indisponible.",
  tropLourd: "Ces plans sont trop lourds pour être lus en une fois. Retirez les pages inutiles ou allégez les PDF.",
  interrompue: "La lecture a été interrompue. Réessayez.",
  journal: "lecture des plans",
};

/**
 * Les plans d'architecte : la façon de commencer par défaut.
 *
 * Ici seulement, un modèle plus fort et qui réfléchit (ANTHROPIC_MODEL_PLANS,
 * voir lib/modele-plans.ts) : lire des cotes, retrouver une hauteur d'étage
 * sur une coupe, sommer les ouvertures d'une élévation demande plus qu'une
 * extraction de texte, et une erreur se propagerait à tous les métrés du
 * dossier. La lecture est validée par lecture-plans.ts ; rien n'est créé ici,
 * et les fichiers ne sont pas gardés : l'écran les range dans les Plans du
 * dossier une fois celui-ci créé.
 *
 * La lecture se fait en tâche de fond (lib/taches-de-fond.ts) : l'envoi
 * répond tout de suite avec un numéro, et le navigateur demande où elle en est
 * (GET /plans/:id) jusqu'à ce qu'elle soit prête. Si le navigateur abandonne
 * en cours de route, la lecture s'arrête aussi : personne n'en attend plus la
 * réponse.
 */
const LECTURES = new TachesDeFond<Record<string, unknown>>({
  introuvable: "Lecture introuvable : elle a peut-être expiré. Relancez-la.",
  dejaEnCours: "Une lecture de plans est déjà en cours. Attendez qu'elle se termine.",
  echec: "La lecture des plans a échoué. Réessayez.",
  journal: "lecture des plans",
});

router.post("/plans", recevoirPlans, async (req, res) => {
  if (!env.ANTHROPIC_API_KEY) { res.json({ configured: false }); return; }
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (files.length === 0) throw badRequest("Aucun plan reçu.");
  if (files.reduce((s, f) => s + f.size, 0) > MAX_PLANS_TOTAL) throw badRequest("Plans trop lourds : 30 Mo au total.");
  const blocs = blocsDesPlans(files.map((f) => ({ nom: f.originalname, type: f.mimetype, contenu: f.buffer })));

  const id = LECTURES.lancer(req.auth!.sub, async (signal) => {
    const { json, tronque, refus } = await demanderAuModeleDesPlans(
      [...blocs, { type: "text", text: CONSIGNE_PLANS }],
      // Les comptes d'éléments (portes, fenêtres…) allongent la réponse et la
      // réflexion qui la précède : la marge est relevée en conséquence.
      { maxTokens: 32_000, signal, messages: MESSAGES_LECTURE },
    );
    return { configured: true, tronque, refus, lecture: json ? validerLecturePlans(json, files.length) : null };
  });
  res.status(202).json({ configured: true, enCours: id });
});

router.get("/plans/:id", (req, res) => {
  const suivi = LECTURES.suivre(req.params.id, req.auth!.sub);
  if (suivi.etat === "en_cours") { res.json({ etat: "en_cours" }); return; }
  res.json({ etat: "prete", ...suivi.resultat });
});

// Quitter l'écran pendant la lecture l'arrête : personne ne la relira.
router.delete("/plans/:id", (req, res) => {
  LECTURES.arreter(req.params.id, req.auth!.sub);
  res.status(204).end();
});

export default router;
