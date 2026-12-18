/**
 * Copy and data integrity.
 *
 * The site's position is that a claim it cannot defend does not ship. These
 * tests hold the line mechanically: no invented percentages in the verticals,
 * a scorecard that maps cleanly to 0-100, and contact details that actually
 * point at the business.
 */

import {readFileSync} from 'node:fs'
import {describe, expect, it} from 'vitest'
import {
  CONSOLE_COLUMNS,
  CONSOLE_FEED,
  CONSOLE_LABEL,
  PIPELINE,
  SCORECARD,
  SIGNAL_STAGES,
  SITE,
  SITE_PATHS,
  VERTICALS,
  stageOf,
  leakScore,
  summariseAnswers,
  whatsappLink,
} from '../src/data/content'

const allAnswers = (id: string) =>
  Object.fromEntries(SCORECARD.map((q) => [q.id, id])) as Record<string, string>

describe('contact identity', () => {
  it('uses the real mailbox', () => {
    expect(SITE.email).toBe('sameer@kairvenhq.com')
    expect(SITE.email).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i)
  })

  it('exposes a dialable public number', () => {
    expect(SITE.phoneHref).toBe('tel:+917398948772')
    expect(SITE.phone.replace(/[^\d]/g, '')).toBe('917398948772')
  })

  it('builds a wa.me link from the same digits', () => {
    expect(SITE.whatsapp).toBe('917398948772')
    const link = new URL(whatsappLink('hello there'))
    expect(link.origin + link.pathname).toBe('https://wa.me/917398948772')
    expect(link.searchParams.get('text')).toBe('hello there')
  })
})

describe('vertical self-selection', () => {
  it('offers three verticals, each with a five-step flow', () => {
    expect(VERTICALS).toHaveLength(3)
    for (const vertical of VERTICALS) {
      expect(vertical.flow).toHaveLength(5)
      expect(vertical.changes).toHaveLength(3)
      expect(vertical.painHeadline.length).toBeGreaterThan(20)
    }
  })

  it('does not publish invented outcome percentages', () => {
    for (const vertical of VERTICALS) {
      const copy = [vertical.painHeadline, vertical.painBody, ...vertical.changes].join(' ')
      expect(copy).not.toMatch(/\d+\s*%\s*(more|fewer|higher|increase)/i)
      expect(copy).not.toMatch(/₹\s?\d+[kK]/)
    }
  })

  it('gives every vertical a distinct pain headline', () => {
    const headlines = new Set(VERTICALS.map((v) => v.painHeadline))
    expect(headlines.size).toBe(VERTICALS.length)
  })
})

describe('leak score', () => {
  it('scores 0 when everything is already automated', () => {
    expect(leakScore(allAnswers('auto'))).toBe(0)
    expect(leakScore(allAnswers('sequence'))).toBe(0)
  })

  it('scores 100 when every answer is manual', () => {
    expect(leakScore(allAnswers('morning'))).toBe(100)
    expect(leakScore(allAnswers('manual'))).toBe(100)
  })

  it('scores the midpoint for a partly automated flow', () => {
    expect(leakScore(allAnswers('later'))).toBe(50)
    expect(leakScore(allAnswers('sheet'))).toBe(50)
  })

  it('normalises over the questions actually answered', () => {
    expect(leakScore({after_hours: 'morning'})).toBe(100)
    expect(leakScore({after_hours: 'auto'})).toBe(0)
  })

  it('returns 0 for an empty or entirely unknown answer set', () => {
    expect(leakScore({})).toBe(0)
    expect(leakScore({after_hours: 'nonsense'})).toBe(0)
  })

  it('summarises answers in a stable, server-safe format', () => {
    const summary = summariseAnswers({after_hours: 'later', booking: 'manual'})
    expect(summary).toBe('after_hours:later, booking:manual, followup:unanswered, reporting:unanswered')
    expect(summary).toMatch(/^[a-z0-9_:,\s]+$/)
  })

  it('never exceeds the 160-character server limit', () => {
    expect(summariseAnswers(allAnswers('morning')).length).toBeLessThanOrEqual(160)
  })
})

