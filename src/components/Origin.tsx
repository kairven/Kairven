import {ArrowUpRight, FileCheck2, ShieldCheck} from 'lucide-react'
import {SITE} from '@/data/content'
import {SectionHeading} from './ui/SectionHeading'
import {Reveal} from './ui/Reveal'
import {useSpotlight} from './ui/MagneticButton'
import {useAppStore} from '@/lib/store'
import {cn} from '@/lib/cn'
import {useSectionReveal} from '@/lib/useSectionReveal'

/**
 * Origin — the founder story plus an explicit statement about evidence.
 *
 * There are deliberately no client quotes here. Invented testimonials with named
 * people are misleading advertising under India's Consumer Protection Act, and a
 * "pilot data, shared with permission" caption on fabricated data is worse than
 * having no proof at all. The honest version — "ask, and you get real references
 * with the measurement window attached" — is also the stronger sales position,
 * because it is the one a competitor faking numbers cannot copy.
 *
 * When a client result is approved in writing, add it to RESULT_STORIES in
 * src/data/content.ts; the build refuses to publish a story without a permission
 * flag and a measurement window.
 */

const PROCESS = [
  {
    icon: ShieldCheck,
    title: 'What we actually change',
    body: 'Capture every channel, answer inside a minute, write the booking into your real calendar, then follow up on the same graph. Nothing here is a website redesign — it is the plumbing under one.',
  },
  {
    icon: FileCheck2,
    title: 'What we publish',
    body: 'Client outcomes only with written permission, always with the measurement window attached. Ask for references in the diagnostic and you get the last two deployments, unfiltered.',
  },
]

export function Origin() {
  const revealRef = useSectionReveal()
  const openAudit = useAppStore((s) => s.openAudit)

  return (
    <section ref={revealRef} id="origin" className="relative scroll-mt-20 py-24 md:py-32">
      <div className="shell">
        <div className="grid gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-20">
          <div>
            <SectionHeading
              index="06"
              label="Origin"
              title={
                <>
                  Built because I watched a <span className="text-gold">good business</span> lose to a
                  faster one.
                </>
              }
            />

            <Reveal delay={0.08}>
              <div className="mt-7 space-y-4 text-[0.94rem] leading-relaxed text-text-muted">
                <p>
                  Kairven started with a family clinic in Kanpur. Excellent doctors, fifteen years
                  of goodwill, and a WhatsApp inbox with 400 unread messages. A competitor with
                  half the experience and a working booking flow was quietly taking the evening
                  enquiries — because someone answered in nine seconds.
                </p>
                <p>
                  The fix was never a prettier website. It was infrastructure: capture every
                  channel, qualify in under a second, book against real availability, and remember
                  everyone. That’s what we build.
                </p>
                <p className="text-text-primary/90">
                  We take three new deployments a quarter. Not scarcity theatre — a real limit on
                  how many front desks we can QA properly.
                </p>
              </div>
            </Reveal>

            <Reveal delay={0.14}>
              <div className="mt-8 flex items-center gap-3 border-t border-white/[0.07] pt-6">
                <div className="flex size-9 items-center justify-center rounded-full border border-white/10 bg-carbon font-mono text-[0.7rem] text-gold">
                  MK
                </div>
                <div>
                  <p className="text-[0.85rem] font-medium text-text-primary">{SITE.founder}</p>
                  <p className="font-mono text-[0.66rem] tracking-[0.06em] text-text-muted uppercase">
                    Founder · {SITE.locality}, {SITE.region}
                  </p>
                </div>
              </div>
            </Reveal>
          </div>

          <div className="space-y-4">
            {PROCESS.map((item, i) => (
              <ProcessCard key={item.title} {...item} delay={i * 0.08} featured={i === 0} />
            ))}

            <Reveal delay={0.16}>
              <div className="rounded-[var(--radius-card)] border border-dashed border-white/[0.1] px-5 py-4">
                <p className="font-mono text-[0.68rem] leading-relaxed text-text-muted/75">
                  No invented percentages on this page. If a number isn’t ours to evidence, it isn’t
                  here.
                </p>
                <button
                  onClick={() => openAudit('origin:references')}
                  className="group mt-3 inline-flex items-center gap-1.5 font-mono text-[0.66rem] tracking-[0.08em] text-volt uppercase"
                >
                  Ask for references
                  <ArrowUpRight className="size-3 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  )
}

function ProcessCard({
  icon: Icon,
  title,
  body,
  delay,
  featured,
}: {
  icon: typeof ShieldCheck
  title: string
  body: string
  delay: number
  featured: boolean
}) {
  const ref = useSpotlight<HTMLDivElement>()

  return (
    <Reveal delay={delay}>
      <figure
        ref={ref}
        className={cn(
          'card-hairline card-spotlight relative overflow-hidden p-6 md:p-7',
          featured && 'bg-carbon-raised',
        )}
      >
        <Icon className="size-4 text-volt/70" strokeWidth={2} aria-hidden="true" />
        <h3 className="mt-4 text-[0.95rem] font-medium text-text-primary">{title}</h3>
        <figcaption className="mt-3 text-[0.88rem] leading-relaxed text-text-muted">{body}</figcaption>
      </figure>
    </Reveal>
  )
}
