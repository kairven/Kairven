import {ArrowRight, ArrowUpRight, Calendar, Check, Mail, MapPin, MessageCircle, Phone} from 'lucide-react'
import {CONTACT, SITE, WORK_ITEMS, whatsappLink, type PageRoute} from '@/data/content'
import {PAGE_META} from '@/data/pages'
import {INDUSTRY_LIST} from '@/data/industries'
import {useAppStore} from '@/lib/store'
import {useSectionReveal} from '@/lib/useSectionReveal'
import {Navbar} from './Navbar'
import {Footer} from './Footer'
import {Reveal} from './ui/Reveal'
import {MagneticButton} from './ui/MagneticButton'
import {Architecture} from './Architecture'
import {Comparison} from './Comparison'
import {Pricing} from './Pricing'
import {Origin} from './Origin'
import {Faq} from './Faq'
import {FinalCta} from './FinalCta'

/**
 * Every route the live domain already owns.
 *
 * kairvenhq.com served ten indexed URLs before this build existed. A one-page
 * replacement would have turned /services, /pricing, /audit, /work, /about,
 * /contact and /faq into soft-404s — the SPA fallback answers 200 with the
 * homepage, which is worse than a hard 404 because it is invisible.
 *
 * So the sections that already existed became pages (services = the four-layer
 * stack, pricing = the plans, about = the founder, faq = the objections), and
 * the two that had no equivalent — work and contact — were written here from
 * the facts already published on the domain.
 */

function Header({route}: {route: PageRoute}) {
  const meta = PAGE_META[route]
  return (
    <header className="relative overflow-hidden pt-32 pb-12 md:pt-40 md:pb-16">
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(212,255,0,0.06),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="shell">
        <p className="mono-label">{meta.eyebrow}</p>
        <h1 className="mt-5 max-w-3xl text-[2.1rem] leading-[1.06] font-medium tracking-[-0.035em] text-text-primary md:text-[3rem]">
          {meta.title}
        </h1>
        <p className="mt-5 max-w-2xl text-[1rem] leading-relaxed text-text-muted">{meta.lede}</p>
      </div>
    </header>
  )
}

