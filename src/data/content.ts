/**
 * ============================================================================
 *  COPY + CLAIMS — single source of truth
 * ============================================================================
 *
 *  Rule for this file: every number here is either (a) a design target we are
 *  willing to be held to, (b) a fact about how the service works, or (c) a
 *  figure a client has approved in writing.
 *
 *  Nothing here may be an invented client result. Publishing fabricated
 *  testimonials or unsupported performance figures is misleading advertising
 *  under India's Consumer Protection Act 2019 (and the 2022 CCPA guidelines on
 *  substantiation), and it is the fastest way to lose the trust the design is
 *  trying to buy.
 *
 *  Enforcement: `vite.schema-plugin.ts` fails a production build when
 *  CLAIMS_VERIFIED is false or when any string still carries the
 *  [UNVERIFIED] marker. Client results go in RESULT_STORIES only after written
 *  permission exists and is on file.
 * ============================================================================
 */

import {INDUSTRY_PATHS} from './industries'

export const CLAIMS_VERIFIED = true

/** Marker that fails the production build. Never ship a string containing it. */
export const UNVERIFIED_MARKER = '[UNVERIFIED]'

/** Facts used by the footer, legal pages and generated JSON-LD. */
export const SITE = {
  name: 'Kairven',
  /** Registered name, as it appears on the Udyam certificate. Kept separate from
   *  `name` only so a formal expansion ("Kairven Technologies") is a one-line
   *  change here rather than a hunt through JSON-LD. */
  legalName: 'Kairven',
  /** The domain the business actually operates. Every canonical, og:url, JSON-LD
   *  @id and sitemap entry is derived from this one line. */
  url: 'https://kairvenhq.com',
  email: 'sameer@kairvenhq.com',
  founder: 'Mohammad Sameer Khan',
  locality: 'Kanpur',
  region: 'Uttar Pradesh',
  postalCode: '208001',
  country: 'IN',
  /** Public business line. Also the destination for the diagnostic routing. */
  phone: '+91 73989 48772',
  phoneHref: 'tel:+917398948772',
  /** Digits with country code — used for public wa.me links (see README). */
  whatsapp: '917398948772',
  shortDescription:
    'Revenue operations engine for growing businesses: an AI front desk, one lead ledger and search visibility, operated as a managed system.',
  legalUpdated: '2026-12-15',
} as const

/**
 * Public WhatsApp entry point.
 *
 * This is a deliberate reversal of the earlier "number is a secret" stance: the
 * AI front desk IS the product, so letting a visitor message it is the demo.
 * The number is published here on purpose. If you ever want it unlisted again,
 * delete `whatsapp` from SITE and remove the links that use this helper — the
 * diagnostic routing keeps working regardless, because it reads the number from
 * the server environment (KAIRVEN_WHATSAPP_NUMBER).
 */
