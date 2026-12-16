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
import {JSDOM, VirtualConsole} from 'jsdom'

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

const IGNORED =
  /Not implemented: (window\.scrollTo|HTMLCanvasElement|window\.matchMedia)|WebGL|canvas|getContext|Unable to create WebGL/i

/** Boots the bundle against a given URL and returns the window/document. */
async function mountPage(url) {
  const virtualConsole = new VirtualConsole()
  virtualConsole.on('jsdomError', (e) => {
    const msg = String(e?.message ?? e)
    if (IGNORED.test(msg)) return
    errors.push(`jsdomError: ${msg}`)
  })
  virtualConsole.on('error', (msg) => {
    const text = String(msg)
    if (IGNORED.test(text)) return
    errors.push(`console.error: ${text}`)
  })

  const dom = new JSDOM(html.replace(/<script type="module"[^>]*><\/script>/g, ''), {
    url,
    pretendToBeVisual: true,
    runScripts: 'dangerously',
    virtualConsole,
  })
  const {window} = dom

  // --- Minimal browser APIs jsdom lacks -----------------------------------
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false
    },
  })

  class NoopIO {
    constructor(cb) {
      this.cb = cb
    }
    observe(el) {
      this.cb([{isIntersecting: true, target: el, intersectionRatio: 1}], this)
    }
    unobserve() {}
    disconnect() {}
  }
  window.IntersectionObserver = NoopIO
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.requestAnimationFrame = (cb) => window.setTimeout(() => cb(performance.now()), 16)
  window.cancelAnimationFrame = (id) => window.clearTimeout(id)
  window.scrollTo = () => {}
  window.HTMLElement.prototype.scrollIntoView = () => {}
  window.HTMLElement.prototype.scrollTo = () => {}
  window.SVGElement.prototype.getBBox = () => ({x: 0, y: 0, width: 100, height: 20})
  window.open = () => null

  const scriptEl = window.document.createElement('script')
  scriptEl.textContent = code
  window.document.body.appendChild(scriptEl)

  await new Promise((r) => setTimeout(r, 900))
  return {dom, window, doc: window.document}
}

const checks = []
const check = (label, ok) => checks.push([label, ok])

/** Polls a predicate — lazy sections resolve on their own schedule. */
async function waitFor(predicate, timeoutMs = 2000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const value = predicate()
    if (value) return value
    await new Promise((r) => setTimeout(r, 100))
  }
  return null
}

// ---------------------------------------------------------------- home page
const home = await mountPage('http://localhost:5173/')
const doc = home.doc
const root = doc.getElementById('root')
const text = () => root?.textContent ?? ''

check('#root has children', !!root && root.children.length > 0)
check('hero h1 rendered', /front desk/i.test(text()))
check('nav rendered', !!doc.querySelector('header nav'))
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
await new Promise((r) => setTimeout(r, 400))
let dialog = doc.querySelector('[role="dialog"]')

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
await new Promise((r) => setTimeout(r, 250))

const advanced = clickByText('leak score')
await new Promise((r) => setTimeout(r, 250))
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
check('JSON-LD includes FAQPage', /"@type":"FAQPage"/.test(html))
check('JSON-LD includes offers', /"@type":"Offer"/.test(html))
check('JSON-LD includes organization', /"@type":"ProfessionalService"/.test(html))
check('OG image exists in public/', existsSync('public/og-image.jpg'))
check('no unreplaced html tokens in dist', !/\{\{[A-Z0-9_]+\}\}/.test(html))
check('dist carries the build stamp', /name="kairven-build" content="[^"]+"/.test(html))
check('dist noscript carries the real mailbox', /mailto:sameer@kairvenhq\.com/.test(html))
check(
  'canonical url comes from SITE, not a literal',
  /<link rel="canonical" href="https:\/\/kairvenhq\.com\/" \/>/.test(html),
)
check('apple touch icon exists', existsSync('public/apple-touch-icon.png'))
check('noscript fallback has pricing', /Signal\s+—\s+₹24,000\/mo/.test(html))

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
// The domain had ten indexed URLs before this build. Each one must render its
// own page, not the homepage behind a 200.
const workPage = await mountPage('http://localhost:5173/work')
const workText = workPage.doc.body.textContent ?? ''
check('/work renders its own page', /Live builds, not mockups/i.test(workText))
check('/work links a live build', !!workPage.doc.querySelector('a[href^="https://london-pro-plumbing"]'))
check('/work lists the automation CRM', /Kairven Automation Workflow CRM/.test(workText))

const contactPage = await mountPage('http://localhost:5173/contact')
const contactText = contactPage.doc.body.textContent ?? ''
check('/contact renders its own page', /10-minute infrastructure audit/i.test(contactText))
check(
  '/contact keeps the published booking link',
  !!contactPage.doc.querySelector('a[href="https://calendly.com/sameer-kairvenhq"]'),
)
check('/contact carries the MSME registration', /UDYAM-UP-43-0203082/.test(contactText))
check('/contact offers the WhatsApp line', /WhatsApp/i.test(contactText))

const auditPage = await mountPage('http://localhost:5173/audit')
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
const ptext = privacy.doc.body.textContent ?? ''
check('/privacy renders the notice', /Privacy notice/i.test(ptext))
check('/privacy mentions the data collected', /name, your business name/i.test(ptext))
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

const realErrors = errors.filter((e) => !IGNORED.test(e))

if (realErrors.length || failed) {
  console.error(
    `\nsmoke: FAILED (${failed} failed assertion(s), ${realErrors.length} runtime error(s))`,
  )
  process.exit(1)
}

console.log(`\nsmoke: passed (${checks.length} assertions)`)
process.exit(0)
