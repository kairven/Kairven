import type {PageRoute} from './content'
import {INDUSTRIES} from './industries'

/**
 * ============================================================================
 *  One document per indexed route — the source the prerenderer reads
 * ============================================================================
 *
 *  Before this file existed, the site had ten URLs and one `<title>`. Every
 *  route returned the same document with the same canonical, so to a crawler —
 *  and to an answer engine, which usually does not execute JavaScript — the
 *  whole site was one page with nine aliases. That is the reason nothing ranked,
 *  not the routing.
 *
 *  Two different jobs live here, deliberately next to each other and nowhere
 *  else:
 *
 *    PAGE_META[route]  the on-page header — eyebrow, the sentence rendered as
 *                      <h1>, and the lede. Used by components/Page.tsx.
 *    DOCUMENTS         the document head — a unique <title> and a unique meta
 *                      description for all ten routes. Read by
 *                      scripts/prerender.mjs, which writes one file per route.
 *
 *  They are not the same string on purpose. An <h1> is written to be read at
 *  3rem in a browser; a <title> is read in a 60-character search result. Both
 *  must be unique, and a test asserts that.
 *
 *  House rule, same as content.ts: no claim here that the page does not make.
 *  The descriptions paraphrase copy that is already on the page.
 */

export type PageMeta = {eyebrow: string; title: string; lede: string}

/** The header of every routed page. `title` is rendered as the <h1>. */
export const PAGE_META: Record<PageRoute, PageMeta> = {
  services: {
    eyebrow: 'Services',
    title: 'One operating system instead of four disconnected vendors.',
    lede: 'Web, search visibility and response time are owned by different people in most businesses, and they never talk to each other. Here they are one deployment, with the handoffs already wired.',
  },
  pricing: {
    eyebrow: 'Pricing',
    title: 'Three ways to run the engine.',
    lede: 'Every plan is a managed system with a written scope, not a seat licence. Prices in INR and USD; GST extra.',
  },
  work: {
    eyebrow: 'Work',
    title: 'Live builds, not mockups.',
    lede: 'Every deployment below is reachable at the address shown. The same engineering that ships a client site is what runs the automation behind it.',
  },
  about: {
    eyebrow: 'About',
    title: 'Built in Kanpur, run across time zones.',
    lede: 'Who builds this, why the evidence policy is strict, and what the system is actually made of.',
  },
  audit: {
    eyebrow: 'Free diagnostic',
    title: 'Find the leak before you buy the fix.',
    lede: 'Four taps score your capture, response and follow-up path. You get the score in the browser, and a written audit if you want one.',
  },
  contact: {
    eyebrow: 'Contact',
    title: 'Book a 10-minute infrastructure audit.',
    lede: 'No sales queue. One conversation about your site, your search visibility and what happens to an enquiry after it arrives.',
  },
  faq: {
    eyebrow: 'FAQ',
    title: 'The questions that decide it.',
    lede: 'Scope, timeline, what the AI does and does not handle, and what happens to your data.',
  },
}

export type Document = {
  /** Path as requested, always with a leading slash. `/` is the home document. */
  path: string
  /**
   * Questions the page visibly renders, in order. When present, the prerenderer
   * adds a `FAQPage` node built from these — the same objects the component maps
   * over, so schema and DOM cannot disagree.
   */
  faqs?: readonly {q: string; a: string}[]
  /** `<title>`, brand-included, unique across the ten. */
  title: string
  /** Meta description. One sentence and a half, unique across the ten. */
  description: string
}

/**
 * The ten documents. Order is the order they are written and asserted in.
 *
 * Anything added to SITE_PATHS must be added here, and `tests/prerender.test.ts`
 * fails if the two disagree — a URL in the sitemap with no document of its own
 * is a soft-404 with a 200 on it, which is worse than a 404 because nothing
 * looks broken.
 */