describe('the console is presented as a sample', () => {
  it('says so in the label', () => {
    expect(CONSOLE_LABEL).toMatch(/sample workspace/i)
    expect(CONSOLE_LABEL).toMatch(/not client data/i)
  })

  it('names no businesses or rupee amounts', () => {
    const text = JSON.stringify([CONSOLE_COLUMNS, CONSOLE_FEED])
    expect(text).not.toMatch(/₹/)
    expect(text).not.toMatch(/Sharma|FitZone|Elite/i)
  })

  it('runs the enquiry through seven states', () => {
    expect(PIPELINE).toHaveLength(7)
    expect(PIPELINE.map((s) => s.index)).toEqual(['01', '02', '03', '04', '05', '06', '07'])
  })

  it('labels every state as one of the four stages, not a competing diagram', () => {
    const stageIds = new Set(SIGNAL_STAGES.map((s) => s.id))
    for (const step of PIPELINE) expect(stageIds.has(step.stage)).toBe(true)
    expect(new Set(PIPELINE.map((s) => s.stage))).toEqual(
      new Set(SIGNAL_STAGES.map((s) => s.id)),
    )
  })

  it('resolves a state\'s stage to the same index and title used above', () => {
    expect(stageOf(PIPELINE[0]!)).toEqual({index: '01', title: 'Capture'})
    expect(stageOf(PIPELINE[4]!)).toEqual({index: '03', title: 'Book'})
    expect(stageOf(PIPELINE[6]!)).toEqual({index: '04', title: 'Retain'})
  })
})


describe('the public domain', () => {
  it('is the domain the business actually runs on', () => {
    expect(SITE.url).toBe('https://kairvenhq.com')
    expect(SITE.email.endsWith('@kairvenhq.com')).toBe(true)
  })

  it('is the host in the sitemap, for every indexed path', () => {
    const sitemap = readFileSync('public/sitemap.xml', 'utf8')
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!)
    expect(locs).toHaveLength(SITE_PATHS.length)
    for (const path of SITE_PATHS) expect(locs).toContain(`${SITE.url}${path}`)
  })

  it('is the host in robots.txt', () => {
    const robots = readFileSync('public/robots.txt', 'utf8')
    expect(robots).toContain(`Sitemap: ${SITE.url}/sitemap.xml`)
  })

  it('carries no rewrite rules at all', () => {
    // Two generations of rules have been removed from this file.
    //
    // 1. `/services  /index.html  200` and eight siblings. Pages canonicalises a
    //    resolved index.html back to the directory root and answers 301 to "/", so
    //    every nav click landed on the homepage. Measured: /audit and /services both
    //    ended at "/", while /Services (case-sensitive, no rule match) rendered.
    //
    // 2. `/*  /index.html  200`, the documented Pages SPA fallback. Correct while the
    //    routes had no documents; they have them now.
    //
    // Neither generation was ever what answered an invented URL in production:
    // removing the middleware branch and then this catch-all left the preview alias
    // and production returning the homepage, byte for byte, on paths that had never
    // been requested. The remaining suspect is project-level — `not_found_handling:
    // Single Page App` on the Pages project — which no file in this repository can
    // change, and which a local `wrangler pages dev` does not emulate either (it
    // discards this rule as an infinite loop). Do not re-add a fallback to chase it.
    const rules = readFileSync('public/_redirects', 'utf8')
      .split('\n')
      .filter((line) => line.trim() && !line.trim().startsWith('#'))
      .map((line) => line.trim())

    expect(rules, 'no rewrite rules: every route is a document').toEqual([])
  })

  it('the middleware synthesises no HTML', () => {
    // Inverted on purpose. This test used to assert that the middleware contained
    // `wantsDocument` and `isApiPath` — the machinery that answered an unknown path
    // with the homepage. Once every route had its own document, that machinery was
    // serving 118 KB of duplicate copy under any invented URL, so it was deleted.
    //
    // Asserting its absence is the only thing that can see a fallback being
    // reintroduced: a unit test of the middleware can be edited in the same commit
    // that adds one, this cannot be missed while `npm run verify` is green.
    const middleware = readFileSync('functions/_middleware.ts', 'utf8')
    expect(middleware).toContain('context.next()')
    expect(middleware).not.toMatch(/env\.ASSETS/)
    expect(middleware).not.toMatch(/wantsDocument/)
    expect(middleware).not.toMatch(/isApiPath/)
  })
})