function WorkGrid() {
  return (
    <section className="pb-24">
      <div className="shell">
        <div className="grid gap-px overflow-hidden rounded-[var(--radius-panel)] border border-white/[0.07] bg-white/[0.06] md:grid-cols-2">
          {WORK_ITEMS.map((item) => (
            <a
              key={item.url}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group bg-[#08080b] p-6 transition-colors hover:bg-[#0b0b0f] md:p-8"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="telemetry-tag">{item.kind === 'client' ? 'Client build' : 'Internal app'}</span>
                <ArrowUpRight className="size-3.5 text-text-muted/50 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-volt" />
              </div>
              <h2 className="mt-4 text-[1.15rem] font-medium tracking-[-0.02em] text-text-primary">
                {item.name}
              </h2>
              <p className="mt-1.5 font-mono text-[0.62rem] break-all text-text-muted/60">
                {item.url.replace(/^https?:\/\//, '')}
              </p>
              <p className="mt-3 text-[0.85rem] leading-relaxed text-text-muted">{item.blurb}</p>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {item.tags.map((tag) => (
                  <li
                    key={tag}
                    className="rounded-full border border-white/[0.08] px-2 py-0.5 font-mono text-[0.55rem] tracking-[0.06em] text-text-muted/70 uppercase"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            </a>
          ))}
        </div>

        <p className="mt-6 max-w-2xl font-mono text-[0.62rem] leading-relaxed tracking-[0.03em] text-text-muted/55">
          Each site hands its enquiries into an automated response path, so the site and the
          follow-up are one system rather than two vendors pointing at each other.
        </p>
      </div>
    </section>
  )
}

function ContactPanel() {
  const openAudit = useAppStore((s) => s.openAudit)

  return (
    <section className="pb-24">
      <div className="shell grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="card-hairline p-7 md:p-9">
          <h2 className="text-[1.3rem] font-medium tracking-[-0.025em] text-text-primary">
            Book the call
          </h2>
          <p className="mt-3 max-w-md text-[0.9rem] leading-relaxed text-text-muted">
            Ten minutes on your site, your search visibility and your response time. You leave with a
            prioritised plan, not a pitch deck.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <a
              href={CONTACT.calendlyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-volt inline-flex items-center justify-center px-5 py-3 text-[0.88rem]"
            >
              <Calendar className="mr-2 size-4" strokeWidth={2} />
              Book on Calendly
            </a>
            <MagneticButton
              className="btn-ghost inline-flex items-center justify-center px-5 py-3 text-[0.88rem] text-text-primary"
              onClick={() => openAudit('page:contact')}
              strength={0.12}
            >
              <Check className="mr-2 size-4 text-volt" strokeWidth={2.4} />
              Or run the diagnostic first
            </MagneticButton>
          </div>

          <div className="hairline-rule my-7" />

          <ul className="space-y-3 text-[0.86rem]">
            <li>
              <a
                href={`mailto:${SITE.email}`}
                className="inline-flex items-center gap-2 text-text-muted transition-colors hover:text-text-primary"
              >
                <Mail className="size-3.5" strokeWidth={1.8} />
                {SITE.email}
              </a>
            </li>
            <li>
              <a
                href={SITE.phoneHref}
                className="inline-flex items-center gap-2 text-text-muted transition-colors hover:text-text-primary"
              >
                <Phone className="size-3.5" strokeWidth={1.8} />
                {SITE.phone}
              </a>
            </li>
            <li>
              <a
                href={whatsappLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-text-muted transition-colors hover:text-text-primary"
              >
                <MessageCircle className="size-3.5 text-volt/80" strokeWidth={1.8} />
                WhatsApp — answered by the front desk
              </a>
            </li>
          </ul>
        </div>

        <div className="glass-panel p-7 md:p-9">
          <h2 className="text-[1.3rem] font-medium tracking-[-0.025em] text-text-primary">Details</h2>
          <dl className="mt-5 space-y-4 text-[0.84rem]">
            <div>
              <dt className="mono-label">Office</dt>
              <dd className="mt-1 flex items-start gap-2 text-text-muted">
                <MapPin className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.8} />
                <span>
                  {SITE.locality}, {SITE.region} {SITE.postalCode}, India
                  <br />
                  Service-area mode — no street address published
                </span>
              </dd>
            </div>
            <div>
              <dt className="mono-label">Registration</dt>
              <dd className="mt-1 font-mono text-[0.78rem] text-text-muted">MSME {CONTACT.udyam}</dd>
            </div>
            <div>
              <dt className="mono-label">Operating since</dt>
              <dd className="mt-1 text-text-muted">{CONTACT.founded}</dd>
            </div>
            <div>
              <dt className="mono-label">Response</dt>
              <dd className="mt-1 text-text-muted">
                Written reply by the next working day. Enquiries sent to the WhatsApp line are
                answered by the front desk itself.
              </dd>
            </div>
          </dl>

          <p className="mt-6 border-t border-white/[0.07] pt-4 font-mono text-[0.6rem] leading-relaxed tracking-[0.03em] text-text-muted/55">
            The WhatsApp link is generated server-side at /api/route-to-whatsapp, so the number can
            be rotated without a redeploy.
          </p>
        </div>
      </div>
    </section>
  )
}

function AuditPanel() {
  const openAudit = useAppStore((s) => s.openAudit)

  return (
    <section className="pb-24">
      <div className="shell">
        <div className="card-hairline p-8 md:p-12">
          <div className="grid gap-8 md:grid-cols-[1.2fr_1fr] md:items-center">
            <div>
              <h2 className="text-[1.6rem] leading-tight font-medium tracking-[-0.03em] text-text-primary">
                Four questions. Twenty seconds. No form first.
              </h2>
              <p className="mt-4 max-w-lg text-[0.92rem] leading-relaxed text-text-muted">
                The score is computed in your browser from your own answers — it is not a scan of
                your website, and we say so on the screen. If the score is worth discussing, the
                three contact fields come after, and the score travels with the message.
              </p>
              <MagneticButton
                className="btn-volt mt-7 px-6 py-3.5 text-[0.9rem]"
                onClick={() => openAudit('page:audit')}
              >
                Start the diagnostic
                <ArrowUpRight className="ml-2 size-4" strokeWidth={2.5} />
              </MagneticButton>
            </div>

            <ul className="space-y-3 border-t border-white/[0.07] pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-8">
              {[
                'An enquiry after hours — answered, or waiting until morning?',
                'A booking written back to the calendar, or typed in by hand?',
                'A follow-up sequence with stop rules, or someone remembering?',
                'A ledger with source attribution, or a spreadsheet?',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-[0.84rem] text-text-muted">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-volt" aria-hidden="true" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

/** What each route renders, in page order. */
/**
 * The link strip that keeps `/industries` more than a footer entry.
 *
 * `/services` is a priority-0.9 URL and its body is three borrowed sections, so
 * it carried no link to the trade pages at all: the only inbound path was the
 * footer, which every page already has. Crawl depth is the difference between a
 * page that gets indexed in a week and one that waits a month.
 *
 * It adds no facts. The trade pages own their own arguments; this says what
 * changes between them and links out.
 */
function TradeLinks() {
  return (
    <section className="pb-24">
      <div className="shell">
        <p className="mono-label">The same engine, three trades</p>
        <p className="mt-4 max-w-2xl text-[0.95rem] leading-relaxed text-text-muted">
          Capture, qualification, booking and follow-up are wired once and deployed per trade. What
          changes is what counts as urgent, who may answer, and where the system has to stop and hand
          over — and each trade page states that boundary in its own words.
        </p>
        <nav className="mt-6 grid gap-2" aria-label="Industry pages">
          {INDUSTRY_LIST.map((industry) => (
            <a
              key={industry.slug}
              href={industry.path}
              className="group flex flex-wrap items-baseline justify-between gap-2 border-t border-white/[0.06] py-3 text-text-muted transition-colors hover:text-text-primary"
            >
              <span className="mono-label text-[0.6rem]">{industry.eyebrow}</span>
              <span className="text-[0.9rem]">{industry.title}</span>
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </a>
          ))}
        </nav>
      </div>
    </section>
  )
}

function Content({route}: {route: PageRoute}) {
  switch (route) {
    case 'services':
      return (
        <>
          <Architecture />
          <TradeLinks />
          <Comparison />
          <FinalCta />
        </>
      )
    case 'pricing':
      return (
        <>
          <Pricing />
          <Faq />
        </>
      )
    case 'faq':
      return <Faq />
    case 'about':
      return (
        <>
          <Origin />
          <FinalCta />
        </>
      )
    case 'work':
      return <WorkGrid />
    case 'contact':
      return <ContactPanel />
    case 'audit':
      return <AuditPanel />
  }
}

export function Page({route}: {route: PageRoute}) {
  const revealRef = useSectionReveal()

  return (
    <>
      <div className="noise-overlay" aria-hidden="true" />
      <Navbar />
      <main id="main" ref={revealRef} tabIndex={-1}>
        <Reveal>
          <Header route={route} />
        </Reveal>
        <Content route={route} />
      </main>
      <Footer />
    </>
  )
}
