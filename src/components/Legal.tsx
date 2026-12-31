import {ArrowLeft} from 'lucide-react'
import {CONTACT, SITE} from '@/data/content'
import {Navbar} from './Navbar'
import {Footer} from './Footer'

/**
 * Privacy notice and terms.
 *
 * These are real pages, not a modal: a notice has to be linkable, citable and
 * readable before someone submits a form. The content describes what this
 * codebase actually does — three form fields, a source tag, per-IP rate-limit
 * buckets and a bounded idempotency cache, no cookies from the diagnostic
 * endpoint, Google Tag Manager for
 * site measurement, and delivery via WhatsApp.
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
    <>
      <Navbar />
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
      <Footer />
    </>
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
          {SITE.region} {SITE.postalCode}, India — MSME {CONTACT.udyam}. For anything in this notice,
          including data requests and complaints, write to{' '}
          <a className="text-volt underline underline-offset-2" href={`mailto:${SITE.email}`}>
            {SITE.email}
          </a>
          . That address reaches the founder directly and is the grievance channel under India’s
          Digital Personal Data Protection Act, 2023; it is also the contact for every other
          jurisdiction named below.
        </p>
        <p>
          Under the DPDP Act we act as the <strong>Data Fiduciary</strong> for the information you
          submit here. Under the UK and EU GDPR we are the <strong>controller</strong>. Under
          Australia’s Privacy Act 1988 we are the <strong>APP entity</strong>.
        </p>
      </Section>

      <Section title="What the diagnostic form collects">
        <p>
          When you submit the free diagnostic we receive: your name, your business name, the
          description of your biggest lead-flow problem, and a short tag identifying which button
          opened the form (for example <code>hero</code> or <code>pricing</code>).
        </p>
        <p>
          If you run the four-question scorecard before submitting, we also receive the{' '}
          <strong>options you selected</strong> (for example <code>after_hours:later</code>) and the
          resulting <strong>0–100 score</strong>. Those answers are computed in your browser from what
          you selected — nothing about your website is scanned or fetched — and they are sent only
          when you choose to submit the contact form. The score is advisory: it does not produce legal
          or similarly significant effects, and our reply is written by a person.
        </p>
        <p>
          The diagnostic endpoint keeps per-IP rate-limit buckets in memory (burst and 24-hour
          sustained windows). When the browser supplies an Idempotency-Key, it also keeps a bounded
          cache of the returned routing response for up to 10 minutes to suppress duplicate
          submissions; that response contains the details needed to construct the WhatsApp link.
          These controls are best-effort, per runtime isolate, and can remain until cleanup or
          restart. They are not analytics logs or a durable database. The diagnostic endpoint does
          not set cookies. Separately, this site loads Google Tag Manager. Google and the tags
          configured in that container may set cookies or similar identifiers and process page-view,
          device and usage data for analytics or advertising. The container configuration determines
          which tags run and how Google retains their data. The site itself does not load session
          recorders or third-party fonts; any resources loaded by GTM tags are controlled by the
          container.
        </p>
      </Section>

      <Section title="Where it goes">
        <p>
          The form is sent to our own server, which returns a WhatsApp link your browser opens. The
          endpoint does not write the submitted fields to a database. The message you choose to send
          lands in our WhatsApp Business inbox, operated by Meta Platforms, so its content is also
          processed by WhatsApp under its own terms. If owner notification is configured, the endpoint
          may also send the sanitised name, business, problem and source to Meta’s WhatsApp Cloud API.
          The returned WhatsApp link can also include the diagnostic score and answer summary when
          those were supplied. Our site and the endpoint are hosted by Cloudflare. Google Tag Manager is a separate provider;
          data processed through it or its configured tags is handled under the relevant provider’s
          privacy terms. If we work together, project details move into our CRM.
        </p>
        <p>
          We do not sell the details submitted through the diagnostic form, we do not rent lists, and we
          do not add you to a newsletter. The diagnostic form details are not sent to Google Tag Manager
          by this code; any processing by Google Tag Manager tags is separate and controlled by the
          container configuration.
        </p>
      </Section>

      <Section title="International transfers">
        <p>
          {SITE.name} operates from India and works with clients in India, the Gulf, the United
          Kingdom, the European Union, Australia and North America. Meta, Google and Cloudflare may
          process the data described above outside your country, including in the United States. You
          can ask us which providers and transfer safeguards apply to a request; this draft does not
          assert that a particular safeguard has been implemented.
        </p>
      </Section>

      <Section title="Why we hold it, and for how long">
        <p>
          The endpoint does not retain a separate database copy of the diagnostic fields. The bounded
          idempotency cache described above is a short-lived abuse-control copy, not a database or a
          retention schedule for the conversation. Any WhatsApp conversation or owner-notification
          record is handled by the relevant provider or business inbox under its own processes. If we
          work together, the engagement agreement sets the retention period for project records, and
          statutory retention rules for invoices apply. You can ask us to delete a request or
          conversation through the contact channel above.
        </p>
        <p>
          This draft describes the processing above for counsel review. It does not itself establish
          a lawful basis or compliance with the DPDP Act, GDPR/UK GDPR, the Australian Privacy Act or
          CCPA/CPRA. Counsel must confirm the applicable bases, notices and transfer safeguards before
          this notice is treated as final.
        </p>
      </Section>

      <Section title="Your rights">
        <p>
          Wherever you are, you can ask for a copy of what we hold, ask us to correct it, ask us to
          delete it, or withdraw your consent. Email{' '}
          <a className="text-volt underline underline-offset-2" href={`mailto:${SITE.email}`}>
            {SITE.email}
          </a>{' '}
          with “Data request” in the subject line. We respond within 30 days and do not charge for a
          first request.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>India (DPDP Act 2023)</strong> — access, correction, erasure and grievance
            redressal. Unresolved complaints can be taken to the Data Protection Board of India.
          </li>
          <li>
            <strong>United Kingdom (UK GDPR)</strong> — access, rectification, erasure, restriction,
            portability and objection, plus the right to withdraw consent. You may complain to the
            Information Commissioner’s Office (ICO).
          </li>
          <li>
            <strong>European Union (GDPR)</strong> — the same rights, and the right to complain to the
            supervisory authority in your member state.
          </li>
          <li>
            <strong>Australia (Privacy Act 1988 and the APPs)</strong> — access, correction, and
            complaint to the Office of the Australian Information Commissioner (OAIC).
          </li>
          <li>
            <strong>United States, including California (CCPA/CPRA)</strong> — to know what is
            collected, to delete, to correct, and to be free from discrimination for exercising those
            rights. The diagnostic form details are not sold or shared by this code. Any processing by
            Google Tag Manager tags is separate; California residents may contact the California Privacy
            Protection Agency or the Attorney General.
          </li>
        </ul>
        <p>
          We may ask for enough information to verify that a request relates to you — typically
          replying from the same WhatsApp thread or email address — before acting on it.
        </p>
      </Section>

      <Section title="Security">
        <p>
          The form posts to a server-side endpoint over HTTPS. The endpoint reads its routing
          destination from server configuration. The public business phone and WhatsApp number is
          intentionally published in the site’s contact links; it is not a secret. The endpoint does
          not write submitted fields to a database. Access to enquiries is limited to the people who
          answer them.
        </p>
      </Section>

      <Section title="Children">
        <p>
          The service is for businesses. It is not directed at anyone under 18, and we do not
          knowingly collect their data. If you believe a minor has submitted information, email us and
          we will delete it.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          If this notice changes materially we update the date at the top of the page. Questions about
          a change can be sent to the contact address above.
        </p>
        <p className="font-mono text-[0.72rem] leading-relaxed tracking-[0.02em] text-text-muted/60">
          Draft pending counsel review. This notice describes what the code actually does — fields,
          destinations, retention and providers — and is written to be accurate rather than
          exhaustive. It has not been reviewed by a lawyer, and it is not legal advice. Have it
          reviewed before treating it as load-bearing.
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

      <Section title="Consumer rights">
        <p>
          Nothing in these terms excludes or limits any right you have under mandatory consumer law
          in your own country — including the United Kingdom, the European Union and Australia —
          where that law applies to you and cannot be waived by agreement.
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
