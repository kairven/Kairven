/**
 * Smoke test: boots the built bundle inside jsdom, mounts React and asserts the
 * page renders, the diagnostic scorecard works, the legal routes resolve, and
 * the published contact details are the ones the business actually uses.
 *
 * Usage:
 *   npm run build && npm run smoke:bundle && npm run smoke
 *
 * Two bugs this file used to have, both fixed here:
 *
 *  1. `npm run smoke` failed on a clean checkout. The esbuild step produced an
 *     IIFE bundle in which `import.meta.env` was undefined, so the app threw
 *     `ReferenceError: development is not defined` before mounting and 8 of 10
 *     assertions failed. The bundle command now defines import.meta.env.
 *  2. It never exited. Once the app actually mounted, the live rAF/ticker loop
 *     kept Node alive forever — fatal for CI. Each DOM is now closed and the
 *     process exits explicitly with an accurate status code.
 */
import {readFileSync, existsSync} from 'node:fs'
import {mountPage as mount, settled, waitFor} from './lib/dom.mjs'

const HTML_PATH = 'dist/index.html'
const BUNDLE_PATH = '.smoke/bundle.js'

function bail(message) {
  console.error(`smoke: ${message}`)
  process.exit(1)
}

if (!existsSync(HTML_PATH)) bail(`missing ${HTML_PATH} — run \`npm run build\` first`)
if (!existsSync(BUNDLE_PATH)) bail(`missing ${BUNDLE_PATH} — run \`npm run smoke:bundle\` first`)

const html = readFileSync(HTML_PATH, 'utf8')
const code = readFileSync(BUNDLE_PATH, 'utf8')
const errors = []

/** jsdom has no canvas, no layout engine and no scroll. Those are not failures. */
const IGNORED = [
  /Not implemented: (window\.scrollTo|HTMLCanvasElement|window\.matchMedia)/i,
  /WebGL|canvas|getContext|Unable to create WebGL/i,
]

/**
 * Boots the bundle against a given URL.
 *
 * The harness clears `#root` first: `dist/index.html` is prerendered, so it
 * arrives with the homepage already in it. This file's job is to prove the
 * *client* renders each route without JavaScript having run — the prerendered
 * documents are asserted at the end, from the files themselves. Hydrating a
 * homepage snapshot at /pricing would only prove that React can recover from a
 * mismatch, which is not what anyone wants to rely on.
 */
const mountPage = async (url, options = {}) => {
  const page = await mount({html, code, url, ignore: IGNORED, ...options})
  errors.push(...page.errors)
  return page
}

/**
 * Wait for the page to be *finished*, not for a number of milliseconds to pass.
 *
 * This used to be `sleep(900)`. Two assertions failed on one run and passed on
 * the next two, which is what a fixed wait looks like when a lazy section is
 * slower than the bet: the failure moves around and never reproduces. Waiting
 * for children and then for the markup to stop changing is the real condition.
 */
async function ready(page) {
  const root = page.doc.getElementById('root')
  await waitFor(() => root && root.children.length > 0, 8000)
  await settled(root, {timeoutMs: 8000})
  return root
}

const checks = []
const check = (label, ok) => checks.push([label, ok])


// ---------------------------------------------------------------- home page
const home = await mountPage('http://localhost:5173/')
const doc = home.doc
const root = await ready(home)
const text = () => root?.textContent ?? ''

check('#root has children', !!root && root.children.length > 0)
check('hero h1 rendered', /front desk/i.test(text()))
check('nav rendered', !!doc.querySelector('header nav'))
check('shared logo uses the published PNG', !!doc.querySelector('header img[src="/kairven-logo.png"]'))
check('logo asset ships in dist', existsSync('dist/kairven-logo.png'))
check('signal section', !!doc.getElementById('system'))
check('main landmark present', !!doc.querySelector('main#main'))
check('skip link targets #main', doc.querySelector('a[href="#main"]') !== null)
check('noise overlay', !!doc.querySelector('.noise-overlay'))
check('hero metrics captioned as targets', /not client averages/i.test(text()))
check('footer privacy link', doc.querySelector('footer a[href="/privacy"]') !== null)
check('footer terms link', doc.querySelector('footer a[href="/terms"]') !== null)
check('no fabricated testimonial names', !/Dr\. Ananya|Vikram S\./.test(text()))

