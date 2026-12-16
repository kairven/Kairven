/**
 * jsdom harness shared by the smoke test and the prerenderer.
 *
 * Both jobs need the same thing: a browser document, booted with a bundle, with
 * enough of the platform stubbed that React can mount. Keeping two copies of
 * that is how the smoke test and the build start disagreeing about what "the app
 * renders" means — and the prerenderer writing markup the smoke test would call
 * broken is exactly the kind of split that only shows up in production.
 *
 * Used by `scripts/smoke.mjs`, which renders the app per route in jsdom and
 * asserts what it says. The prerenderer does not use it: server rendering needs
 * no shims beyond the global `window` that `scripts/prerender.mjs` installs.
 */
import {JSDOM, VirtualConsole} from 'jsdom'

/** jsdom has no GPU, no layout engine and no `scrollTo`. These are the gaps. */
export function installBrowserShims(window, {reducedMotion = false} = {}) {
  window.matchMedia = (query) => ({
    // The prerenderer claims reduced motion so GSAP takes its documented
    // "show the content, skip the choreography" branch instead of leaving the
    // hero at opacity 0 in the markup we are about to ship.
    matches: /prefers-reduced-motion:\s*reduce/.test(query) ? reducedMotion : false,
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

  window.IntersectionObserver = class {
    constructor(cb) {
      this.cb = cb
    }
    observe(el) {
      this.cb([{isIntersecting: true, target: el, intersectionRatio: 1}], this)
    }
    unobserve() {}
    disconnect() {}
  }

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
}

/** Polls a predicate. Lazy sections and rAF tweens settle on their own schedule. */
export async function waitFor(predicate, timeoutMs = 4000, stepMs = 50) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const value = predicate()
    if (value) return value
    await new Promise((r) => setTimeout(r, stepMs))
  }
  return null
}

/**
 * Resolves once the markup has stopped changing.
 *
 * This replaces the fixed `await sleep(900)` the smoke test used to rely on.
 * A fixed wait is a bet that the slowest lazy section resolves in under 900ms on
 * every machine in CI; when it does not, a random subset of assertions fails and
 * the failure is not reproducible. Three identical samples in a row is the
 * actual condition we care about.
 */
export async function settled(root, {timeoutMs = 8000, stepMs = 60, samples = 3} = {}) {
  let last = ''
  let stable = 0
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    await new Promise((r) => setTimeout(r, stepMs))
    const current = root.innerHTML.length + ':' + (root.textContent ?? '').length
    stable = current === last ? stable + 1 : 0
    last = current
    if (stable >= samples) return true
  }
  return false
}

/**
 * Boot a document with a bundle, the way a browser would.
 *
 * Module scripts are stripped from the HTML: jsdom does not fetch subresources,
 * and leaving them in means every run prints a "not implemented" error that has
 * to be suppressed by pattern.
 */
export async function mountPage({html, code, url, reducedMotion = false, ignore = [], waitMs = 120, clearRoot = true}) {
  const errors = []
  const virtualConsole = new VirtualConsole()

  virtualConsole.on('jsdomError', (e) => {
    const message = String(e?.message ?? e)
    if (ignore.some((re) => re.test(message))) return
    errors.push(`jsdomError: ${message}`)
  })
  virtualConsole.on('error', (message) => {
    const text = String(message)
    if (ignore.some((re) => re.test(text))) return
    errors.push(`console.error: ${text}`)
  })

  const dom = new JSDOM(html.replace(/<script type="module"[^>]*><\/script>/g, ''), {
    url,
    pretendToBeVisual: true,
    runScripts: 'dangerously',
    virtualConsole,
  })

  installBrowserShims(dom.window, {reducedMotion})

  // Callers drive the client render from an empty container. A prerendered
  // document already has markup in #root, and leaving it there would make every
  // mount a hydration test instead of a render test.
  const container = dom.window.document.getElementById('root')
  if (container && clearRoot) container.innerHTML = ''

  const script = dom.window.document.createElement('script')
  script.textContent = code
  dom.window.document.body.appendChild(script)

  if (waitMs) await new Promise((r) => setTimeout(r, waitMs))

  return {dom, window: dom.window, doc: dom.window.document, errors}
}
