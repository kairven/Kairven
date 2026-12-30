/**
 * `/industries` and `/industries/<slug>`.
 *
 * One component file for both because they share the same furniture — header,
 * section rhythm, dual CTA, footer — and differ only in what they are handed.
 * The copy comes from `src/data/industries.ts`; nothing here invents a fact.
 *
 * The two CTAs are the only commercial links on these pages, and they go to
 * places that already exist: the Calendly URL from `CONTACT` and the diagnostic
 * modal that the rest of the site opens. No form of its own, no new endpoint —
 * a second intake path is a second place enquiries can be lost.
 */

import {ArrowRight, ArrowUpRight, Calendar, Check, Mail, MapPin, MessageCircle, Phone} from 'lucide-react'
import {CONTACT, SITE, whatsappLink} from '@/data/content'
import {INDUSTRY_LIST, type Industry} from '@/data/industries'
import {useAppStore} from '@/lib/store'
import {useSectionReveal} from '@/lib/useSectionReveal'
import {Navbar} from './Navbar'
import {Footer} from './Footer'
import {Reveal} from './ui/Reveal'
import {MagneticButton} from './ui/MagneticButton'

function PageHeader({eyebrow, title, lede}: {eyebrow: string; title: string; lede: string}) {
  return (
    <header className="relative overflow-hidden pt-32 pb-12 md:pt-40 md:pb-16">
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(212,255,0,0.06),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="shell">
        <p className="mono-label">{eyebrow}</p>
        <h1 className="mt-5 max-w-3xl text-[2.1rem] leading-[1.06] font-medium tracking-[-0.035em] text-text-primary md:text-[3rem]">
          {title}
        </h1>
        <p className="mt-5 max-w-2xl text-[1rem] leading-relaxed text-text-muted">{lede}</p>
      </div>
    </header>
  )
}

/**
 * The dual CTA. Calendly for the person who wants a call now; the diagnostic for
 * the person who wants a number before a conversation. Both open in place, so no
 * visitor is asked to choose a channel before they have been given anything.
 */
function CtaBand({intent}: {intent: string}) {
  const openAudit = useAppStore((s) => s.openAudit)

  return (
    <section className="pb-24">
      <div className="shell grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="card-hairline p-7 md:p-9">
          <h2 className="text-[1.3rem] font-medium tracking-[-0.025em] text-text-primary">
            Two ways in, same conversation
          </h2>
          <p className="mt-3 max-w-md text-[0.9rem] leading-relaxed text-text-muted">
            A ten-minute call with the time zone handled, or the four-question diagnostic if you would
            rather see the number first. Both end with the same plan, not a pitch deck.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <a
              href={CONTACT.calendlyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-volt inline-flex items-center justify-center px-5 py-3 text-[0.88rem]"
            >
              <Calendar className="mr-2 size-4" strokeWidth={2} />
              Book a discovery call
            </a>
            <a
              href={whatsappLink('Hi Kairven — I run a business in this trade and want to know where my enquiry flow leaks.')}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost inline-flex items-center justify-center px-5 py-3 text-[0.88rem] text-text-primary"
            >
              <MessageCircle className="mr-2 size-4 text-volt" strokeWidth={2} />
              WhatsApp the front desk
            </a>
            <MagneticButton
              className="btn-ghost inline-flex items-center justify-center px-5 py-3 text-[0.88rem] text-text-primary"
              onClick={() => openAudit(intent)}
              strength={0.12}
            >
              <Check className="mr-2 size-4 text-volt" strokeWidth={2.4} />
              Or score your leak in 20 seconds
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
            <li className="inline-flex items-center gap-2 text-text-muted">
              <MapPin className="size-3.5" strokeWidth={1.8} />
              {SITE.locality}, {SITE.region} {SITE.postalCode} — delivered remotely
            </li>
          </ul>
        </div>

        <div className="card-hairline flex flex-col justify-between p-7 md:p-9">
          <div>
            <p className="mono-label">Where this sits</p>
            <p className="mt-4 text-[0.95rem] leading-relaxed text-text-primary">
              This is one deployment of the same engine, not an industry-specific product. Capture,
              qualification, booking and follow-up are wired the same way; what changes is the rules,
              the escalation path and the words.
            </p>
            <p className="mt-3 text-[0.9rem] leading-relaxed text-text-muted">
              Scope and price are confirmed on the call and then invoiced manually — there is no
              checkout on this site, because a scope that has not been read is not a scope.
            </p>
          </div>

          <nav className="mt-7 grid gap-2 text-[0.88rem]" aria-label="Related pages">
            {[
              {href: '/services', label: 'How the four layers fit together'},
              {href: '/pricing', label: 'What the three engagements include'},
              {href: '/audit', label: 'The four-question diagnostic'},
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="group inline-flex items-center justify-between gap-3 border-t border-white/[0.06] py-2.5 text-text-muted transition-colors hover:text-text-primary"
              >
                {link.label}
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
              </a>
            ))}
          </nav>
        </div>
      </div>
    </section>
  )
}