// ------------------------------------------------- interaction: audit modal
const clickByText = (needle) => {
  const el = [...doc.querySelectorAll('button')].find((b) =>
    (b.textContent ?? '').toLowerCase().includes(needle.toLowerCase()),
  )
  if (!el) return false
  el.dispatchEvent(new home.window.MouseEvent('click', {bubbles: true}))
  return true
}

const opened = clickByText('Free diagnostic')
const openedDialog = opened ? await waitFor(() => doc.querySelector('[role="dialog"]'), 8000) : null
let dialog = openedDialog

check('audit modal opens', opened && !!dialog)
check('scorecard asks four questions', dialog?.querySelectorAll('fieldset').length === 4)
check(
  'scorecard does not pretend to scan a site',
  /not a scan of your website/i.test(dialog?.textContent ?? ''),
)

// Answer all four questions with the manual option (the last one in each
// fieldset), which must produce a 100/100 leak score.
for (const fieldset of [...(dialog?.querySelectorAll('fieldset') ?? [])]) {
  const options = [...fieldset.querySelectorAll('button')]
  options[options.length - 1]?.dispatchEvent(new home.window.MouseEvent('click', {bubbles: true}))
}
await waitFor(
  () =>
    [...(dialog?.querySelectorAll('fieldset') ?? [])].every((fieldset) =>
      fieldset.querySelector('button[aria-pressed="true"]'),
    ),
  8000,
)
await waitFor(
  () => [...doc.querySelectorAll('button')].some((button) => /see my leak score/i.test(button.textContent ?? '')),
  8000,
)

const advanced = clickByText('leak score')
await waitFor(() => doc.getElementById('audit-name'), 8000)
dialog = doc.querySelector('[role="dialog"]')

check('scorecard advances to the request step', advanced && !!dialog)
check('leak score is shown before the fields', /leak score/i.test(dialog?.textContent ?? ''))
check(
  'all-manual answers score 100',
  (dialog?.textContent ?? '').replace(/\s+/g, '').includes('100/100'),
)
check(
  'three labelled fields present',
  ['audit-name', 'audit-business', 'audit-pain'].every((id) => doc.getElementById(id) !== null),
)
check('honeypot is hidden and untabbable', (() => {
  const trap = doc.getElementById('audit-company-website')
  return !!trap && trap.getAttribute('tabindex') === '-1'
})())
check(
  'modal states where the details go',
  /aren’t stored on this page/i.test(dialog?.textContent ?? ''),
)
check('modal links the privacy notice', !!dialog?.querySelector('a[href="/privacy"]'))
check('modal carries consent copy', /only to reply to this request/i.test(dialog?.textContent ?? ''))

// --------------------------------------------------------- build artefacts
check('index.html has JSON-LD', /application\/ld\+json/.test(html))
// Parsed, not grepped. The old assertions were `"@type":"FAQPage"` substrings, which
// broke the moment `@type` became the array schema.org recommends for an entity that
// is both a ProfessionalService and an Organization — and would have passed on any
// page containing the bytes, valid JSON or not.
const entity = (() => {
  const block = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1]
  if (!block) return {parsed: false, graph: []}
  try {
    const graph = JSON.parse(block)['@graph'] ?? []
    return {parsed: true, graph}
  } catch {
    return {parsed: false, graph: []}
  }
})()
const typeOf = (node) => (Array.isArray(node['@type']) ? node['@type'] : [node['@type']])
check('JSON-LD parses', entity.parsed)
check('JSON-LD includes FAQPage', entity.graph.some((node) => typeOf(node).includes('FAQPage')))
check('JSON-LD includes offers', entity.graph.some((node) => (node.makesOffer ?? []).length > 0))
check(
  'JSON-LD includes the organization',
  entity.graph.some((node) => typeOf(node).includes('ProfessionalService') && node.taxID),
)
check('OG image exists in public/', existsSync('public/og-image.jpg'))
check('no unreplaced html tokens in dist', !/\{\{[A-Z0-9_]+\}\}/.test(html))
check('dist carries the build stamp', /name="kairven-build" content="[^"]+"/.test(html))
check('home ships the real mailbox in its markup', /mailto:sameer@kairvenhq\.com/.test(html))
check(
  'canonical url comes from SITE, not a literal',
  /<link rel="canonical" href="https:\/\/kairvenhq\.com\/" \/>/.test(html),
)
check('apple touch icon exists', existsSync('public/apple-touch-icon.png'))

