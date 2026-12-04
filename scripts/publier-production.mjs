#!/usr/bin/env node
/**
 * Prépare une mise en ligne : recopie le code dans le dépôt de production.
 *
 *   node scripts/publier-production.mjs           prépare et montre ce qui change
 *   node scripts/publier-production.mjs --pousser prépare, commite et pousse
 *
 * La production (Infomaniak) ne lit pas ce dépôt-ci. Elle suit le dépôt privé
 * Finalyn/diagly-deploy, cloné à côté de celui-ci (../diagly-deploy, ou le
 * chemin donné par DIAGLY_DEPLOY). Ce dépôt-là contient :
 *   - le serveur : un miroir des fichiers suivis de server/ ;
 *   - le front déjà construit, dans public/ : le serveur ne le construit pas ;
 *   - quatre choses qui lui sont propres et que ce script ne touche jamais :
 *     scripts/deploy.sh (lancé sur le serveur), son .gitignore, uploads/ et
 *     public/mobile (l'ancienne app mobile, toujours servie sous /mobile) ;
 *   - le classeur de la base CFC (prisma/base-cfc/*.xlsx), privé ;
 *   - l'import de la base CFC assemblé en un fichier (prisma/base-cfc/importer.mjs).
 *
 * Ensuite, sur le serveur :
 *   cd ~/sites/diagly.ch && git fetch origin && git reset --hard origin/main
 *   puis « Build de l'application » et « Redémarrer » dans le Manager Infomaniak.
 *
 * Seul du code commité part : le script refuse un dépôt source modifié.
 */
import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SOURCE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CIBLE = resolve(process.env.DIAGLY_DEPLOY ?? join(SOURCE, '..', 'diagly-deploy'))
const POUSSER = process.argv.includes('--pousser')

const PROTEGES = ['.gitignore', 'scripts/deploy.sh', 'uploads/.gitkeep']
// Le classeur de la base CFC (catalogue et prix du bureau) ne va pas dans ce
// dépôt-ci, qui est public : il n'existe que dans le dépôt de production, privé,
// où l'import le lit (prisma/base-cfc/importer.mjs).
const CLASSEUR = /^prisma\/base-cfc\/[^/]+\.xlsx$/
const protege = (f) => PROTEGES.includes(f) || f.startsWith('public/') || CLASSEUR.test(f)

const sh = (cmd, cwd, voir = false) =>
  voir ? (execSync(cmd, { cwd, stdio: 'inherit' }), '') : execSync(cmd, { cwd, encoding: 'utf8' }).trim()
const dire = (m) => console.log(`\n==> ${m}`)
const arreter = (m) => { console.error(`\nARRÊT : ${m}`); process.exit(1) }

// ------------------------------------------------------------- vérifications
if (!existsSync(join(CIBLE, '.git'))) arreter(`dépôt de production introuvable : ${CIBLE}`)
if (sh('git status --porcelain', SOURCE)) arreter('le dépôt source a des modifications non commitées.')
if (sh('git status --porcelain', CIBLE)) arreter(`le dépôt de production a des modifications : ${CIBLE}`)
if (sh('git rev-parse --abbrev-ref HEAD', CIBLE) !== 'main') arreter('le dépôt de production doit être sur main.')
// La clé des fonds de carte est inscrite dans le front au moment du build : sans
// elle, chaque carte publiée porte « API KEY REQUIRED ». Elle vit dans .env.local,
// qui n'est pas suivi : une copie de travail neuve ne l'a pas, il faut la recopier.
const ENVS = ['.env.production.local', '.env.local', '.env.production', '.env']
const cleCarto = process.env.VITE_CARTO_KEY ||
  ENVS.some((f) => existsSync(join(SOURCE, f)) && /^VITE_CARTO_KEY=\S/m.test(readFileSync(join(SOURCE, f), 'utf8')))
if (!cleCarto) arreter('VITE_CARTO_KEY manque (dans .env.local) : les cartes publiées porteraient « API KEY REQUIRED ».')

const branche = sh('git rev-parse --abbrev-ref HEAD', SOURCE)
const commit = sh('git rev-parse --short HEAD', SOURCE)
const titre = sh('git log -1 --pretty=%s', SOURCE)
dire(`Source : ${branche} @ ${commit} (${titre})`)

dire('Dépôt de production à jour')
sh('git pull --ff-only', CIBLE, true)

// ---------------------------------------------------------------------- front
dire('1/3  Front (build web, même origine que l’API)')
sh('npm run build', SOURCE, true)

// --------------------------------------------------------------------- serveur
dire('2/3  Serveur : miroir des fichiers suivis de server/')
const fichiers = sh('git ls-files', join(SOURCE, 'server')).split('\n').filter(Boolean)
for (const f of fichiers) {
  if (protege(f)) continue
  mkdirSync(dirname(join(CIBLE, f)), { recursive: true })
  cpSync(join(SOURCE, 'server', f), join(CIBLE, f))
}
const garder = new Set(fichiers)
const retires = sh('git ls-files', CIBLE).split('\n').filter((f) => f && !protege(f) && !garder.has(f))
for (const f of retires) rmSync(join(CIBLE, f))
console.log(`${fichiers.length} fichiers recopiés, ${retires.length} retirés`)

