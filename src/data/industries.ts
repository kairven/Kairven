/**
 * ============================================================================
 *  INDUSTRY PAGES — three, each with its own argument
 * ============================================================================
 *
 *  WHY THIS FILE EXISTS AND WHAT IT REFUSES TO BE
 *
 *  A "solutions by industry" section is the easiest thin content on the
 *  internet: take the homepage, swap the noun, publish seven of them. That is a
 *  doorway set, and Google treats it as one.
 *
 *  So the rule for this file is the one the rest of the repo already follows —
 *  every page carries something no other page carries:
 *
 *    - a leak narrative that only makes sense in that trade,
 *    - a workflow with the steps that trade actually needs,
 *    - the things the system must never decide on its own,
 *    - a scope boundary that a buyer in a regulated trade will look for,
 *    - its own FAQ, which is also its `FAQPage` node.
 *
 *  NO PRICES HERE. The tiers live in `content.ts` and are quoted once, on
 *  /pricing. A second copy of a number is a number that will disagree with
 *  itself, and a per-industry price is a promise the tier list then breaks.
 *
 *  NO THIRD-PARTY BENCHMARKS. Every percentage in this file would have to carry
 *  a citation to a primary source we have read. None of the industry statistics
 *  circulating about missed calls survive that test, so the pages describe
 *  mechanism instead: what happens to an enquiry, in what order, with what
 *  stop rule. Mechanism is checkable; "73% of leads" is not.
 */

export type IndustrySlug = 'clinics-dental' | 'home-services-hvac' | 'coaching'

export type IndustryFaq = {q: string; a: string}

export type Industry = {
  slug: IndustrySlug
  /** Route, always `/industries/<slug>`. */
  path: string
  /** Which `VERTICALS` entry this page belongs to, for the cross-link home. */
  vertical: 'clinic' | 'home' | 'coaching'
  eyebrow: string
  /** Rendered as the <h1>. */
  title: string
  lede: string
  /** Document `<title>` — brand included, unique across the site. */
  metaTitle: string
  /** Meta description. One sentence and a half, unique across the site. */
  description: string
  /** The after-hours story, in this trade's own terms. */
  leak: {heading: string; body: string[]}
  /** Capture → rules → book → handoff → follow-up, with the trade's specifics. */
  workflow: {step: string; title: string; body: string}[]
  /** What escalates, what stops, and on what signal. */
  escalation: {heading: string; rules: string[]}
  /** The line the system does not cross. */
  scope: {heading: string; boundary: string; bullets: string[]}
  faqs: IndustryFaq[]
}