export const DOCUMENTS: readonly Document[] = [
  {
    path: '/',
    title: 'Kairven — AI Front Desk & Lead Infrastructure for Growing Businesses',
    description:
      'Kairven builds the AI front desk, lead ledger and search presence that clinics and local businesses run on — so an 11:40pm enquiry becomes a booking, not a missed call.',
  },
  {
    path: '/services',
    title: 'Services — AI front desk, lead ledger and search visibility | Kairven',
    description:
      'Ingress, intent, response and ledger as one deployment: WhatsApp, missed calls, forms and DMs captured in one place, qualified, booked and followed up.',
  },
  {
    path: '/pricing',
    title: 'Pricing — three managed engagement levels | Kairven',
    description:
      'Signal, Autonomous and Compound: monthly managed systems with a written scope, priced in INR and USD. Setup fees, GST and what each level includes.',
  },
  {
    path: '/work',
    title: 'Work — live builds, not mockups | Kairven',
    description:
      'Every deployment listed here is reachable at the address shown, including the automation CRM and the client sites the same engineering runs day to day.',
  },
  {
    path: '/about',
    title: 'About — built in Kanpur, run across time zones | Kairven',
    description:
      'Who builds Kairven, why the evidence policy is stricter than the category default, and what the system is actually made of, layer by layer.',
  },
  {
    path: '/audit',
    title: 'Free diagnostic — score your lead capture in 20 seconds | Kairven',
    description:
      'Four questions score your capture, response and follow-up path. The score is computed in your browser, not by scanning your site, and travels with your request.',
  },
  {
    path: '/contact',
    title: 'Contact — book a 10-minute infrastructure audit | Kairven',
    description:
      'No sales queue. WhatsApp, phone, email or a booked call about your site, your search visibility and what happens to an enquiry after it arrives.',
  },
  {
    path: '/faq',
    title: 'FAQ — scope, timeline and what the AI handles | Kairven',
    description:
      'The questions that decide it: what the AI does and hands to a human, how long a deployment takes, what it costs, and what happens to your data.',
  },
  {
    path: '/privacy',
    title: 'Privacy notice | Kairven',
    description:
      'What this site collects, why, how long it is kept, who it is shared with, and the rights you have under India’s DPDP Act, UK GDPR, GDPR, Australian and California law.',
  },
  {
    path: '/industries',
    title: 'Industries — three trades, three different leaks | Kairven',
    description:
      'Clinics, home services and coaching lose enquiries in different ways. What changes per trade is the escalation rule and where the system has to stop — not the engine.',
  },
  {
    path: INDUSTRIES['clinics-dental'].path,
    title: INDUSTRIES['clinics-dental'].metaTitle,
    description: INDUSTRIES['clinics-dental'].description,
    faqs: INDUSTRIES['clinics-dental'].faqs,
  },
  {
    path: INDUSTRIES['home-services-hvac'].path,
    title: INDUSTRIES['home-services-hvac'].metaTitle,
    description: INDUSTRIES['home-services-hvac'].description,
    faqs: INDUSTRIES['home-services-hvac'].faqs,
  },
  {
    path: INDUSTRIES.coaching.path,
    title: INDUSTRIES.coaching.metaTitle,
    description: INDUSTRIES.coaching.description,
    faqs: INDUSTRIES.coaching.faqs,
  },
  {
    path: '/terms',
    title: 'Terms of service | Kairven',
    description:
      'Engagement scope, billing and cancellation, liability, and the consumer rights that these terms do not exclude — including mandatory Indian consumer law.',
  },
]

/** The document for a requested path, or undefined. Case-sensitive by design. */
export function documentFor(path: string): Document | undefined {
  return DOCUMENTS.find((document) => document.path === path)
}

/** Absolute canonical URL for a document path. `/` keeps its trailing slash. */
export function canonicalFor(siteUrl: string, path: string): string {
  const base = siteUrl.replace(/\/+$/, '')
  return path === '/' ? `${base}/` : `${base}${path}`
}
