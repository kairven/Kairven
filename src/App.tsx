import {useEffect} from 'react'
import {ScrollTrigger} from '@/lib/gsap.config'
import {destroySmoothScroll, initSmoothScroll} from '@/lib/smoothScroll'
import {Navbar} from './components/Navbar'
import {Hero} from './components/Hero'
import {TrustStrip} from './components/TrustStrip'
import {SignalSystem} from './components/SignalSystem'
import {Verticals} from './components/Verticals'
import {SandboxDemo} from './components/SandboxDemo'
import {AuditModal} from './components/AuditModal'
import {ScrollProgress} from './components/ScrollProgress'
import {Faq} from './components/Faq'
import {PAGE_ROUTES, type PageRoute} from './data/content'

// Every section is imported eagerly, and that is a deliberate reversal.
//
// The sections used to be `React.lazy` so the first paint would not wait for
// below-the-fold code. That is the right call for a client-rendered page and the
// wrong one for a prerendered document: hydration cannot wait. A lazy component
// under <Suspense> cannot produce its server markup synchronously, so React
// declares a mismatch, discards the prerendered DOM and re-renders the whole
// root in the browser — the exact content the prerenderer exists to deliver,
// thrown away a few hundred milliseconds after it arrived.
//
// Measured on /pricing before this change: "There was an error while hydrating.
// Because the error happened outside of a Suspense boundary, the entire root
// will switch to client rendering." The LCP content is in the HTML now, so
// splitting buys first paint nothing; one bundle that hydrates is worth more
// than several that do not.
import {OpsConsole} from './components/OpsConsole'
import {Architecture} from './components/Architecture'
import {Comparison} from './components/Comparison'
import {Pricing} from './components/Pricing'
import {Origin} from './components/Origin'
import {FinalCta} from './components/FinalCta'
import {Footer} from './components/Footer'
import {Legal} from './components/Legal'
import {Page} from './components/Page'
import {IndustriesIndex, IndustryPage, IndustryMissing, industryFromPath} from './components/Industries'

/**
 * `'industries'` is a route of its own because the URL space is nested:
 * `/industries` and `/industries/<slug>` share a branch, but `<slug>` decides
 * which document renders. `currentRoute()` therefore reports the branch and
 * `industryFromPath()` reports the leaf.
 */
type Route = 'home' | 'privacy' | 'terms' | 'industries' | PageRoute

/**
 * Static routes, no router dependency.
 *
 * Every route is served by the same index.html (`_redirects` lists them
 * explicitly, then falls back), so the path is read here and rendered
 * client-side. Ten URLs exist because the domain already had ten indexed pages
 * before this build: replacing them with a single-page site would have turned
 * /services, /pricing and /audit — all priority 0.9 — into soft-404s.
 */
function currentRoute(): Route {
  if (typeof window === 'undefined') return 'home'
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase()
  if (path === '/privacy') return 'privacy'
  if (path === '/terms') return 'terms'
  if (path === '/industries' || path.startsWith('/industries/')) return 'industries'
  const slug = path.replace(/^\//, '')
  if ((PAGE_ROUTES as readonly string[]).includes(slug)) return slug as PageRoute
  return 'home'
}

/**
 * The branch tree, kept separate from `App` so the modal can be mounted once for
 * every route instead of per branch.
 *
 * It used to be mounted only in the home branch, which silently broke the CTA on
 * the other nine documents: `openAudit()` flipped store state and nothing was
 * listening, so the diagnostic button did nothing on `/pricing`, `/contact`,
 * `/audit` and every industry page. A modal that only exists on the homepage is
 * a modal that does not exist.
 */
function RouteView({route}: {route: Route}) {
  if (route === 'industries') {
    const path = window.location.pathname.replace(/\/+$/, '').toLowerCase()
    if (path === '/industries') return <IndustriesIndex />
    const industry = industryFromPath(path)
    return industry ? <IndustryPage industry={industry} /> : <IndustryMissing />
  }

  if (route === 'privacy' || route === 'terms') {
    return <Legal kind={route} />
  }

  if (route !== 'home') {
    return <Page route={route} />
  }

  return (
    <>
      <a
        href="#main"
        className="sr-only rounded-md bg-volt px-4 py-2 text-sm font-medium text-[#07080a] focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100]"
      >
        Skip to content
      </a>

      <div className="noise-overlay" aria-hidden="true" />
      <ScrollProgress />
      <Navbar />

      {/* tabIndex={-1} so the skip link actually moves keyboard focus here. */}
      <main id="main" tabIndex={-1}>
        <Hero />
        <TrustStrip />

        {/* Self-selection first: a visitor who finds their own week described
            reads the rest of the page differently. */}
        <Verticals />
        <SignalSystem />

        <OpsConsole />

        <SandboxDemo />

        <Architecture />

        <Comparison />

        <Pricing />

        <Origin />

        <Faq />

        <FinalCta />
      </main>

      <Footer />
    </>
  )
}

export default function App() {
  const route = currentRoute()

  useEffect(() => {
    // Exactly one Lenis instance, one ticker. Nothing else may create a loop.
    initSmoothScroll()

    // Sections below the fold shift the document height after hydration;
    // refresh once the browser is idle so pinned triggers measure correctly.
    const refresh = () => ScrollTrigger.refresh()
    const id = window.setTimeout(refresh, 400)
    window.addEventListener('load', refresh)

    return () => {
      window.clearTimeout(id)
      window.removeEventListener('load', refresh)
      destroySmoothScroll()
    }
  }, [route])

  return (
    <>
      <RouteView route={route} />
      {/* One modal, every route. Its open state lives in the store, so the
          triggers in the navbar, footer, pricing cards and industry CTAs all
          resolve to the same instance. */}
      <AuditModal />
    </>
  )
}
