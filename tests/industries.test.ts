/**
 * The industry pages are the only pages in this repo whose copy is written
 * per-trade rather than per-route, which makes them the easiest place for a
 * duplicated paragraph or an invented benchmark to enter unnoticed.
 *
 * The invariants here are the ones the brief set out:
 *
 * 1. A page exists in `SITE_PATHS` and in `DOCUMENTS` with the *same* path, or it
 *    is published with no document (a soft-404) or has a document nobody links.
 * 2. No page restates a price. Tiers live on `/pricing` and in `PRICING`, and a
 *    second copy is a second number to keep in sync.
 * 3. No page claims a result. No percentages, no "guaranteed", no "proven".
 * 4. No two pages share a sentence. Three pages that differ only by noun are one
 *    page with three URLs.
 * 5. The FAQ markup is built from the same objects the component renders, so a
 *    question cannot sit in the graph and not on the page.
 */

import {describe, expect, it} from 'vitest'
import {INDUSTRIES, INDUSTRY_LIST, INDUSTRY_PATHS} from '../src/data/industries'
import {DOCUMENTS} from '../src/data/pages'
import {FAQS, SITE_PATHS} from '../src/data/content'
// Plain ESM used by the build; typed by the sibling `prerender-document.d.mts`.
import {schemaFor} from '../scripts/prerender-document.mjs'

const SITE_URL = 'https://kairvenhq.com'

/** Every sentence on a page, so pages can be compared against each other. */
const sentences = (industry: (typeof INDUSTRY_LIST)[number]): string[] => [
  industry.title,
  industry.description,
  ...industry.leak.body,
  ...industry.workflow.flatMap((step) => [step.title, step.body]),
  ...industry.escalation.rules,
  industry.scope.boundary,
  ...industry.scope.bullets,
  ...industry.faqs.flatMap((faq) => [faq.q, faq.a]),
]

