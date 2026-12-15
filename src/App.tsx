import {lazy, Suspense, useEffect} from 'react'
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

// Below-the-fold sections are code-split: none of this is needed for first
// paint, and keeping it out of the initial bundle is most of the LCP win.
const OpsConsole = lazy(() =>
  import('./components/OpsConsole').then((m) => ({default: m.OpsConsole})),
)
const Architecture = lazy(() =>
  import('./components/Architecture').then((m) => ({default: m.Architecture})),
)
const Comparison = lazy(() =>
  import('./components/Comparison').then((m) => ({default: m.Comparison})),
)
const Pricing = lazy(() => import('./components/Pricing').then((m) => ({default: m.Pricing})))
const Origin = lazy(() => import('./components/Origin').then((m) => ({default: m.Origin})))
const FinalCta = lazy(() =>
  import('./components/FinalCta').then((m) => ({default: m.FinalCta})),
)
const Footer = lazy(() => import('./components/Footer').then((m) => ({default: m.Footer})))
const Legal = lazy(() => import('./components/Legal').then((m) => ({default: m.Legal})))
const Page = lazy(() => import('./components/Page').then((m) => ({default: m.Page})))

type Route = 'home' | 'privacy' | 'terms' | PageRoute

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
  const slug = path.replace(/^\//, '')
  if ((PAGE_ROUTES as readonly string[]).includes(slug)) return slug as PageRoute
  return 'home'
}

function SectionFallback({height = '60vh'}: {height?: string}) {
  return <div style={{minHeight: height}} aria-hidden="true" />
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

  if (route === 'privacy' || route === 'terms') {
    return (
      <Suspense fallback={<SectionFallback height="100vh" />}>
        <Legal kind={route} />
      </Suspense>
    )
  }

  if (route !== 'home') {
    return (
      <Suspense fallback={<SectionFallback height="100vh" />}>
        <Page route={route} />
      </Suspense>
    )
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

        <Suspense fallback={<SectionFallback height="90vh" />}>
          <OpsConsole />
        </Suspense>

        <Suspense fallback={<SectionFallback />}>
          <SandboxDemo />
        </Suspense>

        <Suspense fallback={<SectionFallback height="80vh" />}>
          <Architecture />
        </Suspense>

        <Suspense fallback={<SectionFallback />}>
          <Comparison />
        </Suspense>

        <Suspense fallback={<SectionFallback height="80vh" />}>
          <Pricing />
        </Suspense>

        <Suspense fallback={<SectionFallback />}>
          <Origin />
        </Suspense>

        <Faq />

        <Suspense fallback={<SectionFallback />}>
          <FinalCta />
        </Suspense>
      </main>

      <Suspense fallback={null}>
        <Footer />
      </Suspense>

      <AuditModal />
    </>
  )
}