export const whatsappLink = (message = 'Hi Kairven — I would like to know where my enquiry flow leaks.') =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`

export const NAV_LINKS = [
  {id: 'verticals', label: 'For your business'},
  {id: 'system', label: 'System'},
  {id: 'console', label: 'Console'},
  {id: 'architecture', label: 'Stack'},
  {id: 'pricing', label: 'Pricing'},
] as const

/** 4a — the four-stage signal path, in order. */
export const SIGNAL_STAGES = [
  {
    id: 'capture',
    index: '01',
    title: 'Capture',
    blurb:
      'Every inbound touchpoint — WhatsApp, missed call, form, Google Business Message, Instagram DM — lands in one webhook instead of five inboxes nobody checks.',
    metric: 'one webhook',
  },
  {
    id: 'qualify',
    index: '02',
    title: 'Qualify',
    blurb:
      'A deterministic intent layer scores the lead against your service list, service area and budget band, then routes it. No “AI maybe” — explicit rules you can read in a log.',
    metric: 'explicit rules',
  },
  {
    id: 'book',
    index: '03',
    title: 'Book',
    blurb:
      'Available slots are offered from your live calendar, the booking is written back, and both sides get a confirmation with a reschedule path.',
    metric: 'two-way sync',
  },
  {
    id: 'retain',
    index: '04',
    title: 'Retain',
    blurb:
      'Reminders, no-show recovery, review requests and reactivation drips on the same graph — so the pipeline keeps refilling after the campaign stops.',
    metric: 'every touch logged',
  },
] as const

/** 4b — scripted replay for the sandbox. Clearly labelled as a simulation. */
export const CHAT_SCRIPT: {
  from: 'customer' | 'kairven'
  text: string
  delay: number
}[] = [
  {from: 'customer', text: 'Hi, do you have availability tomorrow?', delay: 0},
  {from: 'kairven', text: 'Yes — 10 AM, 2 PM or 4 PM work. Which suits you?', delay: 1200},
  {from: 'customer', text: '2 PM please', delay: 2400},
  {from: 'kairven', text: 'Booked! Confirmation sent. ✅', delay: 1200},
]

export const ARCH_PANELS = [
  {
    id: 'ingress',
    eyebrow: 'Layer 01',
    title: 'Ingress',
    body: 'A single normalising gateway. WhatsApp Cloud API, missed-call webhooks, forms and DMs are mapped to one canonical lead object with source, timestamp and intent; duplicate handling is configured per deployment.',
    points: ['Configurable webhook ingestion', 'Idempotent-write design', 'Edge-normalised ingestion'],
    tools: ['WhatsApp Cloud API', 'Google Business Messages', 'Instagram DM', 'Missed-call webhooks'],
  },
  {
    id: 'intent',
    eyebrow: 'Layer 02',
    title: 'Intent',
    body: 'The scoring graph. Service fit, geography, urgency language and returning-customer history resolve into a routing decision you can read line by line in a log — not a black box.',
    points: ['Rule graph + LLM extraction', 'Confidence thresholds', 'Human handoff on ambiguity'],
    tools: ['Deterministic rule graph', 'LLM extraction', 'Human handoff'],
  },
  {
    id: 'response',
    eyebrow: 'Layer 03',
    title: 'Response',
    body: 'Replies are composed from your real availability and sent inside the platform the customer already uses. The design target is a first response in seconds when the configured automation and calendar are available; delivery depends on the channel and any human handoff.',
    points: ['Live calendar read/write', 'Template + freeform fallback', 'Human handoff on ambiguity'],
    tools: ['Google Calendar', 'Cal.com', 'WhatsApp templates'],
  },
  {
    id: 'ledger',
    eyebrow: 'Layer 04',
    title: 'Ledger',
    body: 'Every message, decision and booking is written to a durable ledger. Attribution, follow-up and reactivation all read from the same source of truth, so your dashboard can’t disagree with reality.',
    points: ['Immutable event log', 'CRM mirror', 'Review + referral automation'],
    tools: ['HubSpot', 'Zoho CRM', 'Postgres ledger', 'Monthly reporting'],
  },
] as const

/**
 * Before/after — describes what changes about the *system*, not invented
 * measurements of client results.
 */
export const COMPARISON = [
  {
    dimension: 'First response time',
    before: 'Hours later, or the next morning',
    after: 'Target: inside a minute when automation is available',
  },
  {
    dimension: 'After-hours enquiries',
    before: 'Lost to voicemail',
    after: 'Captured and booked',
  },
  {
    dimension: 'Where leads live',
    before: 'WhatsApp, phone notes, a spreadsheet',
    after: 'One ledger, mirrored to CRM',
  },
  {
    dimension: 'Follow-up',
    before: 'Manual, when remembered',
    after: 'Automated sequences with stop rules',
  },
  {
    dimension: 'Search presence',
    before: 'Unclaimed profile, no reviews strategy',
    after: 'Structured data and answer-shaped content',
  },
  {
    dimension: 'Attribution',
    before: '“We think it was the ads”',
    after: 'Source-level, per booked appointment',
  },
] as const

export const PRICING = [
  {
    id: 'signal',
    name: 'Signal',
    tagline: 'For a single location finding its footing.',
    inr: 24000,
    usd: 290,
    cadence: '/mo',
    setup: 'Setup ₹18,000 one-time',
    features: [
      'WhatsApp + missed-call capture',
      'AI front desk, 1 channel',
      'Calendar booking sync',
      'Weekly performance digest',
    ],
    featured: false,
  },
  {
    id: 'autonomous',
    name: 'Autonomous',
    tagline: 'The full front desk, running without you.',
    inr: 56000,
    usd: 670,
    cadence: '/mo',
    setup: 'Setup ₹32,000 one-time',
    features: [
      'Everything in Signal',
      'All channels unified',
      'CRM pipeline + ledger',
      'Review & reactivation automation',
      'Local SEO / GEO maintenance',
      'Monthly strategy call',
    ],
    featured: true,
  },
  {
    id: 'compound',
    name: 'Compound',
    tagline: 'Multi-location operators and clinic groups.',
    inr: 118000,
    usd: 1420,
    cadence: '/mo',
    setup: 'Scoped per site',
    features: [
      'Everything in Autonomous',
      'Up to 6 locations, split routing',
      'Custom intent graph + QA harness',
      'Dedicated automation engineer',
      'Attribution warehouse access',
    ],
    featured: false,
  },
] as const

export const FAQS = [
  {
    q: 'What does Kairven actually build?',
    a: 'Kairven builds and operates the digital infrastructure that sits between a business and its customers: an AI front desk that answers and books, a unified lead ledger with CRM sync, and search visibility work so the business is found and cited. It is delivered as a managed service, not a DIY tool.',
  },
  {
    q: 'Which businesses does Kairven work with?',
    a: 'Kairven focuses on appointment-driven local businesses in India — dental and dermatology clinics, diagnostics labs, home services such as HVAC, plumbing and interior work, and similar operators where a missed enquiry is a missed booking.',
  },
  {
    q: 'How fast can the AI front desk be live?',
    a: 'The deployment window is confirmed in the diagnostic after channel verification, calendar mapping and QA scope are known. Nothing is connected to real customers before the scripted QA pass.',
  },
  {
    q: 'Does the AI talk to customers without a human?',
    a: 'It handles the high-frequency, low-ambiguity path — availability, pricing bands, service-area checks, booking, confirmation and rescheduling. Anything outside the configured confidence threshold is handed to a human with full conversation context instead of being guessed at.',
  },
  {
    q: 'Where is the business located?',
    a: 'Kairven is based in Kanpur, Uttar Pradesh, India, and serves clients worldwide remotely. The founder is Mohammad Sameer Khan.',
  },
  {
    q: 'What happens in the free diagnostic?',
    a: 'You share your name, business and the single biggest leak in your lead flow. Kairven responds with a concrete audit of your capture, response and follow-up path, plus two priorities to review. No obligation to continue.',
  },
] as const

/**
 * Hero metrics.
 *
 * These are design targets and capacity facts — deliberately not "results".
 * Every one is something the business controls and can be held to; none is an
 * invented client average.
 */
export const METRICS = [
  {value: 24, prefix: '', suffix: '/7', label: 'Inbound coverage target', decimals: 0},
  {value: 60, prefix: '<', suffix: 's', label: 'Target first response', decimals: 0},
  {value: 1, prefix: '', suffix: '', label: 'Ledger for every lead', decimals: 0},
  {value: 4, prefix: '', suffix: '', label: 'Diagnostic questions', decimals: 0},
] as const

/** Shown under the hero metrics so the numbers can never read as client averages. */
export const METRICS_NOTE =
  'Design targets and delivery capacity — not client averages. Client results are published only with written permission.'

/**
 * Client stories. Empty until permission is on file. Each entry requires
 * `permissionOnFile: true` plus the measurement window, or the build fails.
 */
export type ResultStory = {
  who: string
  role: string
  quote: string
  metric: string
  metricLabel: string
  measuredBetween: string
  permissionOnFile: boolean
}

export const RESULT_STORIES: readonly ResultStory[] = []

/** What the diagnostic does with the submitted details — shown in the modal. */
export const CONSENT_NOTE =
  'We use these details only to reply to this request. No newsletter, no list rental — see the privacy notice.'

/* ===========================================================================
 *  Vertical self-selection
 * ===========================================================================
 *  Borrowed structure, corrected content. A visitor who sees their own week
 *  described in the first three lines converts; a generic "we automate
 *  businesses" paragraph does not.
 *
 *  What is deliberately absent: percentages. "34% more bookings" and
 *  "₹15K/month lost" are the numbers an agency cannot defend in a client
 *  meeting, and publishing them invites both a refund conversation and a
 *  consumer-protection complaint. These say what changes, not what it's worth.
 */

export type VerticalFlowStep = {
  icon: 'inbound' | 'qualify' | 'book' | 'remind' | 'review' | 'quote' | 'dispatch' | 'discovery' | 'onboard'
  title: string
  detail: string
}

export type Vertical = {
  id: string
  label: string
  role: string
  painHeadline: string
  painBody: string
  changes: readonly string[]
  flow: readonly VerticalFlowStep[]
}

export const VERTICALS: readonly Vertical[] = [
  {
    id: 'clinic',
    label: 'Clinics',
    role: 'Dental · dermatology · diagnostics · physio',
    painHeadline: 'The 11pm enquiry that books with whoever replies first.',
    painBody:
      'A patient finds you on Google after dinner, sends a WhatsApp, and waits. By morning they have booked elsewhere. The front desk is with a patient, the phone rings out, and reminders go out from memory.',
    changes: [
      'WhatsApp, missed calls, forms and Google enquiries land in one inbox',
      'Target first reply within a minute when automation is available, with real slot availability',
      'Reminders, reschedules and review requests run on the same graph',
    ],
    flow: [
      {icon: 'inbound', title: 'Enquiry', detail: 'WhatsApp, missed call, form or Google Business Message'},
      {icon: 'qualify', title: 'Qualify', detail: 'Service, location and urgency checked against your list'},
      {icon: 'book', title: 'Book', detail: 'Live slot offered and written back to the calendar'},
      {icon: 'remind', title: 'Remind', detail: '24h and 2h reminders with a reschedule path'},
      {icon: 'review', title: 'Review', detail: 'Post-visit review request, from the same thread'},
    ],
  },
  {
    id: 'home',
    label: 'Home services',
    role: 'HVAC · plumbing · interiors · electrical',
    painHeadline: 'The quote request that goes to the fastest responder.',
    painBody:
      'Enquiries arrive while your team is on site — up a ladder, under a sink. The job goes to whoever answers first, and nobody chases the quote three days later when the customer is still deciding.',
    changes: [
      'Every enquiry captured while the crew is on site, not after',
      'Service area and job type checked before you spend a visit',
      'Quote follow-up and review requests stop depending on memory',
    ],
    flow: [
      {icon: 'inbound', title: 'Enquiry', detail: 'Missed call, WhatsApp or a form filled at the wrong hour'},
      {icon: 'qualify', title: 'Scope check', detail: 'Service area, job type and urgency, before dispatch'},
      {icon: 'quote', title: 'Quote + slot', detail: 'Range sent with the first available visit window'},
      {icon: 'dispatch', title: 'Confirm', detail: 'Booking written back, crew notified, customer confirmed'},
      {icon: 'review', title: 'Follow-up', detail: 'Quote chase and review request on a stop-rule sequence'},
    ],
  },
  {
    id: 'coaching',
    label: 'Coaching',
    role: 'Studios · trainers · consultants · academies',
    painHeadline: 'The DM that never got a reply.',
    painBody:
      'Someone asks about your programme at 9pm. You see it the next afternoon, reply, and hear nothing back. Follow-up depends on how the week is going, so the trial that would have converted never starts.',
    changes: [
      'Instagram DMs and lead-magnet signups captured, not buried',
      'Goal, budget and timeline scored before a call is offered',
      'Discovery calls booked, reminded and recovered automatically',
    ],
    flow: [
      {icon: 'inbound', title: 'DM or form', detail: 'Instagram DM, lead magnet or website enquiry'},
      {icon: 'qualify', title: 'Qualify', detail: 'Goal, budget band and timeline scored instantly'},
      {icon: 'discovery', title: 'Book call', detail: 'High-fit leads offered a slot on your real calendar'},
      {icon: 'remind', title: 'Protect it', detail: 'Reminders, plus recovery when someone ghosts'},
      {icon: 'onboard', title: 'Onboard', detail: 'Agreement, payment link and welcome sequence, no admin'},
    ],
  },
] as const

/* ===========================================================================
 *  One enquiry, zero manual steps — the RevOps path
 * =========================================================================== */

/**
 * The seven states are the four stages at proof altitude — each step names the
 * stage it belongs to, so the page reads as one system seen twice (promise,
 * then mechanics) rather than two competing diagrams. Without the mapping the
 * repetition looked like filler; with it, the detail reads as evidence.
 */
export type PipelineStep = {
  index: string
  title: string
  detail: string
  /** Which of SIGNAL_STAGES this state belongs to. */
  stage: (typeof SIGNAL_STAGES)[number]['id']
}

export const PIPELINE: readonly PipelineStep[] = [
  {index: '01', title: 'Enquiry lands', detail: 'WhatsApp, missed call, form, DM or Google — one webhook, not five inboxes', stage: 'capture'},
  {index: '02', title: 'Context assembled', detail: 'Returning customer, service history, location, time of day', stage: 'capture'},
  {index: '03', title: 'Qualified', detail: 'Rule graph scores fit; ambiguous cases go to a human with context', stage: 'qualify'},
  {index: '04', title: 'Answered', detail: 'Real availability, pricing bands and service area — with human handoff on ambiguity', stage: 'qualify'},
  {index: '05', title: 'Booked', detail: 'Written back to your live calendar; both sides confirmed', stage: 'book'},
  {index: '06', title: 'Followed up', detail: 'Reminders, no-show recovery and reactivation with stop rules', stage: 'retain'},
  {index: '07', title: 'Recorded', detail: 'Every message and decision in one ledger, attributed to source', stage: 'retain'},
] as const

/** Stage label for a pipeline step, so the UI never hardcodes the pairing. */
export function stageOf(step: PipelineStep): {index: string; title: string} {
  const stage = SIGNAL_STAGES.find((s) => s.id === step.stage)
  return {index: stage?.index ?? '', title: stage?.title ?? ''}
}

/* ===========================================================================
 *  Diagnostic scorecard
 * ===========================================================================
 *  Four single-tap questions that compute a leak score in the browser. This
 *  replaces the reference's "enter any URL and we scan it" tool, which is
 *  theatre: nothing can be scanned from a static page, and the report it showed
 *  was generated by a seeded pseudo-random number generator from the domain
 *  string. Answering four questions honestly is both faster and defensible.
 *
 *  Scoring: each option carries 0 (already automated), 1 (partly) or 2 (manual).
 *  Total 0-8 maps to a 0-100 leak score. Nothing is sent until the visitor
 *  chooses to submit the contact step.
 * =========================================================================== */

export type ScoreOption = {id: string; label: string; weight: 0 | 1 | 2}
export type ScoreQuestion = {id: string; question: string; options: readonly ScoreOption[]}

export const SCORECARD: readonly ScoreQuestion[] = [
  {
    id: 'after_hours',
    question: 'An enquiry arrives at 11pm. What happens?',
    options: [
      {id: 'auto', label: 'Answered and booked automatically', weight: 0},
      {id: 'later', label: 'Someone replies when they see it', weight: 1},
      {id: 'morning', label: 'It waits until the morning', weight: 2},
    ],
  },
  {
    id: 'booking',
    question: 'How does a booking reach your calendar?',
    options: [
      {id: 'auto', label: 'Written back automatically', weight: 0},
      {id: 'tool', label: 'A booking tool we check by hand', weight: 1},
      {id: 'manual', label: 'Staff type it in', weight: 2},
    ],
  },
  {
    id: 'followup',
    question: 'A lead goes quiet after the first reply. Then?',
    options: [
      {id: 'sequence', label: 'An automated sequence, with stop rules', weight: 0},
      {id: 'memory', label: 'Someone remembers to chase it', weight: 1},
      {id: 'nothing', label: 'Nothing happens', weight: 2},
    ],
  },
  {
    id: 'reporting',
    question: 'Where do you see what happened last month?',
    options: [
      {id: 'ledger', label: 'A ledger with source attribution', weight: 0},
      {id: 'sheet', label: 'A spreadsheet I keep updated', weight: 1},
      {id: 'ask', label: 'I ask the team', weight: 2},
    ],
  },
] as const

export function leakScore(answers: Record<string, string>): number {
  let total = 0
  let answered = 0
  for (const question of SCORECARD) {
    const chosen = question.options.find((option) => option.id === answers[question.id])
    if (!chosen) continue
    total += chosen.weight
    answered += 1
  }
  if (!answered) return 0
  // Normalise over the questions actually answered so a partial run is fair.
  const max = answered * 2
  return Math.round((total / max) * 100)
}

export function summariseAnswers(answers: Record<string, string>): string {
  return SCORECARD.map((q) => `${q.id}:${answers[q.id] ?? 'unanswered'}`).join(', ')
}

/* ===========================================================================
 *  Sample console — what the engine looks like running
 * ===========================================================================
 *  Explicitly a sample workspace, not a client. The reference site presented
 *  invented businesses ("Sharma Dental — ₹18K") under the heading "a real-time
 *  view of a system running for a local business", which is a fabricated case
 *  study. Here the cards are anonymous, the values are bands, and the label
 *  says so.
 * =========================================================================== */

export type ConsoleColumn = {
  id: string
  label: string
  cards: readonly {title: string; meta: string; tag: string}[]
}

export const CONSOLE_COLUMNS: readonly ConsoleColumn[] = [
  {
    id: 'new',
    label: 'New',
    cards: [
      {title: 'Evening web enquiry', meta: '23:41 · WhatsApp', tag: 'New'},
      {title: 'Missed call', meta: '20:14 · Voice', tag: 'New'},
      {title: 'Instagram DM', meta: '19:02 · DM', tag: 'New'},
    ],
  },
  {
    id: 'qualified',
    label: 'Qualified',
    cards: [
      {title: 'Returning customer', meta: 'Intent 0.93 · repeat', tag: 'Hot'},
      {title: 'Service-area match', meta: 'Intent 0.81 · 4 km', tag: 'Warm'},
    ],
  },
  {
    id: 'booked',
    label: 'Booked',
    cards: [
      {title: 'Consultation', meta: 'Tomorrow 10:30 · synced', tag: 'Booked'},
      {title: 'Site visit', meta: 'Thu 16:00 · dispatched', tag: 'Booked'},
    ],
  },
  {
    id: 'followup',
    label: 'Follow-up',
    cards: [
      {title: 'Quote chase', meta: 'Day 3 of 5 · stop on reply', tag: 'Queued'},
      {title: 'Review request', meta: 'Post-visit · +1 day', tag: 'Queued'},
    ],
  },
] as const

export const CONSOLE_FEED: readonly {time: string; text: string; kind: 'in' | 'ai' | 'out' | 'log'}[] = [
  {time: '23:41', text: 'Enquiry captured — WhatsApp, source: Google Business Profile', kind: 'in'},
  {time: '23:41', text: 'Qualified — intent 0.92, service match, within area', kind: 'ai'},
  {time: '23:41', text: 'Reply sent — three slots offered from live calendar', kind: 'out'},
  {time: '23:42', text: 'Booking written back — tomorrow 10:30, both sides confirmed', kind: 'log'},
  {time: '07:00', text: 'Reminder queued — 24h before, reschedule link attached', kind: 'log'},
] as const

export const CONSOLE_LABEL =
  'Sample workspace. This is how a Kairven engine looks while it runs — the leads, slots and times are illustrative, not client data.'

/* ===========================================================================
 *  The public site: kairvenhq.com
 * ===========================================================================
 *  The public site has 14 indexable URLs. `DOCUMENTS`, `SITE_PATHS` and the
 *  sitemap are kept in parity by tests; each route has its own prerendered
 *  document. `public/_redirects` intentionally has no catch-all rewrite: an
 *  invented URL must remain a real 404 rather than becoming a duplicate home
 *  page. Losing an indexed URL on a domain move is a self-inflicted wound.
 */

export const CONTACT = {
  /** Booking link published on the live contact page. */
  calendlyUrl: 'https://calendly.com/sameer-kairvenhq',
  /** MSME registration — a verifiable fact about the business, not a claim. */
  udyam: 'UDYAM-UP-43-0203082',
  founded: 'October 2021',
  /** The same fact in the form schema.org requires for `foundingDate`. A test
   *  pins the two together so one cannot be edited without the other. */
  foundedIso: '2021-10',
} as const

/**
 * User-confirmed profiles for `sameAs`, the field that lets a search engine
 * confirm that the entity on this site is the same entity it already knows.
 *
 * Keep one profile list for both JSON-LD and visible footer links. URLs are
 * canonical and have no tracking parameters. Profiles are added only after
 * their destinations have been confirmed; unverified Pinterest/Tumblr
 * destinations are deliberately not guessed.
 */
export const SOCIAL_PROFILES = [
  {name: 'Instagram', url: 'https://www.instagram.com/kairvenhq/'},
  {name: 'LinkedIn', url: 'https://www.linkedin.com/company/kairven/'},
  {name: 'X', url: 'https://x.com/KairvenHQ'},
  {name: 'YouTube', url: 'https://www.youtube.com/@kairvenhq'},
] as const

/** URLs consumed by Organization.sameAs in src/data/schema.ts. */
export const SOCIALS = SOCIAL_PROFILES.map((profile) => profile.url)

/**
 * What the business sells, in the words a buyer searches with.
 *
 * One source for three surfaces: the JSON-LD `hasOfferCatalog`, `llms.txt`, and
 * the services page. Prices are not here — they belong to PRICING, and a second
 * copy of a number is a number that will disagree with itself.
 */
export const SERVICES = [
  {
    name: 'Digital infrastructure',
    description:
      'One lead ledger and one webhook per channel, so WhatsApp, missed calls, forms and Google enquiries land in a single record instead of five inboxes and a spreadsheet.',
  },
  {
    name: 'Web & funnel engineering',
    description:
      'Landing pages, booking paths and diagnostic funnels that hand a qualified enquiry to the front desk, rather than a form that emails nobody.',
  },
  {
    name: 'SEO / AEO / GEO',
    description:
      'Structured data, answer-shaped copy and entity markup, giving search and AI systems consistent information to evaluate.',
  },
  {
    name: 'Targeted fast lead response',
    description:
      'Design target: a first response within a minute when the configured automation and calendar are available; ambiguous or unsafe enquiries go to a person.',
  },
  {
    name: 'CRM pipeline & ledger integration',
    description:
      'Connect pipeline, attribution and follow-up with explicit stop rules, within the CRM and ledger scope confirmed in your written engagement.',
  },
] as const

export type WorkItem = {
  name: string
  url: string
  kind: 'client' | 'internal'
  blurb: string
  tags: readonly string[]
}

/**
 * Live deployments. Every URL below is reachable; a "portfolio" that cannot be
 * opened is a mockup, and the point of this section is that these are not.
 */
export const WORK_ITEMS: readonly WorkItem[] = [
  {
    name: 'London Pro Plumbing',
    url: 'https://london-pro-plumbing-g85a.bolt.host/',
    kind: 'client',
    blurb:
      'A plumbing contractor where the whole job is winning the emergency call. A visitor with a burst pipe is not reading a brochure.',
    tags: ['Emergency-first layout', 'Click-to-call', 'Local intent copy'],
  },
  {
    name: 'Construction Contractor Site',
    url: 'https://constructionwebsitemadebykairven.base44.app/',
    kind: 'client',
    blurb:
      'A construction firm’s site built to turn a portfolio of finished work into qualified enquiries for large-ticket projects.',
    tags: ['Project showcase', 'Enquiry funnel', 'Service structure'],
  },
  {
    name: 'Smile Dental Clinic',
    url: 'https://smile-dental-clinic-tdx3.bolt.host/',
    kind: 'client',
    blurb:
      'A dental practice focused on appointment conversion and treatment discovery, where the competitor is often one phone call away.',
    tags: ['Appointment funnel', 'Treatment pages', 'Local SEO'],
  },
  {
    name: 'UPVC Windows — Promotign',
    url: 'https://upvc-windows-promoti-ignn.bolt.host/',
    kind: 'client',
    blurb:
      'A windows and doors manufacturer that has to make a considered, high-consideration purchase feel straightforward.',
    tags: ['Product catalogue', 'Quote request', 'Trust signals'],
  },
  {
    name: 'Kairven Automation Workflow CRM',
    url: 'https://kairven-automation-os.lovable.app/',
    kind: 'internal',
    blurb:
      'The automation layer behind the target fast lead response: an inbound lead is captured, routed and assigned for the configured response path.',
    tags: ['Lead routing', 'Workflow automation', 'CRM pipeline'],
  },
  {
    name: 'Kairven Dashboard',
    url: 'https://kairven-operating-system.lovable.app/',
    kind: 'internal',
    blurb:
      'The client-facing view of the system — pipeline, lead response times and system health in one place.',
    tags: ['Reporting', 'Pipeline visibility', 'System health'],
  },
] as const

export type PageRoute =
  | 'services'
  | 'pricing'
  | 'work'
  | 'about'
  | 'audit'
  | 'contact'
  | 'faq'

/** Indexable pages beyond home. Each is a real route and a sitemap entry. */
export const PAGE_ROUTES: readonly PageRoute[] = [
  'services',
  'pricing',
  'work',
  'about',
  'audit',
  'contact',
  'faq',
] as const

/**
 * Every indexable URL. The industry pages are listed explicitly because they are
 * nested (`/industries/<slug>`) and therefore not derivable from `PAGE_ROUTES`,
 * which is a flat slug list used for nav labels.
 *
 * `tests/prerender.test.ts` asserts this array and `DOCUMENTS` cover the same
 * paths, and `scripts/assert-release.mjs` asserts the sitemap covers it too — a
 * URL here with no document is a 200 soft-404, which is worse than a 404.
 */
export const SITE_PATHS = [
  '/',
  '/privacy',
  '/terms',
  '/industries',
  ...INDUSTRY_PATHS,
  ...PAGE_ROUTES.map((p) => `/${p}`),
] as const
