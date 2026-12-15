import {ArrowUpRight, Mail, MessageCircle, Phone} from 'lucide-react'
import {SITE, whatsappLink} from '@/data/content'
import {useAppStore} from '@/lib/store'
import {Reveal} from './ui/Reveal'
import {MagneticButton} from './ui/MagneticButton'
import {useSectionReveal} from '@/lib/useSectionReveal'

export function FinalCta() {
  const openAudit = useAppStore((s) => s.openAudit)
  const revealRef = useSectionReveal()

  return (
    <section ref={revealRef} className="relative overflow-hidden py-24 md:py-36">
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_50%_at_50%_100%,rgba(212,255,0,0.07),transparent_70%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-px bg-gradient-to-r from-transparent via-white/12 to-transparent"
        aria-hidden="true"
      />

      <div className="shell text-center">
        <Reveal>
          <span className="telemetry-tag">Next step</span>
        </Reveal>

        <Reveal delay={0.06}>
          <h2 className="mx-auto mt-6 max-w-3xl text-display leading-[1.02] font-medium tracking-[-0.035em] text-text-primary">
            Find out what your enquiry flow
            <span className="block text-dim-gradient">is losing this month.</span>
          </h2>
        </Reveal>

        <Reveal delay={0.12}>
          <p className="mx-auto mt-6 max-w-xl text-[1rem] leading-relaxed text-text-muted">
            Four questions score your capture, response and follow-up path in about twenty seconds.
            We reply with the two changes that would recover the most bookings.
          </p>
        </Reveal>

        <Reveal delay={0.18}>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <MagneticButton
              className="btn-volt px-7 py-4 text-[0.92rem]"
              onClick={() => openAudit('final-cta')}
            >
              Get the free diagnostic
              <ArrowUpRight className="ml-2 size-4" strokeWidth={2.5} />
            </MagneticButton>

            <a
              href={whatsappLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost inline-flex items-center px-7 py-4 text-[0.92rem] text-text-primary"
            >
              <MessageCircle className="mr-2 size-4 text-volt" strokeWidth={1.8} />
              Message the front desk
            </a>
          </div>
        </Reveal>

        {/* Direct lines, published on purpose: the AI front desk answering that
            WhatsApp number is the demonstration, not a claim about one. */}
        <Reveal delay={0.21}>
          <div className="mt-6 flex flex-col items-center justify-center gap-x-5 gap-y-2 sm:flex-row">
            <a
              href={SITE.phoneHref}
              className="inline-flex items-center gap-1.5 font-mono text-[0.7rem] tracking-[0.04em] text-text-muted transition-colors hover:text-text-primary"
            >
              <Phone className="size-3" strokeWidth={1.8} />
              {SITE.phone}
            </a>
            <span className="hidden h-3 w-px bg-white/10 sm:block" aria-hidden="true" />
            <a
              href={`mailto:${SITE.email}`}
              className="inline-flex items-center gap-1.5 font-mono text-[0.7rem] tracking-[0.04em] text-text-muted transition-colors hover:text-text-primary"
            >
              <Mail className="size-3" strokeWidth={1.8} />
              {SITE.email}
            </a>
          </div>
        </Reveal>

        <Reveal delay={0.24}>
          <p className="mt-7 font-mono text-[0.66rem] tracking-[0.08em] text-text-muted/60 uppercase">
            No sales call required · Replies from {SITE.locality}, usually same day
          </p>
        </Reveal>
      </div>
    </section>
  )
}