function Faqs({items}: {items: {q: string; a: string}[]}) {
  return (
    <section className="pb-24">
      <div className="shell">
        <p className="mono-label">Questions this trade asks</p>
        <div className="mt-6 divide-y divide-white/[0.06] border-y border-white/[0.06]">
          {items.map((item) => (
            <div key={item.q} className="py-6">
              <h2 className="text-[1.02rem] font-medium tracking-[-0.02em] text-text-primary">{item.q}</h2>
              <p className="mt-2 max-w-2xl text-[0.9rem] leading-relaxed text-text-muted">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** `/industries/<slug>` — one trade, its own argument. */
export function IndustryPage({industry}: {industry: Industry}) {
  const revealRef = useSectionReveal()

  return (
    <>
      <div className="noise-overlay" aria-hidden="true" />
      <Navbar />
      <main id="main" ref={revealRef} tabIndex={-1}>
        <Reveal>
          <PageHeader eyebrow={industry.eyebrow} title={industry.title} lede={industry.lede} />
        </Reveal>

        <section className="pb-24">
          <div className="shell grid gap-10 lg:grid-cols-[1fr_1.15fr]">
            <div>
              <p className="mono-label">The leak</p>
              <h2 className="mt-4 text-[1.5rem] leading-tight font-medium tracking-[-0.03em] text-text-primary">
                {industry.leak.heading}
              </h2>
            </div>
            <div className="space-y-4">
              {industry.leak.body.map((paragraph) => (
                <p key={paragraph} className="text-[0.95rem] leading-relaxed text-text-muted">
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-24">
          <div className="shell">
            <p className="mono-label">What runs, in order</p>
            <ol className="mt-6 grid gap-px overflow-hidden rounded-[var(--radius-panel)] border border-white/[0.07] bg-white/[0.06] md:grid-cols-2">
              {industry.workflow.map((step) => (
                <li key={step.step} className="bg-[#08080a] p-6 md:p-7">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-[0.7rem] tracking-[0.16em] text-volt">{step.step}</span>
                    <h2 className="text-[1rem] font-medium tracking-[-0.02em] text-text-primary">
                      {step.title}
                    </h2>
                  </div>
                  <p className="mt-2.5 text-[0.88rem] leading-relaxed text-text-muted">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="pb-24">
          <div className="shell grid gap-6 lg:grid-cols-2">
            <div className="card-hairline p-7 md:p-8">
              <h2 className="text-[1.15rem] font-medium tracking-[-0.02em] text-text-primary">
                {industry.escalation.heading}
              </h2>
              <ul className="mt-4 space-y-3">
                {industry.escalation.rules.map((rule) => (
                  <li key={rule} className="flex gap-3 text-[0.88rem] leading-relaxed text-text-muted">
                    <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={2} />
                    {rule}
                  </li>
                ))}
              </ul>
            </div>

            <div className="card-hairline p-7 md:p-8">
              <h2 className="text-[1.15rem] font-medium tracking-[-0.02em] text-text-primary">
                {industry.scope.heading}
              </h2>
              <p className="mt-4 text-[0.92rem] leading-relaxed text-text-primary">{industry.scope.boundary}</p>
              <ul className="mt-4 space-y-2.5">
                {industry.scope.bullets.map((bullet) => (
                  <li key={bullet} className="flex gap-3 text-[0.88rem] leading-relaxed text-text-muted">
                    <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-volt/70" />
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <Faqs items={industry.faqs} />
        <CtaBand intent={`industry:${industry.slug}`} />
      </main>
      <Footer />
    </>
  )
}

/** `/industries` — three trades, one engine, and why the pages differ. */
export function IndustriesIndex() {
  const revealRef = useSectionReveal()

  return (
    <>
      <div className="noise-overlay" aria-hidden="true" />
      <Navbar />
      <main id="main" ref={revealRef} tabIndex={-1}>
        <Reveal>
          <PageHeader
            eyebrow="Industries"
            title="Same engine, three very different leaks."
            lede="Capture, qualification, booking and follow-up are wired the same way in every deployment. What changes is what counts as urgent, who may answer, and where the system has to stop and hand over."
          />
        </Reveal>

        <section className="pb-24">
          <div className="shell grid gap-px overflow-hidden rounded-[var(--radius-panel)] border border-white/[0.07] bg-white/[0.06]">
            {INDUSTRY_LIST.map((industry) => (
              <a
                key={industry.slug}
                href={industry.path}
                className="group bg-[#08080a] p-7 transition-colors hover:bg-[#0c0c0f] md:p-9"
              >
                <div className="flex items-start justify-between gap-6">
                  <div>
                    <p className="mono-label">{industry.eyebrow}</p>
                    <h2 className="mt-3 max-w-xl text-[1.25rem] leading-snug font-medium tracking-[-0.025em] text-text-primary">
                      {industry.title}
                    </h2>
                    <p className="mt-3 max-w-2xl text-[0.9rem] leading-relaxed text-text-muted">
                      {industry.leak.body[0]}
                    </p>
                  </div>
                  <ArrowUpRight
                    className="mt-1 size-5 shrink-0 text-text-muted transition-colors group-hover:text-volt"
                    strokeWidth={2}
                  />
                </div>
              </a>
            ))}
          </div>
        </section>

        <section className="pb-24">
          <div className="shell max-w-3xl">
            <p className="mono-label">Why these three and not ten</p>
            <p className="mt-4 text-[0.95rem] leading-relaxed text-text-muted">
              A page that swaps the noun and keeps the copy is thin content with a URL, and search
              engines treat a set of them as one. Each page here carries a leak that only happens in
              that trade, the escalation rules that trade needs, and the line the system must not
              cross. If a trade is not listed, it is because that page has not been written yet — not
              because the engine cannot run it.
            </p>
            <p className="mt-3 text-[0.95rem] leading-relaxed text-text-muted">
              The engine itself is described once, on{' '}
              <a className="text-text-primary underline decoration-white/20 underline-offset-4 hover:decoration-volt" href="/services">
                /services
              </a>
              , and priced once, on{' '}
              <a className="text-text-primary underline decoration-white/20 underline-offset-4 hover:decoration-volt" href="/pricing">
                /pricing
              </a>
              .
            </p>
          </div>
        </section>

        <CtaBand intent="industries" />
      </main>
      <Footer />
    </>
  )
}

/** Route helper: the industry for a pathname, or undefined. */
export function industryFromPath(pathname: string): Industry | undefined {
  const normalised = pathname.replace(/\/+$/, '').toLowerCase()
  return INDUSTRY_LIST.find((industry) => industry.path === normalised)
}

/**
 * `/industries/<something>` that is not one of the three.
 *
 * Deliberately not a second copy of the index: an arbitrary slug should not be
 * able to mint a duplicate of `/industries`. This renders one honest sentence
 * and three exits. The server still answers 200 for it — that is the Pages
 * `not_found_handling` problem, not something a component can fix — but nothing
 * here pretends the URL is real.
 */
export function IndustryMissing() {
  return (
    <>
      <div className="noise-overlay" aria-hidden="true" />
      <Navbar />
      <main id="main" tabIndex={-1}>
        <PageHeader
          eyebrow="Not found"
          title="That industry page has not been written yet."
          lede="Three trades are documented so far. If yours is not among them, the engine still applies — it just has not earned a page, and a page that swaps the noun is not worth the URL."
        />
        <section className="pb-24">
          <div className="shell">
            <nav className="grid gap-2 text-[0.92rem]" aria-label="Where to go instead">
              {[
                {href: '/industries', label: 'All three industries'},
                {href: '/services', label: 'How the four layers fit together'},
                {href: '/pricing', label: 'What the three engagements include'},
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="group inline-flex items-center justify-between gap-3 border-t border-white/[0.06] py-3 text-text-muted transition-colors hover:text-text-primary"
                >
                  {link.label}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
                </a>
              ))}
            </nav>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