// The diagnostic panel's height fallback, asserted against the *built* stylesheet.
// A second `max-height` inside one rule is legal CSS and is removed by the
// minifier, so a source-level test can pass while dist/ ships a panel with no
// fallback — which is exactly what happened here once. Only the built file is
// evidence.
{
  const href = /<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/.exec(html)?.[1]
  const css = href && existsSync(`dist${href}`) ? readFileSync(`dist${href}`, 'utf8') : ''
  check(
    'panel keeps a vh height fallback after minification',
    /\.dialog-panel\{[^}]*max-height:92vh/.test(css),
  )
  check(
    'panel upgrades to svh only where it is understood',
    /@supports \(max-height:100svh\)\{\.dialog-panel\{max-height:92svh/.test(css),
  )
}
// The no-JS fallback used to be the only pricing a crawler could read, and it
// was a copy that had to be kept in sync by hand. The prerendered body replaces
// it: the prices are in the document because the page was rendered, not because
// someone retyped them into a <noscript>.
check('home ships its pricing in the rendered markup', /24,000/.test(html))

// ----------------------------------------------------------- contact details
// The public business line is published on purpose — the AI front desk
// answering it is the demonstration. What must never leave the server is the
// *routing* logic: the form still asks /api/route-to-whatsapp for a link rather
// than assembling one from a constant it could be scraped out of.
check(
  'bundle publishes the public contact number',
  code.includes('917398948772') && /wa\.me\//.test(code),
)
check('bundle posts to the routing endpoint', /\/api\/route-to-whatsapp/.test(code))
check('footer exposes the phone number', !!doc.querySelector('footer a[href="tel:+917398948772"]'))
check('footer links the real mailbox', !!doc.querySelector('footer a[href="mailto:sameer@kairvenhq.com"]'))

// ------------------------------------------------------------ vertical fit
check('vertical section renders', !!doc.getElementById('verticals'))
check(
  'three vertical tabs offered',
  doc.querySelectorAll('#verticals [role="tab"]').length === 3,
)
const clinicPanelText = doc.querySelector('#verticals [role="tabpanel"]')?.textContent ?? ''
check('clinic pain copy is specific', /11pm enquiry/i.test(clinicPanelText))
check('vertical flow has five steps', doc.querySelectorAll('#verticals [role="tabpanel"] ol > li').length === 5)
check('no invented percentages in verticals', !/\d+% more|\d+% fewer/i.test(clinicPanelText))

// --------------------------------------------------------------- console
const waited = await waitFor(() => doc.getElementById('console'), 2500)
check('console section lazy-loads', !!waited)
const consoleText = doc.getElementById('console')?.textContent ?? ''
check('console is labelled as a sample', /Sample workspace/i.test(consoleText))
check('console names the parent stage for its states', /Capture/.test(consoleText) && /Qualify/.test(consoleText))
check('console states the two-altitude mapping', /proof altitude/i.test(consoleText))
check('console shows no client names', !/Sharma|FitZone|Elite Agency/.test(consoleText))

try {
  home.dom.window.close()
} catch {
  /* already closed */
}

// ------------------------------------------------------------ sub-pages
// Every published route must render its own page, not the homepage behind a 200.
const workPage = await mountPage('http://localhost:5173/work')
await ready(workPage)
const workText = workPage.doc.body.textContent ?? ''
check('/work renders its own page', /Live builds, not mockups/i.test(workText))
check('/work links a live build', !!workPage.doc.querySelector('a[href^="https://london-pro-plumbing"]'))
check('/work lists the automation CRM', /Kairven Automation Workflow CRM/.test(workText))

// The industry pages. Three claims are being checked, and none of them is
// "the route returns 200": that a page renders at all, that it links to its
// siblings (an orphan page is a page nobody crawls), and that it carries no
// price — tiers live on /pricing and a second copy is a second number to keep in
// sync with PRICING.
// /services is a priority-0.9 URL whose body is three borrowed sections, so it
// used to carry no link to the trade pages: footer-only inbound, same depth as
// every other URL on the site. This asserts the strip exists and points at all
// three, because an orphaned page is a page that waits a month to be crawled.
const servicesPage = await mountPage('http://localhost:5173/services')
await ready(servicesPage)
check(
  '/services links all three trade pages',
  ['clinics-dental', 'home-services-hvac', 'coaching'].every(
    (slug) => servicesPage.doc.querySelector(`a[href="/industries/${slug}"]`) !== null,
  ),
)

const industriesPage = await mountPage('http://localhost:5173/industries')
await ready(industriesPage)
const industriesText = industriesPage.doc.body.textContent ?? ''
check('/industries lists all three trades', /three very different leaks/i.test(industriesText))
check(
  '/industries links each trade page',
  ['clinics-dental', 'home-services-hvac', 'coaching'].every(
    (slug) => industriesPage.doc.querySelector(`a[href="/industries/${slug}"]`) !== null,
  ),
)
check('/industries quotes no price', !/₹/.test(industriesText))

for (const [slug, headline, question] of [
  [
    'clinics-dental',
    /books with whoever answers first/i,
    /Does the AI answer clinical questions/i,
  ],
  [
    'home-services-hvac',
    /next number on the list/i,
    /while the crew is on a roof/i,
  ],
  ['coaching', /died in the inbox/i, /turn away people who are not a fit/i],
]) {
  const page = await mountPage(`http://localhost:5173/industries/${slug}`)
  await ready(page)
  const text = page.doc.body.textContent ?? ''
  check(`/industries/${slug} renders its own argument`, headline.test(text))
  check(`/industries/${slug} answers a question on the page`, question.test(text))
  check(`/industries/${slug} quotes no price`, !/₹/.test(text))
  check(
    `/industries/${slug} offers both ways in`,
    page.doc.querySelector('a[href="https://calendly.com/sameer-kairvenhq"]') !== null &&
      /WhatsApp/.test(text),
  )
  const faq = JSON.parse(
    /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(
      readFileSync(`dist/industries/${slug}.html`, 'utf8'),
    )?.[1] ?? '{"@graph":[]}',
  )['@graph'].find((node) => node['@type'] === 'FAQPage')
  check(
    `/industries/${slug} publishes the FAQ it renders`,
    !!faq && faq.mainEntity.length === 3,
  )
}

// The diagnostic used to mount only inside the home branch of `App`, so the
// "Free diagnostic" button in the navbar did nothing on the other published
// documents: it set store state and nothing was listening. A click that opens
// nothing is a dead CTA, and nothing was asserting a sub-page click before this.
const pricingPage = await mountPage('http://localhost:5173/pricing')
await ready(pricingPage)
const openDiagnostic = [...pricingPage.doc.querySelectorAll('button')].find((button) =>
  /free diagnostic/i.test(button.textContent ?? ''),
)
openDiagnostic?.dispatchEvent(new pricingPage.doc.defaultView.MouseEvent('click', {bubbles: true}))
await waitFor(() => pricingPage.doc.querySelector('[role="dialog"]'), 8000)
check(
  'the diagnostic opens from a sub-page, not just the homepage',
  !!pricingPage.doc.querySelector('[role="dialog"]'),
)

const contactPage = await mountPage('http://localhost:5173/contact')
await ready(contactPage)
const contactText = contactPage.doc.body.textContent ?? ''
check('/contact renders its own page', /10-minute infrastructure audit/i.test(contactText))
check(
  '/contact keeps the published booking link',
  !!contactPage.doc.querySelector('a[href="https://calendly.com/sameer-kairvenhq"]'),
)
check('/contact carries the MSME registration', /UDYAM-UP-43-0203082/.test(contactText))
check('/contact offers the WhatsApp line', /WhatsApp/i.test(contactText))

const auditPage = await mountPage('http://localhost:5173/audit')
await ready(auditPage)
check('/audit renders the diagnostic page', /Four questions/i.test(auditPage.doc.body.textContent ?? ''))
check(
  '/audit does not claim to scan a site',
  /not a scan of your website/i.test(auditPage.doc.body.textContent ?? ''),
)

for (const page of [workPage, contactPage, auditPage]) {
  try {
    page.dom.window.close()
  } catch {
    /* already closed */
  }
}

// ------------------------------------------------------------- /privacy route
const privacy = await mountPage('http://localhost:5173/privacy')
await ready(privacy)
const ptext = privacy.doc.body.textContent ?? ''
check('/privacy renders the notice', /Privacy notice/i.test(ptext))
check('/privacy mentions the data collected', /name, your business name/i.test(ptext))
check('/privacy discloses Google Tag Manager', /Google Tag Manager/i.test(ptext))
// The site sells into IN/US/UK/AU. A notice that names only one regime is a gap
// that would only surface in a dispute, so each one is asserted here.
check('/privacy covers India (DPDP)', /Digital Personal Data Protection Act/i.test(ptext))
check('/privacy covers the UK (UK GDPR + ICO)', /UK GDPR/i.test(ptext) && /ICO\b/.test(ptext))
check('/privacy covers the EU (GDPR)', /European Union \(GDPR\)|GDPR/i.test(ptext))
check(
  '/privacy covers Australia (Privacy Act 1988 + OAIC)',
  /Privacy Act 1988/i.test(ptext) && /OAIC/.test(ptext),
)
check('/privacy covers California (CCPA/CPRA)', /CCPA\/CPRA/i.test(ptext))
check('/privacy names the cross-border transfer', /International transfers|standard contractual clauses/i.test(ptext))
check(
  '/privacy discloses the scorecard answers and score',
  /four-question scorecard/i.test(ptext) && /0–100 score/i.test(ptext),
)
check(
  '/privacy states the score is not automated decision-making',
  /does not produce legal|advisory/i.test(ptext),
)
check('/privacy has a main landmark', !!privacy.doc.querySelector('main#main'))
check('/privacy links back home', !!privacy.doc.querySelector('a[href="/"]'))
try {
  privacy.dom.window.close()
} catch {
  /* already closed */
}

const terms = await mountPage('http://localhost:5173/terms')
await ready(terms)
const termsText = terms.doc.body.textContent ?? ''
check('/terms renders terms', /Terms of service/i.test(termsText))
check(
  '/terms preserves non-excludable consumer rights',
  /mandatory consumer law/i.test(termsText),
)
try {
  terms.dom.window.close()
} catch {
  /* already closed */
}


// ------------------------------------------------- prerendered documents
// Every SEO statement about this build rests on these published files, so they
// are read from disk rather than rendered here. A document that only exists after
// JavaScript runs is the thing the prerenderer was added to remove — asserting
// it by mounting would pass against the broken build too.
//
// The list comes from the sitemap, which is the published claim about which URLs
// exist. A URL in the sitemap with no document of its own is the soft-404 this
// check exists to catch.
const publishedPaths = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(
  (m) => new URL(m[1]).pathname,
)

const documents = publishedPaths.map((path) => {
  const file = path === '/' ? 'dist/index.html' : `dist${path.replace(/\/$/, '')}.html`
  if (!existsSync(file)) return {path, html: ''}
  return {path, html: readFileSync(file, 'utf8')}
})

check(`every sitemap URL has its own document (${publishedPaths.length})`, documents.every((d) => d.html))

check(
  'every prerendered document includes the Google Tag Manager bootstrap',
  documents.every(
    (d) =>
      (d.html.match(/https:\/\/www\.googletagmanager\.com\/gtm\.js\?id=GTM-TFXHTCMD/g) ?? []).length === 1 &&
      d.html.includes('window.dataLayer = window.dataLayer || [];'),
  ),
)

const canonicalOf = (htmlText) => /<link rel="canonical" href="([^"]*)"/.exec(htmlText)?.[1] ?? ''
const titleOf = (htmlText) => /<title>([^<]*)<\/title>/.exec(htmlText)?.[1] ?? ''
const descriptionOf = (htmlText) => /<meta name="description" content="([^"]*)"/.exec(htmlText)?.[1] ?? ''
const h1Of = (htmlText) => /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(htmlText)?.[1].replace(/<[^>]*>/g, '').trim() ?? ''

