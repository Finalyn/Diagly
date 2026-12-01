// Les pages publiques de diagly.ch, rendues en HTML après `vite build`.
//
// L'application est une page React : sans JavaScript, un robot ne voit
// qu'une page vide. Les moteurs de recherche et la plupart des assistants
// d'IA (ChatGPT, Claude, Perplexity) lisent le HTML tel qu'il arrive. Ce
// script rend donc chaque page publique (accueil, fonctionnalités et la page
// de chacune, blog et articles) avec sa tête (titre, description, adresse canonique, données
// structurées), dans dist/prerendu/. Le serveur sert ces fichiers pour ces
// adresses (server/src/index.ts) ; l'application, elle, garde dist/index.html.
//
// Il écrit aussi dist/sitemap.xml, et dist/llms.txt et dist/llms-full.txt :
// le résumé de Diagly que lisent les assistants d'IA, et sa version longue,
// avec le texte des articles.
//
// Lancé par `npm run build`, après la compilation du site.

import { build } from 'vite'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(RACINE, 'dist')
const SSR = join(RACINE, 'dist-prerendu')
const SORTIE = join(DIST, 'prerendu')
// Les relevés de traduction (phrases à traduire, phrases manquantes, textes hors traduction) : hors du dépôt et du build.
const RELEVE = join(RACINE, 'node_modules/.cache/diagly-i18n')
mkdirSync(RELEVE, { recursive: true })

// 1. Le code des pages, compilé pour Node.
await build({
  root: RACINE,
  logLevel: 'warn',
  build: {
    ssr: 'src/prerendu.tsx',
    outDir: SSR,
    emptyOutDir: true,
    copyPublicDir: false,
    rollupOptions: { output: { entryFileNames: 'prerendu.mjs' } },
  },
})
const m = await import(pathToFileURL(join(SSR, 'prerendu.mjs')).href)