describe('the industry roster', () => {
  it('is exactly the three trades V1 sells into, in a stable order', () => {
    expect(INDUSTRY_LIST.map((industry) => industry.slug)).toEqual([
      'clinics-dental',
      'home-services-hvac',
      'coaching',
    ])
  })

  it('derives every path from its slug, so the URL cannot drift from the key', () => {
    for (const industry of INDUSTRY_LIST) {
      expect(industry.path).toBe(`/industries/${industry.slug}`)
      expect(industry.slug).not.toMatch(/\//)
      expect(industry.slug).toBe(industry.slug.toLowerCase())
    }
  })

  it('is reachable through the record and the list with the same objects', () => {
    for (const slug of Object.keys(INDUSTRIES) as (keyof typeof INDUSTRIES)[]) {
      expect(INDUSTRIES[slug]).toBe(INDUSTRY_LIST.find((industry) => industry.slug === slug))
      expect(INDUSTRY_PATHS).toContain(INDUSTRIES[slug].path)
    }
    expect(INDUSTRY_PATHS).toHaveLength(INDUSTRY_LIST.length)
  })
})

describe('the published surface', () => {
  it('publishes the index and each page in SITE_PATHS', () => {
    expect(SITE_PATHS).toContain('/industries')
    for (const industry of INDUSTRY_LIST) expect(SITE_PATHS).toContain(industry.path)
  })

  it('gives each one a document, so none of them is a sitemap URL without a file', () => {
    const paths = DOCUMENTS.map((doc) => doc.path)
    expect(paths).toContain('/industries')
    for (const industry of INDUSTRY_LIST) expect(paths).toContain(industry.path)
  })

  it('keeps the document title and description equal to the page copy', () => {
    for (const industry of INDUSTRY_LIST) {
      const doc = DOCUMENTS.find((candidate) => candidate.path === industry.path)!
      expect(doc.title).toBe(industry.metaTitle)
      expect(doc.description).toBe(industry.description)
    }
  })

  it('hands the rendered FAQs to the document, so the FAQPage node can be built', () => {
    for (const industry of INDUSTRY_LIST) {
      const doc = DOCUMENTS.find((candidate) => candidate.path === industry.path)!
      expect(doc.faqs).toBe(industry.faqs)
      expect(doc.faqs).toHaveLength(3)
    }
  })

  it('leaves the index without FAQs, because it renders none', () => {
    const index = DOCUMENTS.find((doc) => doc.path === '/industries')!
    expect(index.faqs).toBeUndefined()
  })
})

describe('the copy rules', () => {
  it('states no price — tiers live on /pricing only', () => {
    for (const industry of INDUSTRY_LIST) {
      const text = sentences(industry).join(' ')
      expect(text, `${industry.slug} quotes a rupee amount`).not.toMatch(/₹|Rs\.?\s?\d|\bINR\b/)
      expect(text, `${industry.slug} repeats a monthly figure`).not.toMatch(/\b(24|56|118),?000\b/)
    }
  })

  it('claims no outcome and quotes no benchmark', () => {
    for (const industry of INDUSTRY_LIST) {
      const text = sentences(industry).join(' ')
      expect(text).not.toMatch(/\d+\s?%/)
      expect(text).not.toMatch(/\bguarantee[a-z]*\b|\bguaranteed\b|\bproven\b|\bROI\b/i)
      expect(text).not.toMatch(/\b(case study|results? tripled|doubled revenue)\b/i)
    }
  })

  it('mentions no other client and no third-party tool as a dependency', () => {
    for (const industry of INDUSTRY_LIST) {
      const text = sentences(industry).join(' ')
      expect(text).not.toMatch(/\b(HubSpot|Salesforce|Zoho|GoHighLevel|Calendly)\b/)
    }
  })

  it('shares no sentence between two pages', () => {
    // The five beat labels ("Capture", "Qualify", ...) are the same engine, so
    // those may repeat — they are labels, not arguments. Everything a reader
    // actually reads must be written for the trade it is on.
    const prose = (industry: (typeof INDUSTRY_LIST)[number]) =>
      new Set(sentences(industry).filter((line) => line.length >= 40))

    for (let i = 0; i < INDUSTRY_LIST.length; i += 1) {
      for (let j = i + 1; j < INDUSTRY_LIST.length; j += 1) {
        const a = prose(INDUSTRY_LIST[i])
        const b = prose(INDUSTRY_LIST[j])
        const shared = [...a].filter((line) => b.has(line))
        expect(shared, `${INDUSTRY_LIST[i].slug} and ${INDUSTRY_LIST[j].slug} share copy`).toEqual([])
      }
    }
  })

  it('labels the five beats the same way on every page, because the engine is the same', () => {
    const labels = INDUSTRY_LIST.map((industry) => industry.workflow.map((step) => step.step))
    expect(new Set(labels.map((steps) => steps.join(','))).size).toBe(1)
  })

  it('keeps titles and descriptions inside the widths the build enforces', () => {
    for (const industry of INDUSTRY_LIST) {
      expect(industry.metaTitle.length, `${industry.slug} title`).toBeLessThanOrEqual(75)
      expect(industry.description.length, `${industry.slug} description`).toBeGreaterThanOrEqual(70)
      expect(industry.description.length, `${industry.slug} description`).toBeLessThanOrEqual(175)
    }
  })

  it('gives every page the same five beats, each with its own content', () => {
    for (const industry of INDUSTRY_LIST) {
      expect(industry.workflow).toHaveLength(5)
      expect(industry.workflow.map((step) => step.step)).toEqual(['01', '02', '03', '04', '05'])
      expect(industry.escalation.rules.length).toBeGreaterThanOrEqual(3)
      expect(industry.scope.bullets.length).toBeGreaterThanOrEqual(3)
      expect(industry.leak.body.length).toBeGreaterThanOrEqual(2)
    }
  })
})

describe('the schema the prerenderer builds', () => {
  const organization = {'@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'Kairven'}
  const nodesFor = (path: string) => {
    const doc = DOCUMENTS.find((candidate) => candidate.path === path)!
    return (schemaFor(doc, SITE_URL, organization) as {'@graph': Record<string, unknown>[]})['@graph']
  }

  it('gives each industry page a three-level breadcrumb through the index', () => {
    for (const industry of INDUSTRY_LIST) {
      const crumbs = nodesFor(industry.path).find((node) => node['@type'] === 'BreadcrumbList') as {
        itemListElement: {position: number; name: string; item: string}[]
      }
      expect(crumbs.itemListElement.map((item) => item.name)).toEqual([
        'Home',
        'Industries',
        expect.any(String),
      ])
      expect(crumbs.itemListElement[1].item).toBe(`${SITE_URL}/industries`)
      expect(crumbs.itemListElement[2].item).toBe(`${SITE_URL}${industry.path}`)
    }
  })

  it('leaves the flat pages on two levels', () => {
    const crumbs = nodesFor('/services').find((node) => node['@type'] === 'BreadcrumbList') as {
      itemListElement: unknown[]
    }
    expect(crumbs.itemListElement).toHaveLength(2)
  })

  it('publishes a FAQPage whose questions are the ones on the page, in order', () => {
    for (const industry of INDUSTRY_LIST) {
      const faq = nodesFor(industry.path).find((node) => node['@type'] === 'FAQPage') as {
        mainEntity: {'@type': string; name: string; acceptedAnswer: {text: string}}[]
      }
      expect(faq.mainEntity.map((entry) => entry.name)).toEqual(industry.faqs.map((item) => item.q))
      expect(faq.mainEntity.map((entry) => entry.acceptedAnswer.text)).toEqual(
        industry.faqs.map((item) => item.a),
      )
      expect(faq.mainEntity.every((entry) => entry['@type'] === 'Question')).toBe(true)
    }
  })

  it('publishes the shared FAQPage wherever the page renders the shared FAQ', () => {
    for (const path of ['/pricing', '/faq']) {
      const doc = DOCUMENTS.find((document) => document.path === path)!
      expect(doc.faqs).toBe(FAQS)
      const faq = nodesFor(path).find((node) => node['@type'] === 'FAQPage') as {
        mainEntity: {name: string; acceptedAnswer: {text: string}}[]
      }
      expect(faq.mainEntity.map((entry) => entry.name)).toEqual(FAQS.map((item) => item.q))
      expect(faq.mainEntity.map((entry) => entry.acceptedAnswer.text)).toEqual(FAQS.map((item) => item.a))
    }
  })

  it('publishes no FAQPage where the page shows no FAQ', () => {
    // The homepage is excluded on purpose: its graph is built by
    // `src/data/schema.ts` and injected by the Vite plugin, not by this function,
    // so `schemaFor('/')` is not the homepage a browser receives. `tests/schema.test.ts`
    // owns the homepage claim.
    for (const path of ['/services', '/industries', '/privacy', '/work', '/about', '/contact', '/audit', '/terms']) {
      const faqPage = nodesFor(path).find((node) => node['@type'] === 'FAQPage')
      expect(faqPage, `${path} grew a FAQPage it does not render`).toBeUndefined()
    }
  })
})
