import {ArrowUpRight, MessageCircle, Phone} from 'lucide-react'
import {NAV_LINKS, PAGE_ROUTES, SITE, SOCIAL_PROFILES, whatsappLink} from '@/data/content'
import {useAppStore} from '@/lib/store'
import {Logo} from './Navbar'

/**
 * Footer.
 *
 * Legal links are real <a href> navigations rather than buttons: policy pages
 * must be reachable, right-clickable, shareable and visible to crawlers. The
 * absence of a privacy notice was a compliance problem, not a design detail —
 * the diagnostic form collects a name, a business and a free-text description
 * and forwards them to WhatsApp.
 */
export function Footer() {
  const openAudit = useAppStore((s) => s.openAudit)
  const year = new Date().getFullYear()

  return (
    <footer className="relative border-t border-white/[0.07] bg-[#07070a]">
      <div className="shell py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_0.9fr_0.9fr_1.1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <Logo />
              <span className="text-[0.95rem] font-semibold tracking-[-0.02em] text-text-primary">
                {SITE.name}
              </span>
            </div>
            <p className="mt-4 max-w-xs text-[0.82rem] leading-relaxed text-text-muted">
              The revenue operations engine for growing businesses: one front desk, one ledger, one
              system of record — operated for you.
            </p>
            <button
              onClick={() => openAudit('footer')}
              className="group mt-6 inline-flex items-center gap-1.5 font-mono text-[0.68rem] tracking-[0.08em] text-volt uppercase"
            >
              Start a diagnostic
              <ArrowUpRight className="size-3 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>

          {/* Real <a href> links, not scroll handlers: they work on every
              route, they survive a middle-click, and crawlers can follow them
              into the pages the sitemap advertises. */}
          <nav aria-label="On this page" className="flex flex-col gap-2.5">
            <p className="mono-label mb-1 text-[0.6rem]">On this page</p>
            {NAV_LINKS.map((l) => (
              <a
                key={l.id}
                href={`/#${l.id}`}
                className="w-fit text-left text-[0.82rem] text-text-muted transition-colors hover:text-text-primary"
              >
                {l.label}
              </a>
            ))}
            <a
              href="/#faq"
              className="w-fit text-left text-[0.82rem] text-text-muted transition-colors hover:text-text-primary"
            >
              FAQ
            </a>
          </nav>

          <nav aria-label="Pages" className="flex flex-col gap-2.5">
            <p className="mono-label mb-1 text-[0.6rem]">Pages</p>
            <a
              href="/industries"
              className="w-fit text-[0.82rem] text-text-muted transition-colors hover:text-text-primary"
            >
              Industries
            </a>
            {PAGE_ROUTES.map((slug) => (
              <a
                key={slug}
                href={`/${slug}`}
                className="w-fit text-[0.82rem] capitalize text-text-muted transition-colors hover:text-text-primary"
              >
                {slug === 'faq' ? 'FAQ' : slug}
              </a>
            ))}
          </nav>

          <div className="flex flex-col gap-2.5">
            <p className="mono-label mb-1 text-[0.6rem]">Contact</p>
            <a
              href={`mailto:${SITE.email}`}
              className="w-fit text-[0.82rem] text-text-muted transition-colors hover:text-text-primary"
            >
              {SITE.email}
            </a>
            <a
              href={SITE.phoneHref}
              className="inline-flex w-fit items-center gap-1.5 text-[0.82rem] text-text-muted transition-colors hover:text-text-primary"
            >
              <Phone className="size-3" strokeWidth={1.8} />
              {SITE.phone}
            </a>
            <a
              href={whatsappLink('Hi Kairven — I would like a diagnostic for my business.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-1.5 text-[0.82rem] text-text-muted transition-colors hover:text-text-primary"
            >
              <MessageCircle className="size-3 text-volt/80" strokeWidth={1.8} />
              WhatsApp
            </a>
            <a
              href={SITE.url}
              className="w-fit text-[0.82rem] text-text-muted transition-colors hover:text-text-primary"
              rel="noopener"
            >
              {SITE.url.replace(/^https?:\/\//, '')}
            </a>
            <nav aria-label="Kairven social profiles" className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
              {SOCIAL_PROFILES.map((profile) => (
                <a
                  key={profile.url}
                  href={profile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-fit text-[0.78rem] text-text-muted transition-colors hover:text-text-primary"
                >
                  {profile.name}
                </a>
              ))}
            </nav>
            <address className="mt-2 text-[0.78rem] leading-relaxed text-text-muted/70 not-italic">
              {SITE.locality}, {SITE.region}
              <br />
              India {SITE.postalCode}
            </address>
            <nav aria-label="Legal" className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
              <a
                href="/privacy"
                className="font-mono text-[0.66rem] tracking-[0.06em] text-text-muted/70 uppercase transition-colors hover:text-text-primary"
              >
                Privacy
              </a>
              <a
                href="/terms"
                className="font-mono text-[0.66rem] tracking-[0.06em] text-text-muted/70 uppercase transition-colors hover:text-text-primary"
              >
                Terms
              </a>
              <a
                href={`mailto:${SITE.email}?subject=${encodeURIComponent('Data request')}`}
                className="font-mono text-[0.66rem] tracking-[0.06em] text-text-muted/70 uppercase transition-colors hover:text-text-primary"
              >
                Data request
              </a>
            </nav>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/[0.06] pt-6 md:flex-row md:items-center md:justify-between">
          <p className="font-mono text-[0.65rem] tracking-[0.04em] text-text-muted/60">
            © {year} {SITE.name} · {SITE.founder}
          </p>
          <p className="font-mono text-[0.65rem] tracking-[0.04em] text-text-muted/45">
            Built in {SITE.locality} · Deployed on the edge
          </p>
        </div>
      </div>
    </footer>
  )
}
