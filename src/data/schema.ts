/**
 * ============================================================================
 *  ENTITY SCHEMA — one shape, used by the build and by the prerenderer
 * ============================================================================
 *
 *  WHAT THIS FIXES
 *
 *  The homepage JSON-LD was built in `vite.schema-plugin.ts`. Every other route
 *  had its graph *replaced* by `scripts/prerender-document.mjs` with a `WebPage`
 *  node whose `isPartOf` pointed at `#organization` — an `@id` that no longer
 *  existed in that document. The non-home documents shipped a dangling reference
 *  and no organisation at all, so an answer engine reading `/services` on its own
 *  had a page belonging to an entity it could not name, at an address it could not
 *  check.
 *
 *  This module holds the identity facts that are true on every page — who the
 *  business is, where it is, how to reach it, what it sells — so both the
 *  homepage graph and the per-route graph are built from the same object instead
 *  of two hand-maintained copies that drift.
 *
 *  WHAT IS DELIBERATELY MISSING
 *
 *  - `streetAddress`: there is no published street address. Google's LocalBusiness
 *    guidance is explicit that a service-area business should not invent one, and
 *    a made-up street in structured data is a factual claim about a real premises.
 *    Add `streetAddress` to `SITE` the day one is published; nothing else changes.
 *  - `sameAs`: populated from `SOCIALS`, which is empty because no profile is
 *    verified. `linkedin.com/company/kairven` guessed into `sameAs` either 404s or
 *    points at another company, and Google reconciles `sameAs` against the page it
 *    lands on.
 *  - reviews, ratings and aggregate counts: nothing is measured, so nothing is
 *    published. See the claims policy at the top of `src/data/content.ts`.
 */

import {CONTACT, PRICING, SERVICES, SITE, SOCIALS} from './content'

/** Stable `@id` for the business. Every node that refers to it uses this string. */
export const ORGANIZATION_ID = `${SITE.url}/#organization`

/** E.164 without the `tel:` scheme — the form schema.org expects for `telephone`. */
const telephone = SITE.phoneHref.replace(/^tel:/, '')

/**
 * The entity node: identity, reachability and catalogue.
 *
 * Safe to publish on any route, because none of it is a claim about the page it
 * appears on. Plan prices are NOT here — those live on the page that sells them
 * (see `offersNode`).
 */
export function organizationNode(): Record<string, unknown> {
  return {
    // `ProfessionalService` is the LocalBusiness subtype that fits best, and it is
    // an Organization by inheritance. It is listed first so validators and search
    // engines that look for a LocalBusiness still find one; `Organization` stays in
    // the array because the entity is what answer engines resolve, not the map pin.
    '@type': ['ProfessionalService', 'Organization'],
    '@id': ORGANIZATION_ID,
    name: SITE.name,
    legalName: SITE.legalName,
    url: `${SITE.url}/`,
    description: SITE.shortDescription,
    email: SITE.email,
    telephone,
    foundingDate: CONTACT.foundedIso,
    taxID: CONTACT.udyam,
    founder: {'@type': 'Person', name: SITE.founder},
    address: {
      '@type': 'PostalAddress',
      addressLocality: SITE.locality,
      addressRegion: SITE.region,
      postalCode: SITE.postalCode,
      addressCountry: SITE.country,
    },
    // Delhi NCR, Jaipur, Indore, Pune and Bengaluru are served remotely from
    // Kanpur; the delivery model is stated on /services rather than implied here.
    areaServed: [{'@type': 'Country', name: 'India'}, 'Worldwide'],
    knowsAbout: [
      'AI front desk automation',
      'WhatsApp lead response',
      'Speed to lead',
      'Answer engine optimization',
      'Generative engine optimization',
      'Local SEO and Google Business Profile',
      'CRM pipeline automation',
    ],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      '@id': `${SITE.url}/#services`,
      name: 'Engagements',
      itemListElement: SERVICES.map((service, index) => ({
        '@type': 'Offer',
        position: index + 1,
        itemOffered: {
          '@type': 'Service',
          name: service.name,
          serviceType: service.name,
          description: service.description,
          provider: {'@id': ORGANIZATION_ID},
        },
      })),
    },
    // Only when a profile exists. An always-present empty array is noise a
    // validator reports and a reader learns nothing from.
    ...(SOCIALS.length ? {sameAs: [...SOCIALS]} : {}),
  }
}

/**
 * The commercial half of the entity — what each plan costs.
 *
 * Kept out of `organizationNode` on purpose: `scripts/prerender-document.mjs`
 * withholds offers from pages that do not sell them, and an `Offer` for a plan a
 * page never mentions is exactly the markup Google reads as spam.
 */
export function offersNode(): Record<string, unknown> {
  return {
    makesOffer: PRICING.map((plan) => ({
      '@type': 'Offer',
      name: plan.name,
      description: plan.tagline,
      price: String(plan.inr),
      priceCurrency: 'INR',
      url: `${SITE.url}/pricing`,
      availability: 'https://schema.org/InStock',
    })),
  }
}
