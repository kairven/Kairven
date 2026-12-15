import {useState} from 'react'
import {
  BellRing,
  Brain,
  CalendarCheck,
  Check,
  FileText,
  MessageSquare,
  Rocket,
  Star,
  Truck,
  Video,
  ArrowUpRight,
} from 'lucide-react'
import {VERTICALS, type VerticalFlowStep} from '@/data/content'
import {useAppStore} from '@/lib/store'
import {cn} from '@/lib/cn'
import {SectionHeading} from './ui/SectionHeading'
import {Reveal} from './ui/Reveal'
import {MagneticButton} from './ui/MagneticButton'
import {useSectionReveal} from '@/lib/useSectionReveal'

const ICONS: Record<VerticalFlowStep['icon'], typeof MessageSquare> = {
  inbound: MessageSquare,
  qualify: Brain,
  book: CalendarCheck,
  remind: BellRing,
  review: Star,
  quote: FileText,
  dispatch: Truck,
  discovery: Video,
  onboard: Rocket,
}

/**
 * "For your business" — vertical self-selection.
 *
 * The single highest-converting idea in the reference design: instead of one
 * generic promise, show three ways the same system meets three different weeks,
 * and let the visitor find themselves in the first line they read.
 *
 * What was not carried over is the invented arithmetic ("34% more bookings",
 * "₹15K a month lost"). Those numbers cannot be defended, so each vertical says
 * what changes about the flow and lets the reader price it in their own head.
 */
export function Verticals() {
  const revealRef = useSectionReveal()
  const openAudit = useAppStore((s) => s.openAudit)
  const [active, setActive] = useState(VERTICALS[0]!.id)

  const vertical = VERTICALS.find((v) => v.id === active) ?? VERTICALS[0]!

  return (
    <section ref={revealRef} id="verticals" className="relative scroll-mt-20 py-24 md:py-32">
      <div className="shell">
        <SectionHeading
          index="01"
          label="For your business"
          title={
            <>
              Same engine.
              <br />
              <span className="text-text-muted">Your week, not a template.</span>
            </>
          }
          lede="Three businesses, three different leaks. Pick the one that sounds like your inbox — the diagnostic starts from there."
        />

        <Reveal delay={0.06}>
          <div
            role="tablist"
            aria-label="Choose your business type"
            className="mt-10 flex flex-wrap gap-2"
          >
            {VERTICALS.map((item) => {
              const selected = item.id === active
              return (
                <button
                  key={item.id}
                  role="tab"
                  id={`vertical-tab-${item.id}`}
                  aria-selected={selected}
                  aria-controls={`vertical-panel-${item.id}`}
                  onClick={() => setActive(item.id)}
                  className={cn(
                    'rounded-full border px-4 py-2 text-[0.82rem] transition-colors duration-300',
                    selected
                      ? 'border-volt/45 bg-volt/10 text-volt'
                      : 'border-white/[0.09] text-text-muted hover:border-white/20 hover:text-text-primary',
                  )}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </Reveal>

        <div
          role="tabpanel"
          id={`vertical-panel-${vertical.id}`}
          aria-labelledby={`vertical-tab-${vertical.id}`}
          tabIndex={0}
          className="mt-8 grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:gap-8"
        >
          <Reveal key={`${vertical.id}-copy`}>
            <div className="card-hairline h-full p-7 md:p-9">
              <p className="font-mono text-[0.62rem] tracking-[0.12em] text-gold/85 uppercase">
                {vertical.role}
              </p>
              <h3 className="mt-4 max-w-md text-[1.35rem] leading-tight font-medium tracking-[-0.025em] text-text-primary md:text-[1.5rem]">
                {vertical.painHeadline}
              </h3>
              <p className="mt-4 max-w-lg text-[0.9rem] leading-relaxed text-text-muted">
                {vertical.painBody}
              </p>

              <div className="hairline-rule my-7" />

              <ul className="space-y-3">
                {vertical.changes.map((change) => (
                  <li key={change} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-volt" strokeWidth={2.6} />
                    <span className="text-[0.85rem] leading-snug text-text-primary/85">{change}</span>
                  </li>
                ))}
              </ul>

              <MagneticButton
                className="btn-volt mt-8 w-full px-5 py-3 text-[0.85rem] sm:w-auto"
                onClick={() => openAudit(`vertical:${vertical.id}`)}
                strength={0.14}
              >
                Diagnose my {vertical.label.toLowerCase()} flow
                <ArrowUpRight className="ml-1.5 size-3.5" strokeWidth={2.4} />
              </MagneticButton>
            </div>
          </Reveal>

          <Reveal key={`${vertical.id}-flow`} delay={0.08}>
            <div className="glass-panel h-full p-7 md:p-8">
              <p className="mono-label">What runs, in order</p>

              <ol className="mt-6 space-y-0">
                {vertical.flow.map((step, i) => {
                  const Icon = ICONS[step.icon]
                  const last = i === vertical.flow.length - 1
                  return (
                    <li key={step.title} className="relative flex gap-4 pb-6 last:pb-0">
                      {!last && (
                        <span
                          aria-hidden="true"
                          className="absolute top-9 left-[15px] h-[calc(100%-1.5rem)] w-px bg-gradient-to-b from-volt/35 to-white/[0.06]"
                        />
                      )}
                      <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-carbon">
                        <Icon className="size-3.5 text-volt" strokeWidth={2} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[0.88rem] font-medium text-text-primary">{step.title}</p>
                        <p className="mt-1 text-[0.8rem] leading-relaxed text-text-muted">
                          {step.detail}
                        </p>
                      </div>
                      <span className="ml-auto shrink-0 font-mono text-[0.6rem] tracking-[0.1em] text-text-muted/40 tabular-nums">
                        0{i + 1}
                      </span>
                    </li>
                  )
                })}
              </ol>

              <p className="mt-6 border-t border-white/[0.06] pt-4 font-mono text-[0.6rem] leading-relaxed tracking-[0.03em] text-text-muted/55">
                Steps run on your channels and your calendar. Nothing above needs a new app for your
                customer to install.
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