// 2. Chaque page, dans la coquille du build (ses styles et son script).
const gabarit = readFileSync(join(DIST, 'index.html'), 'utf8')
const attribut = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const texte = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** La tête d'une page. `langue` : celle de la page ; `autres` : la même page dans chaque langue, pour hreflang. */
function avecLaTete(html, t, langue = 'fr', autres = null) {
  const url = `${m.SITE}${t.chemin === '/' ? '/' : t.chemin}`
  html = html.replace('<html lang="fr">', `<html lang="${langue}">`)
  const remplacer = (motif, valeur) => {
    if (!motif.test(html)) throw new Error(`Gabarit : introuvable ${motif}`)
    html = html.replace(motif, valeur)
  }
  remplacer(/<title>[^<]*<\/title>/, `<title>${texte(t.titre)}</title>`)
  remplacer(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${attribut(t.description)}" />\n    <link rel="canonical" href="${url}" />${autres ? autres.map(([l, u]) => `\n    <link rel="alternate" hreflang="${l}" href="${u}" />`).join('') : ''}`)
  remplacer(/<meta property="og:type" content="[^"]*" \/>/, `<meta property="og:type" content="${t.type}" />`)
  remplacer(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`)
  remplacer(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${attribut(t.titre)}" />`)
  remplacer(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${attribut(t.description)}" />`)
  remplacer(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${attribut(t.titre)}" />`)
  remplacer(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${attribut(t.description)}" />`)
  // Les données structurées, en un graphe ; « </ » échappé pour ne jamais fermer la balise.
  const graphe = JSON.stringify({ '@context': 'https://schema.org', '@graph': t.jsonld }).replace(/<\//g, '<\\/')
  html = html.replace('</head>', `    <script type="application/ld+json">${graphe}</script>\n  </head>`)
  return html
}

rmSync(SORTIE, { recursive: true, force: true })
// Chaque page en français ; puis, pour tout le site sauf le blog, en anglais, en allemand et en italien
// (dans prerendu/<langue>/). Les pages traduites se citent entre elles (hreflang).
// Tant que les autres langues ne sont pas ouvertes (LANGUES_OUVERTES, i18n), seul le français est rendu.
const LANGUES_RENDUES = m.LANGUES_OUVERTES ? m.LANGUES : ['fr']
const traduites = new Set(m.LANGUES_OUVERTES ? m.PAGES_TRADUITES : [])
const adresses = []
let phrasesRendues = []
// Le relevé des phrases à traduire : celles du rendu français des pages qui existent dans les autres
// langues. Le blog reste en français : ses phrases n'y entrent pas.
const aTraduire = new Set(m.PAGES_TRADUITES)
const phrasesDuReleve = new Set()
for (const langue of LANGUES_RENDUES) {
  for (const page of langue === 'fr' ? m.PAGES : m.PAGES_TRADUITES) {
    const releve = langue === 'fr' && aTraduire.has(page)
    if (releve) m.ouvrirReleve()
    const tete = m.teteDansLangue(page.tete, langue)
    const autres = traduites.has(page)
      ? [...m.LANGUES.map((l) => [l, m.SITE + m.teteDansLangue(page.tete, l).chemin]), ['x-default', m.SITE + page.tete.chemin]]
      : null
    const corps = m.rendre(page, langue)
    if (releve) for (const p of m.fermerReleve()) phrasesDuReleve.add(p)
    let html = avecLaTete(gabarit, tete, langue, autres)
    if (!html.includes('<div id="root"></div>')) throw new Error('Gabarit : <div id="root"></div> introuvable')
    html = html.replace('<div id="root"></div>', `<div id="prerendu">${corps}</div><div id="root"></div>`)
    const fichier = join(SORTIE, langue === 'fr' ? page.fichier : join(langue, page.fichier))
    mkdirSync(dirname(fichier), { recursive: true })
    writeFileSync(fichier, html)
    adresses.push({ chemin: tete.chemin, source: page.tete.chemin })
    if (langue === 'fr') console.log(`prérendu ${page.tete.chemin.padEnd(48)} ${Math.round(html.length / 1024)} Ko`)
  }
  // Le relevé ne retient que le rendu en français : dans une autre langue, des textes déjà traduits repassent par la traduction.
  if (langue === 'fr') phrasesRendues = [...phrasesDuReleve]
  else console.log(`prérendu en « ${langue} » : ${m.PAGES_TRADUITES.length} pages`)
}

// Les phrases à traduire : celles que le rendu a fait passer par la traduction, et celles
// écrites dans le code (`tr('…')`), dont certaines ne s'affichent qu'en cours d'usage.
// Le relevé est écrit dans node_modules/.cache/diagly-i18n/a-traduire.json, et le build dit ce qui manque à chaque langue.
const releve = new Set(phrasesRendues)
const lireSources = (dossier) => {
  for (const nom of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, nom.name)
    if (nom.isDirectory()) { if (!/blog|maquettes|i18n/.test(nom.name)) lireSources(chemin) }
    else if (/\.tsx?$/.test(nom.name)) {
      for (const x of readFileSync(chemin, 'utf8').matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)) {
        const phrase = x[1].replace(/\\u00a0/g, '\u00a0').replace(/\\n/g, '\n').replace(/\\(['\\])/g, '$1').trim()
        if (phrase) releve.add(phrase)
      }
    }
  }
}
lireSources(join(RACINE, 'src/pages/marketing'))
const phrases = [...releve].filter((p) => /\p{L}{2}/u.test(p)).sort((a, b) => a.localeCompare(b, 'fr'))
writeFileSync(join(RELEVE, 'a-traduire.json'), JSON.stringify(phrases, null, 1))
for (const langue of m.LANGUES.filter((l) => l !== 'fr')) {
  const dico = JSON.parse(readFileSync(join(RACINE, `src/pages/marketing/i18n/${langue}.json`), 'utf8'))
  const manquent = phrases.filter((p) => !(p in dico))
  writeFileSync(join(RELEVE, `manquent-${langue}.json`), JSON.stringify(manquent, null, 1))
  console.log(`traduction « ${langue} » : ${phrases.length - manquent.length} phrases sur ${phrases.length}${manquent.length ? ` (${manquent.length} manquent, voir node_modules/.cache/diagly-i18n/manquent-${langue}.json)` : ''}`)
}

// Le contrôle (DIAGLY_CONTROLE=1) : les textes des pages qui ne passent pas par la traduction.
if (process.env.DIAGLY_CONTROLE) {
  m.poserReperes(true)
  const restes = new Map()
  for (const page of m.PAGES_TRADUITES) {
    const html = m.rendre(page, 'en', true).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, '')
    const morceaux = [...html.matchAll(/>([^<]+)</g)].map((x) => x[1]).concat([...html.matchAll(/ (?:alt|aria-label|title|placeholder)="([^"]*)"/g)].map((x) => x[1]))
    for (const brut of morceaux) {
      const reste = brut.replace(/\u27e6[^\u27e7]*\u27e7/g, '').replace(/&[a-z#0-9]+;/gi, ' ').trim()
      if (/\p{L}{2}/u.test(reste) && !restes.has(reste)) restes.set(reste, page.tete.chemin)
    }
  }
  m.poserReperes(false)
  writeFileSync(join(RELEVE, 'hors-traduction.json'), JSON.stringify([...restes].map(([texte, page]) => ({ texte, page })), null, 1))
  console.log(`contrôle : ${restes.size} textes hors traduction (node_modules/.cache/diagly-i18n/hors-traduction.json)`)
}

// 3. Le plan du site.
const aujourdhui = new Date().toISOString().slice(0, 10)
const datesArticles = new Map(m.ARTICLES.map((a) => [`/blog/${a.slug}`, a.date]))
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${adresses.map((a) => `  <url><loc>${m.SITE}${a.chemin}</loc><lastmod>${datesArticles.get(a.source) ?? aujourdhui}</lastmod></url>`).join('\n')}
</urlset>
`
writeFileSync(join(DIST, 'sitemap.xml'), sitemap)

// 4. Ce que lisent les assistants d'IA : llms.txt (le résumé) et llms-full.txt (avec les articles).
const llms = `# Diagly

> Diagly est un logiciel suisse de diagnostic de bâtiment et de planification de rénovation, créé par des professionnels du bâtiment en Suisse romande. Il tire les métrés des plans avec l’IA, guide le relevé de l’état sur iPad et iPhone (même hors connexion), chiffre les travaux par code CFC et produit le rapport à l’en-tête du bureau. Les données sont hébergées en Suisse.

Diagly s’adresse aux diagnostiqueurs, architectes, bureaux d’ingénieurs, régies et gérances de Suisse romande. Il est publié par Finalyn. Contact : ${m.CONTACT.replace('mailto:', '')}.

Le diagnostic y est aussi un outil de prospection : proposé à un propriétaire, une régie ou une PPE, il montre les travaux à prévoir et ouvre le mandat de rénovation. Pour la suite, Diagly met en relation avec les partenaires de son annuaire (architectes, experts CECB®, ingénieurs, entreprises générales) ; les professionnels peuvent demander à le rejoindre en écrivant à ${m.CONTACT.replace('mailto:', '')}.

## Ce que fait Diagly

${m.FONCTIONNALITES_CLES.map((x) => `- ${x}`).join('\n')}

## Tarifs

- Diagnostic à l’unité, sans abonnement.
- Abonnement ${m.PLUS.nom} : le prix du diagnostic baisse avec le nombre de diagnostics par mois.
- L’abonnement se souscrit pour ${m.ENGAGEMENT_MOIS} mois et comprend une heure de formation la première année.
- Entreprise : sur devis, à partir de ${m.SEUIL_DEVIS} diagnostics par mois (volume sur mesure, plusieurs équipes, API et webhooks).
- Le tarif adapté au volume est présenté pendant la démo, qui est offerte.

## Pages

- [Accueil](${m.SITE}/): ce qu’est Diagly, ce qu’il fait et questions fréquentes.
- [Fonctionnalités](${m.SITE}/fonctionnalites): chaque outil de Diagly, montré sur l’application.
${m.FONCTIONS.map((f) => `- [${f.nom}](${m.SITE}/fonctionnalites/${f.slug}): ${f.texte}`).join('\n')}
- [Offres](${m.SITE}/offres): à l’unité, par abonnement ou sur devis ; la démo est offerte.
- [À propos](${m.SITE}/a-propos): d’où vient Diagly, qui l’a créé et qui le publie.
- [Sécurité](${m.SITE}/securite): hébergement en Suisse, connexion, cloisonnement des bureaux, ce qui est transmis à l’IA.
- [Blog](${m.SITE}/blog): guides pratiques sur le diagnostic de bâtiment en Suisse.
${m.ARTICLES.map((a) => `- [${a.titre}](${m.SITE}/blog/${a.slug}): ${a.description}`).join('\n')}

## Questions fréquentes

${m.QUESTIONS.map((q) => `### ${q.q}\n\n${q.r}`).join('\n\n')}
`
writeFileSync(join(DIST, 'llms.txt'), llms)

const articlesEnTexte = m.ARTICLES.map((a) => [
  `## ${a.titre}`,
  `${m.SITE}/blog/${a.slug} · ${a.date}`,
  `**En bref.** ${a.enBref}`,
  ...a.blocs.map((b) => [
    `### ${b.titre}`,
    ...(b.paragraphes ?? []),
    ...(b.liste ? [b.liste.map((l, i) => (b.ordonnee ? `${i + 1}. ${l}` : `- ${l}`)).join('\n')] : []),
  ].join('\n\n')),
  ...(a.faq ?? []).map((q) => `**${q.q}** ${q.r}`),
  ...(a.mention ? [a.mention] : []),
].join('\n\n')).join('\n\n---\n\n')
writeFileSync(join(DIST, 'llms-full.txt'), `${llms}\n## Articles\n\n${articlesEnTexte}\n`)

rmSync(SSR, { recursive: true, force: true })
console.log(`sitemap.xml (${adresses.length} adresses), llms.txt et llms-full.txt écrits.`)
