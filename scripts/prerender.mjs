#!/usr/bin/env node
/**
 * Prerender the ten routes into ten documents.
 *
 *   npm run build            # vite build, then this
 *   node scripts/prerender.mjs
 *
 * HOW IT WORKS
 *
 * `scripts/prerender-ssr.tsx` is bundled for Node, then rendered once per route
 * with a jsdom `window` installed in the global scope at that route's URL — the
 * app reads `window.location.pathname`, so the URL *is* the routing decision, and
 * there is only ever one renderer to keep honest.
 *
 * The head is composed separately (`prerender-document.mjs`) from
 * `src/data/pages.ts`, because `<title>`, canonical, description and JSON-LD are
 * document-level and React does not own them.
 *
 * WHAT THIS REPLACED
 *
 * The first version of this script booted the built bundle in jsdom and
 * snapshotted `#root`. It worked, and it produced markup that failed hydration on
 * nine of ten routes: a snapshot is the DOM *after* effects, and hydration
 * compares against the tree *before* them. Reveal classes, an animation's inline
 * styles, a JS-assigned `tabindex` — each one is a mismatch, and React's answer to
 * a mismatch is to discard the prerendered document in the browser. Server
 * rendering removes the whole category.
 */
import {mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {JSDOM} from 'jsdom'
import {installBrowserShims} from './lib/dom.mjs'
import {canonicalFor, composeDocument, verifyDocument} from './prerender-document.mjs'

const ROOT = process.cwd()
const WORK = join(ROOT, '.prerender')
const BASE_HTML = join(ROOT, 'dist', 'index.html')

const bail = (message) => {
  console.error(`prerender: ${message}`)
  process.exit(1)
}

let html
try {
  html = readFileSync(BASE_HTML, 'utf8')
} catch {
  bail('dist/index.html is missing — run `vite build` first.')
}

mkdirSync(WORK, {recursive: true})

// ---------------------------------------------------------------- data + app
// SITE.url and DOCUMENTS come from the same source the site does. Bundled because
// Node cannot import TypeScript; not hand-copied, because a prerender that
// disagrees with the app about the canonical domain is the failure
// `scripts/assert-release.mjs` exists to stop.
await build({
  stdin: {
    contents: `export {DOCUMENTS} from './src/data/pages'\nexport {SITE} from './src/data/content'\nexport {organizationNode} from './src/data/schema'\n`,
    resolveDir: ROOT,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: join(WORK, 'data.mjs'),
  logLevel: 'warning',
})

await build({
  entryPoints: [join(ROOT, 'scripts', 'prerender-ssr.tsx')],
  bundle: true,
  // CommonJS: react-dom/server is CJS and requires Node builtins, which an ESM
  // bundle cannot satisfy ("Dynamic require of \"stream\" is not supported").
  format: 'cjs',
  platform: 'node',
  outfile: join(WORK, 'ssr.cjs'),
  loader: {'.css': 'empty'},
  alias: {'@': join(ROOT, 'src')},
  define: {
    'import.meta.env': JSON.stringify({DEV: false, PROD: true, MODE: 'production', BASE_URL: '/', SSR: true}),
    'process.env.NODE_ENV': '"production"',
  },
  jsx: 'automatic',
  logLevel: 'warning',
})

const {DOCUMENTS, SITE, organizationNode} = await import(pathToFileURL(join(WORK, 'data.mjs')).href)

// The entity node the homepage publishes, reused verbatim on every other route so
// nine documents stop pointing at an `@id` they never define. Built once, here.
const organization = organizationNode()

// The module scope needs a window before the app is imported: GSAP's plugin
// registration and the store both probe for one at import time. Each route then
// swaps in a window whose location is that route's URL.
const shell = new JSDOM('<!doctype html><html><body></body></html>', {url: canonicalFor(SITE.url, '/')})
/** `navigator` is a getter on globalThis in Node 21+, so it needs a define. */
function installWindow(win) {
  Object.assign(globalThis, {window: win, document: win.document})
  for (const key of ['HTMLElement', 'Element', 'Node', 'SVGElement', 'Event', 'MouseEvent']) {
    globalThis[key] = win[key]
  }
  Object.defineProperty(globalThis, 'navigator', {value: win.navigator, configurable: true, writable: true})
  globalThis.getComputedStyle = win.getComputedStyle.bind(win)
  // GSAP's plugin registration calls the bare `requestAnimationFrame` identifier
  // at import time, not `window.requestAnimationFrame`.
  globalThis.requestAnimationFrame = win.requestAnimationFrame?.bind(win) ?? ((cb) => setTimeout(() => cb(Date.now()), 16))
  globalThis.cancelAnimationFrame = win.cancelAnimationFrame?.bind(win) ?? ((id) => clearTimeout(id))
  globalThis.self = win
}

installWindow(shell.window)
installBrowserShims(shell.window, {reducedMotion: true})

const {render} = createRequire(import.meta.url)(join(WORK, 'ssr.cjs'))

// --------------------------------------------------------------------- render
const problems = []
const rows = []

for (const doc of DOCUMENTS) {
  const url = canonicalFor(SITE.url, doc.path)
  const routeDom = new JSDOM(html, {url})

  installWindow(routeDom.window)

  let body = ''
  try {
    body = render()
  } catch (error) {
    problems.push(`${doc.path}: render threw — ${error instanceof Error ? error.message : String(error)}`)
  }

  if (body && body.length < 500) problems.push(`${doc.path}: prerendered body is ${body.length} bytes — too small to be a page`)

  const document = composeDocument({base: html, doc, body, siteUrl: SITE.url, organization})
  problems.push(...verifyDocument({html: document, doc, siteUrl: SITE.url}))

  // `<route>.html`, not `<route>/index.html`.
  //
  // Measured on the preview deployment: a directory index answers `/audit` with a
  // 301 to `/audit/`, so the URL in the sitemap and the URL the document is served
  // from disagree, and `curl /audit` (no -L) prints nothing at all. Pages serves
  // `<route>.html` at `<route>` with no redirect, which is the URL every link, every
  // canonical and the sitemap already use.
  const target = doc.path === '/' ? BASE_HTML : join(ROOT, 'dist', `${doc.path.slice(1)}.html`)
  mkdirSync(dirname(target), {recursive: true})
  writeFileSync(target, document)

  rows.push({
    path: doc.path,
    bytes: Buffer.byteLength(document),
    h1: (/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(body)?.[1] ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 52),
  })

  routeDom.window.close()
}

for (const row of rows) {
  console.log(`  ${row.path.padEnd(10)} ${String(row.bytes).padStart(6)} B  ${row.h1}`)
}

if (problems.length) {
  console.error(`\nprerender: ${problems.length} problem(s)`)
  for (const problem of problems) console.error(`  • ${problem}`)
  process.exit(1)
}

// Leave nothing behind: `.prerender/` holds a bundled copy of the app, and a
// stale one is the kind of thing that gets loaded by accident.
rmSync(WORK, {recursive: true, force: true})

console.log(`prerender: ${rows.length} documents written`)
process.exit(0)