// L'import de la base CFC (prisma/base-cfc/importer.ts) emprunte du code au
// front (src/lib/base-cfc), absent du dépôt de production : il y échouerait.
// On le livre assemblé en un seul fichier, à côté de l'original, pour que ses
// chemins relatifs (../correspondance) restent justes. Sur le serveur :
//   node prisma/base-cfc/importer.mjs DIAGLY_base_CFC_v3.xlsx [--appliquer]
sh(`npx esbuild prisma/base-cfc/importer.ts --bundle --platform=node --format=esm --target=node20 --packages=external --log-level=warning "--banner:js=// Généré par scripts/publier-production.mjs depuis prisma/base-cfc/importer.ts : ne pas modifier." "--outfile=${join(CIBLE, 'prisma', 'base-cfc', 'importer.mjs')}"`, join(SOURCE, 'server'), true)
console.log('import de la base CFC assemblé : prisma/base-cfc/importer.mjs')

// -------------------------------------------------------------- front publié
dire('3/3  Front construit vers public/ (public/mobile conservé)')
const PUBLIC = join(CIBLE, 'public')
const ASSETS = join(PUBLIC, 'assets')
mkdirSync(PUBLIC, { recursive: true })
// Les fichiers de code des trois dernières versions publiées restent sur le
// serveur : un onglet ouvert avant une mise en ligne charge encore ses écrans
// au lieu de tomber sur des fichiers disparus (« Failed to fetch dynamically
// imported module »). Trois, et non une : on publie parfois plusieurs fois
// avant de mettre le serveur à jour, et c'est la version qui tourne qui
// compte. La liste de chaque version est gardée à côté, dans un fichier caché
// que le serveur ne sert pas.
const LISTE = join(PUBLIC, '.fichiers-de-la-version.json')
const GARDEES = 3
const lu = existsSync(LISTE) ? JSON.parse(readFileSync(LISTE, 'utf8')) : null
// Ancien format (une seule liste) ou première fois : ce qui est en place compte pour une version.
const historique = Array.isArray(lu?.[0]) ? lu : [lu ?? (existsSync(ASSETS) ? readdirSync(ASSETS) : [])]
for (const e of readdirSync(PUBLIC)) if (e !== 'mobile' && e !== 'assets') rmSync(join(PUBLIC, e), { recursive: true, force: true })
cpSync(join(SOURCE, 'dist'), PUBLIC, { recursive: true })
const nouveaux = readdirSync(join(SOURCE, 'dist', 'assets'))
const versions = [nouveaux, ...historique].slice(0, GARDEES)
const gardes = new Set(versions.flat())
let anciens = 0
for (const f of readdirSync(ASSETS)) {
  if (!gardes.has(f)) { rmSync(join(ASSETS, f)); anciens++ }
}
writeFileSync(LISTE, JSON.stringify(versions))
const precedents = new Set(versions.slice(1).flat().filter((f) => !nouveaux.includes(f)))
console.log(`fichiers de code : ${nouveaux.length} de cette version, ${precedents.size} des ${versions.length - 1} précédentes gardés, ${anciens} plus anciens retirés`)

// ------------------------------------------------------------------- résultat
sh('git add -A', CIBLE)
const bilan = sh('git diff --cached --shortstat', CIBLE)
if (!bilan) { dire('Rien ne change : la production a déjà cette version.'); process.exit(0) }
dire(`Changements : ${bilan}`)
console.log(sh('git diff --cached --name-status -- prisma/schema.prisma package.json', CIBLE) || '(schéma et dépendances inchangés)')

const date = new Date().toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' })
const message = `Version du ${date} : ${branche} @ ${commit}\n\n${titre}`
if (!POUSSER) {
  // Le dépôt de production retrouve exactement son état de départ (il était
  // propre, vérifié plus haut) : l'aperçu ne laisse rien derrière lui.
  sh('git reset -q --hard', CIBLE)
  sh('git clean -fdq', CIBLE)
  dire('Aperçu seulement. Relancer avec --pousser pour commiter et pousser.')
  process.exit(0)
}
execSync('git commit -q -F -', { cwd: CIBLE, input: message })
sh('git push -q origin main', CIBLE, true)
dire(`Poussé : ${sh('git log -1 --pretty="%h %s"', CIBLE)}`)
console.log([
  '',
  'Sur le serveur (voir DEPLOIEMENT.md) :',
  '  cd ~/sites/diagly.ch && git fetch origin && git reset --hard origin/main',
  "puis, dans le Manager Infomaniak : « Build de l'application », puis « Redémarrer ».",
  "Un changement du front seul n'a besoin que de la ligne git.",
].join('\n'))