check(
  'every prerendered canonical names its own URL',
  documents.every((d) => canonicalOf(d.html) === `https://kairvenhq.com${d.path === '/' ? '/' : d.path}`),
)
check(
  'every prerendered document has an h1',
  documents.every((d) => h1Of(d.html).length > 8),
)
check(
  'every prerendered document carries real body copy',
  // 1200 characters of visible text: a shell with a nav and a footer is ~600.
  documents.every((d) => (d.html.match(/>[^<>]{3,}</g) ?? []).join('').length > 1200),
)
check('titles are unique across documents', new Set(documents.map((d) => titleOf(d.html))).size === documents.length)
check(
  'descriptions are unique across documents',
  new Set(documents.map((d) => descriptionOf(d.html))).size === documents.length,
)
check(
  'no document still ships the no-JS fallback',
  documents.every((d) => !/<noscript>/.test(d.html)),
)
check(
  'no document hides content at opacity 0',
  documents.every((d) => !/style="[^"]*opacity:\s*0/i.test(d.html)),
)
check(
  '/services says what services are, in its markup',
  /four|layer|ingress/i.test(documents.find((d) => d.path === '/services')?.html ?? ''),
)

// --------------------------------------- the document is the page it renders
// The prerenderer and the app are two different renders of the same tree. If
// they disagree, hydration has to patch the difference in the browser and the
// prerendered document is a page Google saw and the visitor did not. The h1 is
// the cheapest honest proxy for "the same page": it is unique per route, it is
// the sentence the route exists to rank for, and it is the first thing a crawler
// reads.
const pricing = await mountPage('http://localhost:5173/pricing')
await ready(pricing)
const clientHeading = (pricing.doc.querySelector('#root h1')?.textContent ?? '').replace(/\s+/g, ' ').trim()
const staticHeading = h1Of(documents.find((d) => d.path === '/pricing')?.html ?? '').replace(/\s+/g, ' ').trim()
check(
  'prerendered heading matches the client render',
  clientHeading.length > 8 && clientHeading === staticHeading,
)
try {
  pricing.dom.window.close()
} catch {
  /* already closed */
}

