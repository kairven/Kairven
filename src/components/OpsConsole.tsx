import {ArrowRight, Radio} from 'lucide-react'
import {CONSOLE_COLUMNS, CONSOLE_FEED, CONSOLE_LABEL, PIPELINE, SIGNAL_STAGES, stageOf} from '@/data/content'
import {cn} from '@/lib/cn'
import {SectionHeading} from './ui/SectionHeading'
import {Reveal} from './ui/Reveal'
import {useSectionReveal} from '@/lib/useSectionReveal'

const KIND_STYLE = {
  in: 'text-volt',
  ai: 'text-gold',
  out: 'text-text-primary',
  log: 'text-text-muted',
} as const

const KIND_LABEL = {
  in: 'IN',
  ai: 'AI',
  out: 'OUT',
  log: 'LOG',
} as const

/**
 * The operating picture.
 *
 * The reference site's strongest section was its dashboard — and its most
 * dishonest one: invented businesses and rupee values presented as "a real-time
 * view of a system running for a local service business". The honesty fix is not
 * to remove the section, it is to label it: anonymous cards, value-free metadata,
 * and a line that says plainly what it is.
 *
 * Pairing this with the scripted WhatsApp thread elsewhere on the page gives the
 * two halves of the same story — what the customer experiences, and what the
 * owner sees.
 */
export function OpsConsole() {
  const revealRef = useSectionReveal()

  // Which states belong to which of the four stages above. Derived, never
  // hand-written: the two diagrams cannot drift apart.
  const stageRuns = SIGNAL_STAGES.map((stage) => {
    const steps = PIPELINE.filter((step) => step.stage === stage.id)
    const first = steps[0]?.index
    const last = steps[steps.length - 1]?.index
    return {stage, range: !first ? '' : first === last ? first : `${first}–${last}`}
  }).filter((run) => run.range)

  return (
    <section
      ref={revealRef}
      id="console"
      className="relative scroll-mt-20 overflow-hidden border-y border-white/[0.06] bg-[#07070a] py-24 md:py-32"
    >
      <div className="shell">
        <SectionHeading
          index="03"
          label="The console"
          title={
            <>
              One enquiry.
              <br />
              <span className="text-text-muted">Zero manual steps.</span>
            </>
          }
          lede="Every hop from first message to follow-up is a state change in one ledger — not a screenshot pasted into a group chat."
        />

        <Reveal delay={0.03}>
          <p className="mt-6 max-w-2xl font-mono text-[0.66rem] leading-relaxed tracking-[0.04em] text-text-muted/70">
            The same four stages as the system above, at proof altitude:{' '}
            {stageRuns.map((run, i) => (
              <span key={run.stage.id}>
                {i > 0 && <span className="text-text-muted/30"> · </span>}
                <span className="text-text-primary/80">{run.stage.title}</span>{' '}
                <span className="tabular-nums">{run.range}</span>
              </span>
            ))}
          </p>
        </Reveal>

        {/* The path */}
        <Reveal delay={0.05}>
          <ol className="mt-12 grid gap-px overflow-hidden rounded-[var(--radius-panel)] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE.map((step) => (
              <li key={step.index} className="bg-[#0a0a0d] p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="telemetry-tag tabular-nums">{step.index}</span>
                  <span className="flex items-center gap-1.5 font-mono text-[0.55rem] tracking-[0.1em] text-text-muted/50 uppercase">
                    <ArrowRight className="size-2.5" aria-hidden="true" />
                    {stageOf(step).title}
                  </span>
                </div>
                <p className="mt-3 text-[0.88rem] font-medium text-text-primary">{step.title}</p>
                <p className="mt-1.5 text-[0.78rem] leading-relaxed text-text-muted">{step.detail}</p>
              </li>
            ))}
          </ol>
        </Reveal>

        {/* The board */}
        <Reveal delay={0.1}>
          <div className="glass-panel mt-6 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Radio className="size-3.5 text-volt" aria-hidden="true" />
                <span className="font-mono text-[0.66rem] tracking-[0.1em] text-text-primary uppercase">
                  Lead ledger
                </span>
              </div>
              <span className="telemetry-tag">Sample workspace</span>
            </div>

            <div className="grid gap-px bg-white/[0.06] md:grid-cols-[1fr_300px]">
              {/* Pipeline columns */}
              <div className="bg-[#08080b] p-5">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {CONSOLE_COLUMNS.map((column) => (
                    <div key={column.id}>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[0.62rem] tracking-[0.1em] text-text-muted uppercase">
                          {column.label}
                        </span>
                        <span className="font-mono text-[0.6rem] text-text-muted/40 tabular-nums">
                          {column.cards.length}
                        </span>
                      </div>
                      <div className="mt-3 space-y-2">
                        {column.cards.map((card) => (
                          <div
                            key={card.title}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3 transition-colors hover:border-volt/25"
                          >
                            <p className="text-[0.78rem] leading-snug font-medium text-text-primary">
                              {card.title}
                            </p>
                            <p className="mt-1 font-mono text-[0.6rem] tracking-[0.02em] text-text-muted/70">
                              {card.meta}
                            </p>
                            <span className="mt-2 inline-block rounded-full border border-white/[0.08] px-1.5 py-0.5 font-mono text-[0.52rem] tracking-[0.08em] text-text-muted/70 uppercase">
                              {card.tag}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Automation feed */}
              <div className="bg-[#050507] p-5">
                <p className="font-mono text-[0.62rem] tracking-[0.1em] text-text-muted uppercase">
                  Automation feed
                </p>
                <ul className="mt-3 space-y-3">
                  {CONSOLE_FEED.map((entry) => (
                    <li key={`${entry.time}-${entry.text}`} className="flex gap-2.5">
                      <span className="mt-px font-mono text-[0.6rem] text-text-muted/50 tabular-nums">
                        {entry.time}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={cn(
                            'mr-1.5 font-mono text-[0.52rem] tracking-[0.08em]',
                            KIND_STYLE[entry.kind],
                          )}
                        >
                          {KIND_LABEL[entry.kind]}
                        </span>
                        <span className="text-[0.72rem] leading-relaxed text-text-muted">
                          {entry.text}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.14}>
          <p className="mt-4 max-w-2xl font-mono text-[0.6rem] leading-relaxed tracking-[0.03em] text-text-muted/55">
            {CONSOLE_LABEL}
          </p>
        </Reveal>
      </div>
    </section>
  )
}
