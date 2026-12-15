import {ArrowLeft} from 'lucide-react'
import {SITE} from '@/data/content'

/**
 * Privacy notice and terms.
 *
 * These are real pages, not a modal: a notice has to be linkable, citable and
 * readable before someone submits a form. The content describes what this
 * codebase actually does — three form fields, a source tag, a rate-limit bucket
 * keyed by IP, no cookies, no analytics, no pixels, delivery via WhatsApp.
 *
 * If the implementation changes (analytics, CRM sync, email marketing), this
 * file has to change with it; the privacy notice is a description of the system,
 * not marketing copy.
 *
 * Have counsel review before launch — especially the retention period and the
 * grievance-officer wording under India's DPDP Act 2023.
 */

export type LegalKind = 'privacy' | 'terms'

export function Legal({kind}: {kind: LegalKind}) {
  return (
    <main id="main" className="relative pt-28 pb-24" tabIndex={-1}>
      <div className="shell max-w-3xl">
        <a
          href="/"
          className="inline-flex items-center gap-2 font-mono text-[0.68rem] tracking-[0.08em] text-text-muted uppercase transition-colors hover:text-text-primary"
        >
          <ArrowLeft className="size-3" />
          Back to {SITE.name}
        </a>

        <h1 className="mt-8 text-headline text-text-primary">
          {kind === 'privacy' ? 'Privacy notice' : 'Terms of service'}
        </h1>
        <p className="mt-3 font-mono text-[0.66rem] tracking-[0.06em] text-text-muted uppercase">
          Last updated {SITE.legalUpdated}
        </p>

        <div className="legal-prose mt-10 space-y-8">
          {kind === 'privacy' ? <Privacy /> : <Terms />}
        </div>
      </div>
    </main>
  )
}

function Section({title, children}: {title: string; children: React.ReactNode}) {
  return (
    <section>
      <h2 className="text-[1.05rem] font-medium tracking-[-0.01em] text-text-primary">{title}</h2>
      <div className="mt-3 space-y-3 text-[0.9rem] leading-relaxed text-text-muted">{children}</div>
    </section>
  )
}

function Privacy() {
  return (
    <>
      <Section title="Who is responsible">
        <p>
          {SITE.name} is a sole proprietorship operated by {SITE.founder}, {SITE.locality},{' '}
          {SITE.region} {SITE.postalCode}, India. For anything in this notice — including data
          requests and complaints — write to{' '}
          <a className="text-volt underline underline-offset-2" href={`mailto:${SITE.email}`}>
            {SITE.email}
          </a>
          . That address reaches the founder directly and is the grievance channel for the purposes
          of India’s Digital Personal Data Protection Act, 2023.
        </p>
      </Section>

      <Section title="What the diagnostic form collects">
        <p>
          When you submit the free diagnostic form we receive: your name, your business name, the
          description of your biggest lead-flow problem, and a short tag identifying which button on
          the site you used (for example <code>hero</code> or <code>pricing</code>). We also record
          the IP address of the request for a few minutes, solely to rate-limit abuse of the
          endpoint.
        </p>
        <p>
          We do not set cookies, we do not load analytics, advertising pixels, session recorders or
          third-party fonts, and we do not build a profile of your visit. Nothing on this site tracks
          you across other websites.
        </p>
      </Section>

      <Section title="Where it goes">
        <p>
          The form is sent to our own server, which returns a WhatsApp link your browser opens. The
          message you send lands in our WhatsApp Business inbox, operated by Meta Platforms. That
          means the content of your message is processed by WhatsApp under its own terms in addition
          to this notice. Our site and the endpoint are hosted by Cloudflare.
        </p>
        <p>
          We do not sell your details, we do not rent lists, and we do not add you to a newsletter.
        </p>
      </Section>

      <Section title="Why we hold it, and for how long">
        <p>
          We use the details only to reply to your request and to follow up on that conversation. If
          we do not go on to work together, the request is deleted within 24 months. If we do work
          together, the engagement agreement sets the retention period for project records.
        </p>
        <p>
          If you are in the EU or UK, our lawful basis is your consent (given by submitting the form)
          and our legitimate interest in answering a business enquiry. You can withdraw consent at
          any time by emailing us, and we will delete the request.
        </p>
      </Section>

      <Section title="Your rights">
        <p>
          You can ask for a copy of what we hold about you, ask us to correct it, ask us to delete
          it, or withdraw your consent to us processing it. Email{' '}
          <a className="text-volt underline underline-offset-2" href={`mailto:${SITE.email}`}>
            {SITE.email}
          </a>{' '}
          with “Data request” in the subject line. We respond within 30 days. If you are not happy
          with the response you can escalate to the Data Protection Board of India, or in the EU/UK
          to your local supervisory authority.
        </p>
      </Section>

      <Section title="Security">
        <p>
          The form posts to a server-side endpoint over HTTPS; the destination number is held as a
          server secret and is never included in the site’s JavaScript bundle. Access to request
          data is limited to the people who answer enquiries.
        </p>
      </Section>

      <Section title="Children">
        <p>
          The service is for businesses. It is not directed at anyone under 18, and we do not
          knowingly collect their data.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          If this notice changes materially we update the date at the top. Continued use of the
          diagnostic form after a change means you accept the updated notice.
        </p>
      </Section>
    </>
  )
}

function Terms() {
  return (
    <>
      <Section title="What this site is">
        <p>
          {SITE.url} describes a managed service: AI front-desk automation, a lead ledger with CRM
          sync, and search visibility work for appointment-driven local businesses. Nothing on this
          page is an offer capable of acceptance — an engagement starts only when both sides sign a
          written scope.
        </p>
      </Section>

      <Section title="The free diagnostic">
        <p>
          The diagnostic is free and creates no obligation on either side. It is a written
          assessment based on the information you provide; it is not a guarantee of any particular
          outcome, revenue, ranking or number of bookings.
        </p>
      </Section>

      <Section title="Pricing">
        <p>
          Monthly prices are shown in INR and are exclusive of 18% GST. USD figures are indicative
          conversions for reference and are billed at the prevailing rate plus applicable taxes.
          Setup fees are one-time unless the scope says otherwise. Plans run monthly after an
          initial 90-day period and can be cancelled with 30 days’ written notice.
        </p>
      </Section>

      <Section title="Results and references">
        <p>
          Where we publish a client outcome it is with that client’s written permission and with the
          measurement window stated. We do not publish invented figures, and we do not present
          modelled or projected numbers as achieved results.
        </p>
      </Section>

      <Section title="Your responsibilities">
        <p>
          You are responsible for the accuracy of information you submit, for having the right to
          share any customer data you ask us to process, and for complying with the messaging
          platform policies that apply to your own business accounts.
        </p>
      </Section>

      <Section title="Liability">
        <p>
          To the extent permitted by law, our aggregate liability arising out of or in connection
          with the site or an engagement is limited to the fees paid in the three months preceding
          the claim. We are not liable for indirect or consequential loss, including lost profit or
          lost bookings.
        </p>
      </Section>

      <Section title="Governing law">
        <p>
          These terms and any engagement are governed by the laws of India, and the courts at{' '}
          {SITE.locality}, {SITE.region} have exclusive jurisdiction.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          {SITE.founder}, {SITE.name}, {SITE.locality}, {SITE.region} {SITE.postalCode}, India —{' '}
          <a className="text-volt underline underline-offset-2" href={`mailto:${SITE.email}`}>
            {SITE.email}
          </a>
          .
        </p>
      </Section>
    </>
  )
}