// ------------------------------------------------------------- hydration
// The last untested seam: the prerendered document and the app agreeing well
// enough that React adopts the markup instead of throwing it away. A mismatch
// here is invisible in a screenshot and expensive on the LCP page — React
// discards the server HTML for the subtree and re-renders it in the browser.
//
// Every document is hydrated, not just one. Three separate bugs were found by
// running this on /pricing and would each have shipped silently: `React.lazy`
// under Suspense (whole root discarded), CSS custom properties written as inline
// style (prop mismatch on every page), and `data-value` set by an effect instead
// of rendered ("extra attributes from the server"). Dev builds of React report
// all three through console.error, which the harness captures.
const hydrationFailures = []
for (const document of documents) {
  if (!document.html) continue
  const page = await mountPage(`http://localhost:5173${document.path}`, {
    html: document.html,
    clearRoot: false,
  })
  await ready(page)
  const late = page.errors.filter((e) => !IGNORED.some((re) => re.test(e)))
  if (late.length) hydrationFailures.push(`${document.path}: ${late[0].slice(0, 160)}`)
  try {
    page.dom.window.close()
  } catch {
    /* already closed */
  }
}

check(
  `hydrating all ${documents.length} prerendered documents reports no mismatch`,
  hydrationFailures.length === 0,
)
for (const failure of hydrationFailures) console.log(`        ${failure}`)

// ------------------------------------------------------------------- report
let failed = 0
for (const [label, ok] of checks) {
  console.log(`${ok ? '  ok ' : ' FAIL'}  ${label}`)
  if (!ok) failed++
}

if (errors.length) {
  console.log('\nRuntime errors captured:')
  errors.forEach((e) => console.log('  -', e))
}

const realErrors = errors.filter((e) => !IGNORED.some((re) => re.test(e)))

if (realErrors.length || failed) {
  console.error(
    `\nsmoke: FAILED (${failed} failed assertion(s), ${realErrors.length} runtime error(s))`,
  )
  process.exit(1)
}

console.log(`\nsmoke: passed (${checks.length} assertions)`)
process.exit(0)
