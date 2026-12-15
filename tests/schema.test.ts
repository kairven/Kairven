/**
 * Structured data is generated from src/data/content.ts. These tests pin the two
 * things that used to be maintained by hand and would rot: FAQ parity with the
 * visible page, and Offer prices matching PRICING.
 */

import {describe, expect, it} from 'vitest'
import {FAQS, PRICING, SITE} from '../src/data/content'
import {buildSchema, escapeForScriptTag, findClaimProblems} from '../vite.schema-plugin'

type Graph = {'@graph': Array<Record<string, unknown>>}

function parse(): Graph {
  return JSON.parse(buildSchema()) as Graph
}

function node(type: string): Record<string, unknown> {
  const found = parse()['@graph'].find((n) => n['@type'] === type)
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
    expect(node('WebSite')).toBeTruthy()
    expect(node('FAQPage')).toBeTruthy()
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
})
