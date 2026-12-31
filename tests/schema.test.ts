/**
 * Structured data is generated from src/data/content.ts. These tests pin the two
 * things that used to be maintained by hand and would rot: FAQ parity with the
 * visible page, and Offer prices matching PRICING.
 */

import {describe, expect, it} from 'vitest'
import {CONTACT, FAQS, PRICING, SERVICES, SITE, SOCIALS} from '../src/data/content'
import {ORGANIZATION_ID, organizationNode} from '../src/data/schema'
import {buildSchema, escapeForScriptTag, findClaimProblems} from '../vite.schema-plugin'

type Graph = {'@graph': Array<Record<string, unknown>>}

function parse(): Graph {
  return JSON.parse(buildSchema()) as Graph
}

/** `@type` may be a string or an array — the entity is both a ProfessionalService
 *  and an Organization, which is the same statement twice by inheritance. */
function node(type: string): Record<string, unknown> {
  const found = parse()['@graph'].find((n) => {
    const value = n['@type']
    return Array.isArray(value) ? value.includes(type) : value === type
  })
  if (!found) throw new Error(`missing @type ${type}`)
  return found
}

describe('generated JSON-LD', () => {
  it('is valid JSON with an @graph', () => {
    const graph = parse()
    expect(Array.isArray(graph['@graph'])).toBe(true)
    expect(graph['@graph']).toHaveLength(3)
  })

  it('includes the organization, the website and the FAQ page', () => {
    expect(node('ProfessionalService')).toBeTruthy()
    expect(node('Organization')).toBeTruthy()
    expect(node('WebSite')).toBeTruthy()
    expect(node('FAQPage')).toBeTruthy()
  })

  it('makes the entity verifiable: legal name, registration, founding date, phone', () => {
    const org = node('Organization')
    expect(org['@id']).toBe(ORGANIZATION_ID)
    expect(org.legalName).toBe(SITE.legalName)
    // The two facts a search engine uses to reconcile this business with the one it
    // already knows. Both are on the Udyam certificate — nothing here is inferred.
    expect(org.taxID).toBe(CONTACT.udyam)
    expect(org.foundingDate).toBe(CONTACT.foundedIso)
    // schema.org wants `telephone` as a dialable number, not a `tel:` href.
    expect(org.telephone).toBe('+917398948772')
    expect(String(org.telephone)).not.toContain('tel:')
    expect(org.email).toBe(SITE.email)
  })

  it('states the postal address without inventing a street', () => {
    const address = node('Organization').address as Record<string, string>
    expect(address.addressLocality).toBe('Kanpur')
    expect(address.addressRegion).toBe('Uttar Pradesh')
    expect(address.postalCode).toBe('208001')
    expect(address.addressCountry).toBe('IN')
    // A service-area business has no published street; a guessed one is a factual
    // claim about a real premises. Add it to SITE when there is a door number.
    expect(address.streetAddress).toBeUndefined()
  })

  it('publishes the engagement catalogue as Service offers', () => {
    const catalog = node('Organization').hasOfferCatalog as {
      itemListElement: {itemOffered: {'@type': string; name: string; provider: {'@id': string}}}[],
    }
    expect(catalog.itemListElement).toHaveLength(SERVICES.length)
    catalog.itemListElement.forEach((entry, i) => {
      expect(entry.itemOffered['@type']).toBe('Service')
      expect(entry.itemOffered.name).toBe(SERVICES[i]!.name)
      expect(entry.itemOffered.provider['@id']).toBe(ORGANIZATION_ID)
    })
  })

  it('publishes the confirmed profiles as clean sameAs URLs', () => {
    expect(SOCIALS).toEqual([
      'https://www.instagram.com/kairvenhq/',
      'https://www.linkedin.com/company/kairven/',
      'https://x.com/KairvenHQ',
      'https://www.youtube.com/@kairvenhq',
    ])
    expect(node('Organization').sameAs).toEqual([...SOCIALS])
    for (const profile of SOCIALS) {
      expect(new URL(profile).search).toBe('')
    }
  })

  it('keeps plan prices in the homepage graph, not in the shared identity node', () => {
    // `organizationNode()` ships on every published route; `makesOffer` is home-only, so the
    // shared builder must not carry a price a page never shows.
    expect(JSON.stringify(organizationNode())).not.toContain('makesOffer')
    expect(node('Organization').makesOffer).toBeTruthy()
  })

  it('keeps the ISO founding date and the prose one in agreement', () => {
    const iso = /^(\d{4})-(\d{2})$/.exec(CONTACT.foundedIso)
    expect(iso).toBeTruthy()
    const [, year, month] = iso!
    expect(CONTACT.founded).toContain(year)
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    expect(CONTACT.founded).toContain(months[Number(month) - 1])
  })

  it('mirrors every visible FAQ question and answer', () => {
    const faq = node('FAQPage') as {mainEntity: Array<Record<string, unknown>>}
    expect(faq.mainEntity).toHaveLength(FAQS.length)
    faq.mainEntity.forEach((entry, i) => {
      expect(entry.name).toBe(FAQS[i]!.q)
      expect((entry.acceptedAnswer as {text: string}).text).toBe(FAQS[i]!.a)
    })
  })

  it('publishes exactly the prices in PRICING', () => {
    const org = node('ProfessionalService') as {makesOffer: Array<Record<string, string>>}
    expect(org.makesOffer).toHaveLength(PRICING.length)
    org.makesOffer.forEach((offer, i) => {
      expect(offer.name).toBe(PRICING[i]!.name)
      expect(offer.price).toBe(String(PRICING[i]!.inr))
      expect(offer.priceCurrency).toBe('INR')
    })
  })

  it('carries the site facts rather than hardcoded copies', () => {
    const org = node('ProfessionalService')
    expect(org.url).toBe(`${SITE.url}/`)
    expect(org.email).toBe(SITE.email)
    expect((org.founder as {name: string}).name).toBe(SITE.founder)
    expect((org.address as {addressLocality: string}).addressLocality).toBe(SITE.locality)
  })

  it('contains no character that could terminate the script block', () => {
    const raw = buildSchema()
    expect(raw).not.toContain('<')
    expect(raw).not.toContain('>')
    expect(() => JSON.parse(raw)).not.toThrow()
  })

  it('escapes hostile copy injected into the graph', () => {
    const hostile = JSON.stringify({note: '</script><img src=x onerror=alert(1)>'})
    const escaped = escapeForScriptTag(hostile)
    expect(escaped).not.toContain('<')
    expect(escaped).not.toContain('>')
    // Round-trips: the escaped form still parses back to the original text.
    expect(JSON.parse(escaped)).toEqual({note: '</script><img src=x onerror=alert(1)>'})
  })
})

describe('claims gate', () => {
  it('passes on the committed copy', () => {
    expect(findClaimProblems()).toEqual([])
  })

  it('scans published collections that are not used by the homepage schema', () => {
    const problems = findClaimProblems({
      VERTICALS: [{changes: ['[UNVERIFIED]']}],
      WORK_ITEMS: [{blurb: '[UNVERIFIED]'}],
      INDUSTRIES: {example: {faqs: [{a: '[UNVERIFIED]'}]}},
    })
    expect(problems).toContain('Unverified claim marker at content.VERTICALS[0].changes[0]')
    expect(problems).toContain('Unverified claim marker at content.WORK_ITEMS[0].blurb')
    expect(problems).toContain('Unverified claim marker at content.INDUSTRIES.example.faqs[0].a')
  })

  it('scans hardcoded published component copy', () => {
    const problems = findClaimProblems(
      {},
      {'src/components/Hero.tsx': '<p>[UNVERIFIED]</p>', 'index.html': '<p>verified</p>'},
    )
    expect(problems).toContain('Unverified claim marker at src/components/Hero.tsx')
    expect(problems).not.toContain('Unverified claim marker at index.html')
  })
})