export const INDUSTRIES: Record<IndustrySlug, Industry> = {
  'clinics-dental': {
    slug: 'clinics-dental',
    path: '/industries/clinics-dental',
    vertical: 'clinic',
    eyebrow: 'Dentistry and dermatology',
    title: 'The 11pm enquiry that books with whoever answers first.',
    lede: 'Clinics do not lose patients to better dentistry. They lose them to a WhatsApp message that sat unread while the front desk was with a patient, and to a phone that rang out at 9:40pm.',
    metaTitle: 'Front desk automation for dental and skin clinics',
    description:
      'How a clinic captures evening WhatsApp and missed calls, checks service and location, books against live slots, and hands anything clinical to staff.',
    leak: {
      heading: 'What the leak looks like from inside the clinic',
      body: [
        'A patient finds you on Google after dinner, sends a WhatsApp with a photo of a chipped tooth, and waits. A delayed reply can lose the enquiry; the system is designed to capture it and offer real availability when the configured automation and calendar are available.',
        'The second half is quieter. Missed calls while the chair is occupied, messages that arrive on Instagram instead of WhatsApp, and reminders that go out from memory on a busy Tuesday. None of these look like a problem on any single day, and all of them are the same problem: the enquiry path runs on whoever is free.',
      ],
    },
    workflow: [
      {
        step: '01',
        title: 'Capture',
        body: 'WhatsApp, missed call, website form and Google Business Message land in one record with the source attached, so the evening enquiry is visible in the same list as the 10am one.',
      },
      {
        step: '02',
        title: 'Check the basics',
        body: 'Service, location and urgency are matched against the clinic’s own list. The rules are readable — this is a checklist, not a model guessing at intent.',
      },
      {
        step: '03',
        title: 'Book against real availability',
        body: 'Live slots are offered from the practice calendar, the booking is written back, and both sides get a confirmation with a reschedule path instead of a phone number to call.',
      },
      {
        step: '04',
        title: 'Hand anything clinical to a human',
        body: 'Symptoms, emergencies, pricing disputes and low-confidence messages go to staff with the full thread attached. The patient is told a person is taking over, not left waiting on a bot.',
      },
      {
        step: '05',
        title: 'Remind, then stop',
        body: '24-hour and 2-hour reminders with a reschedule link, a review request after the visit, and a stop rule that ends the sequence the moment the patient replies or opts out.',
      },
    ],
    escalation: {
      heading: 'When it stops and hands over',
      rules: [
        'Pain, bleeding, swelling, trauma, or any message describing an emergency: straight to staff, no scheduling attempt.',
        'Anything asking for a diagnosis, a prognosis, a treatment recommendation or a quote for a procedure: handed over unanswered.',
        'A booking that would fall outside published consulting hours or outside the service list: offered to a human rather than negotiated.',
        'Two consecutive messages the rules cannot classify: escalated with a confidence note instead of a third guess.',
        'Any request to stop, and any opt-out: honoured immediately, recorded, and excluded from every future sequence.',
      ],
    },
    scope: {
      heading: 'Where the boundary is',
      boundary:
        'The system does intake and scheduling. It does not practise dentistry, dermatology or medicine, and it does not pretend to.',
      bullets: [
        'No clinical advice, triage decisions or urgency judgments beyond "escalate now".',
        'No treatment plans, prognoses or aftercare instructions.',
        'No price quotes for procedures — the practice quotes, in writing, with the patient in front of it.',
        'No access to clinical records; the ledger holds enquiries, bookings and message history.',
        'Licensed clinicians own every medical and diagnostic decision, and every message says so when a person takes over.',
      ],
    },
    faqs: [
      {
        q: 'Does the AI answer clinical questions from patients?',
        a: 'No. It captures the enquiry, checks service and location, offers real appointment slots and books them. Anything clinical — symptoms, urgency, treatment, aftercare — is handed to staff with the thread attached, and the patient is told a person is taking over.',
      },
      {
        q: 'Which calendars does it book against?',
        a: 'Google Calendar and Cal.com are the defaults, with both sides confirmed and a reschedule path in the same thread. A practice management system is connected through its calendar or an API where one exists; that is confirmed in the diagnostic, not assumed.',
      },
      {
        q: 'What happens to a message sent at 11:47pm?',
        a: 'It is captured and checked against the service list. The design target is a first response within a minute when the configured automation and calendar are available; unsafe or ambiguous messages are queued for staff with the original text and the reason they were held.',
      },
    ],
  },

  'home-services-hvac': {
    slug: 'home-services-hvac',
    path: '/industries/home-services-hvac',
    vertical: 'home',
    eyebrow: 'Home services and HVAC',
    title: 'The storm-night call that goes to the next number on the list.',
    lede: 'A homeowner with no heat does not leave a voicemail. They call down the list until someone picks up, and they remember which business answered.',
    metaTitle: 'After-hours capture for HVAC and home services',
    description:
      'How a home-services business captures after-hours calls, checks territory and job type, books an inspection window and chases quotes, with hazards escalated.',
    leak: {
      heading: 'What the leak looks like from inside the van',
      body: [
        'The crew is on site, the office is closed, and the phone is in a pocket on silent. The enquiry does not wait: it goes to the next contractor, and the job is gone before anyone listens to the message. Nothing about this is a marketing problem — the demand arrived, and the business was unreachable for forty minutes.',
        'The slower leak is the quote. A visit happens, an estimate is promised, and follow-up depends on whether the week went well. Quotes can be missed when nobody owns the chase, and the record does not show which ones were followed up.',
      ],
    },
    workflow: [
      {
        step: '01',
        title: 'Capture every channel',
        body: 'Missed calls, WhatsApp, website forms and Google Business Messages arrive in one place with the caller’s number, the property address and the source attached.',
      },
      {
        step: '02',
        title: 'Check territory and job type',
        body: 'Postcode or territory, asset type and job category are checked against your list. Out-of-area and out-of-scope jobs are routed to a human instead of being booked and cancelled later.',
      },
      {
        step: '03',
        title: 'Offer a real window',
        body: 'The system offers inspection or service windows from the live schedule, books the slot and confirms it in the same thread, with a reschedule path that does not require a phone call.',
      },
      {
        step: '04',
        title: 'Hand off the dangerous ones',
        body: 'Gas smell, electrical risk, flooding or anything a homeowner describes as an emergency goes to on-call dispatch immediately, with the address and number at the top of the message.',
      },
      {
        step: '05',
        title: 'Chase the quote, then stop',
        body: 'Quote follow-up runs on a schedule with stop rules: it ends on reply, on booking, on opt-out, or the moment a person takes the thread over.',
      },
    ],
    escalation: {
      heading: 'When it stops and hands over',
      rules: [
        'Gas, burning smells, carbon monoxide alarms, electrical hazards, flooding or structural damage: dispatch immediately, no booking attempt.',
        'Jobs outside the service territory or outside the licensed scope: routed to a human with the reason recorded.',
        'Warranty, insurance or builder disputes: handed over untouched — those are commercial decisions, not scheduling.',
        'A price negotiation, or a request for a firm quote by message: passed to the estimator.',
        'Any opt-out, or a second unanswered follow-up: sequence ends and the record is closed.',
      ],
    },
    scope: {
      heading: 'Where the boundary is',
      boundary:
        'The system schedules work and chases it. It does not diagnose equipment, price a repair or make a safety call.',
      bullets: [
        'No fault diagnosis, no advice on whether an appliance is safe to use.',
        'No binding quotes — estimates come from the person who attends.',
        'No commitments on warranty, insurance or third-party liability.',
        'No dispatch decision on a hazard; it escalates and records the time it did.',
        'Licensed technicians own every safety and technical judgment on site.',
      ],
    },
    faqs: [
      {
        q: 'What happens to a call that comes in while the crew is on a roof?',
        a: 'The missed call is captured, the caller gets a message in the same channel with real availability, and the job is either booked into a window or queued for a person with the number and address attached. Either way it stops competing with voicemail.',
      },
      {
        q: 'Does it handle emergencies?',
        a: 'It recognises them and stops. Gas, burning smells, CO alarms, flooding and electrical hazards are escalated to on-call dispatch immediately with the address and number, and the system makes no attempt to book or advise.',
      },
      {
        q: 'Can it chase quotes without annoying customers?',
        a: 'It follows up on a schedule you set, and it stops on the first signal that matters: a reply, a booking, an opt-out, or a person taking the thread. Every stop is recorded, so "why did we stop chasing this one" has an answer.',
      },
    ],
  },

  coaching: {
    slug: 'coaching',
    path: '/industries/coaching',
    vertical: 'coaching',
    eyebrow: 'Coaching and cohort programmes',
    title: 'The DM that arrived during a session and died in the inbox.',
    lede: 'A coaching enquiry is a person deciding whether to trust you with money and time. It arrives as a DM at an awkward hour, and it is decided in the first few minutes of silence.',
    metaTitle: 'Enquiry capture for coaching institutes and cohorts',
    description:
      'How a coaching business captures DMs, forms and missed calls, qualifies on programme and start date, books the call and follows up without outcome claims.',
    leak: {
      heading: 'What the leak looks like from inside the programme',
      body: [
        'Someone watches a reel at 11pm, sends "fees?" on Instagram, and goes to sleep. The reply lands at 10am the next day, by which time three other programmes have answered. The enquiry was real; the window was nine hours wide.',
        'The second leak is qualification. Some DMs come from people who cannot attend the cohort dates or cannot afford the programme, and answering them one at a time can consume the day without filling the roster.',
      ],
    },
    workflow: [
      {
        step: '01',
        title: 'Capture',
        body: 'Instagram DMs, WhatsApp, website forms and missed calls land in one ledger with the campaign or post that produced them, so attribution survives the handoff.',
      },
      {
        step: '02',
        title: 'Qualify on fit, not on enthusiasm',
        body: 'Programme, start date, time zone and budget band are checked against your published criteria. People who do not fit are told so plainly, with a reason, instead of being routed into a sales call.',
      },
      {
        step: '03',
        title: 'Book the conversation',
        body: 'A discovery call is offered against live availability in the enquirer’s own time zone, with a confirmation and a reschedule path in the same thread.',
      },
      {
        step: '04',
        title: 'Hand over with context',
        body: 'The call lands with the answers already collected — programme, start date, goal, constraints — so the conversation starts at the second question, not the first.',
      },
      {
        step: '05',
        title: 'Follow up, then stop',
        body: 'No-shows get one reschedule offer, not a sequence. Anyone who declines, opts out or goes quiet after the agreed window is left alone, and the record says so.',
      },
    ],
    escalation: {
      heading: 'When it stops and hands over',
      rules: [
        'Anything about outcomes, income claims, certification validity or visa consequences: handed to a human, unanswered by the assistant.',
        'Payment plans, refunds and instalments: routed to the person who owns those terms.',
        'Any message that reads as distressed or vulnerable: escalated immediately, no qualifying questions.',
        'A no-show after one reschedule offer: sequence ends instead of another reminder.',
        'Any opt-out at any point: honoured immediately and permanently.',
      ],
    },
    scope: {
      heading: 'Where the boundary is',
      boundary:
        'The system qualifies and schedules. It does not sell results, and it does not make promises on your behalf.',
      bullets: [
        'No claims about income, placement, ranking or outcomes — those are yours to make, in writing, with evidence behind them.',
        'No advice on visas, immigration or professional certification requirements.',
        'No discounting, negotiating or exception-making.',
        'No hard-selling sequence; qualification is questions, not pressure.',
        'Your admissions decision stays yours; the system only supplies the context.',
      ],
    },
    faqs: [
      {
        q: 'Will it turn away people who are not a fit?',
        a: 'It applies the criteria you publish — programme, start date, time zone, budget band — and tells people plainly when they do not match, with the reason. That is cheaper than a sales call with someone who was never going to enrol.',
      },
      {
        q: 'How does it handle no-shows?',
        a: 'One reschedule offer, then the sequence stops. A second reminder is the thing that turns an interested person into someone who blocks the number.',
      },
      {
        q: 'Does it make claims about outcomes?',
        a: 'No. Anything about income, placement or certification is handed to you, and the copy on this page is written to make that boundary obvious before anyone asks.',
      },
    ],
  },
}

/** Stable order for the index page, the footer and the prerenderer. */
export const INDUSTRY_LIST: readonly Industry[] = [
  INDUSTRIES['clinics-dental'],
  INDUSTRIES['home-services-hvac'],
  INDUSTRIES.coaching,
]

/** Every industry route, in the order they are published. */
export const INDUSTRY_PATHS: readonly string[] = INDUSTRY_LIST.map((industry) => industry.path)

/** The industry page for a path, or undefined. Case-sensitive, like `documentFor`. */
export function industryFor(path: string): Industry | undefined {
  return INDUSTRY_LIST.find((industry) => industry.path === path)
}
