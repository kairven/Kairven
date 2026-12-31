/**
 * The files a crawler or an answer engine reads *before* it reads a page:
 * `robots.txt` and `llms.txt`.
 *
 * Both are plain text, both are hand-written, and both restate facts that also
 * live in `src/data/content.ts`. That duplication is the hazard this file
 * removes the risk from: every number, address and service name in `llms.txt` is
 * asserted against the source here, so a price change that forgets the file fails
 * `npm run test` instead of shipping an assistant a stale quote to repeat.
 *
 * Same pattern as `public/robots.txt` and `public/sitemap.xml`, which the release
 * contract pins to `SITE.url` for the same reason.
 */

import {readFileSync} from 'node:fs'
import {describe, expect, it} from 'vitest'
import {CONTACT, PRICING, SERVICES, SITE, SOCIALS} from '../src/data/content'

const robots = readFileSync('public/robots.txt', 'utf8')
const llms = readFileSync('public/llms.txt', 'utf8')

/** Rupee-formatted price as the file writes it: 24000 → "₹24,000". */
const rupees = (value: number) => `₹${value.toLocaleString('en-IN')}`

describe('robots.txt', () => {
  it('names every bot it means to welcome, with the endpoint still withheld', () => {
    for (const bot of ['Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'PerplexityBot', 'ClaudeBot']) {
      expect(robots, `${bot} group is missing`).toMatch(new RegExp(`User-agent:\\s*${bot}\\b`))
    }
  })

  it('keeps /api/ out of every group it declares', () => {
    // A crawler that matches a named group ignores `*` entirely, so a single
    // `Disallow: /api/` under `*` would not apply to Googlebot. Each group is
    // checked rather than trusting the comment that explains this.
    // Groups are blank-line separated; the header comment block above the first
    // one is dropped by the `User-agent:` filter rather than by position.
    const groups = robots
      .split(/\n\s*\n/)
      .map((group) => group.trim())
      .filter((group) => /^User-agent:/m.test(group))
    const named = groups.filter((group) => !/^User-agent:\s*\*/m.test(group))
    expect(named.length).toBeGreaterThanOrEqual(6)
    for (const group of named) {
      expect(group, `a named group allows the API back in:\n${group}`).toMatch(/Disallow:\s*\/api\//)
    }
  })

  it('blocks nothing that should be indexed', () => {
    // The site is 14 public documents. A bare `Disallow: /` — the classic
    // copy-paste that de-indexes a whole domain — must never appear.
    const bare = robots
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => /^disallow:\s*\/?\s*$/i.test(line))
    expect(bare).toEqual([])
  })

  it('advertises the sitemap on the canonical host', () => {
    expect(robots).toContain(`Sitemap: ${SITE.url}/sitemap.xml`)
  })

})

describe('llms.txt', () => {
  it('is plain text with the single H1 the format expects', () => {
    const h1s = llms.split('\n').filter((line) => /^#\s/.test(line))
    expect(h1s).toHaveLength(1)
    expect(h1s[0]).toBe(`# ${SITE.name}`)
  })

  it('carries the contact facts verbatim from SITE', () => {
    expect(llms).toContain(SITE.url)
    expect(llms).toContain(SITE.email)
    expect(llms).toContain(SITE.phone)
    expect(llms).toContain(SITE.locality)
    expect(llms).toContain(SITE.postalCode)
    expect(llms).toContain(CONTACT.udyam)
    expect(llms).toContain(CONTACT.founded)
  })

  it('names every engagement, in the words the catalogue uses', () => {
    for (const service of SERVICES) {
      expect(llms, `${service.name} is missing from llms.txt`).toContain(service.name)
    }
  })

  it('quotes the prices and setup terms that PRICING publishes', () => {
    for (const plan of PRICING) {
      expect(llms, `${plan.name} is missing`).toContain(plan.name)
      expect(llms, `${plan.name} price disagrees with PRICING`).toContain(rupees(plan.inr))
      const setupAmount = /₹[\d,]+/.exec(plan.setup)?.[0]
      if (setupAmount) expect(llms, `${plan.name} setup disagrees with PRICING`).toContain(setupAmount)
      else expect(llms.toLowerCase(), `${plan.name} setup disagrees with PRICING`).toContain(plan.setup.toLowerCase())
    }
  })

  it('links only to documents this build serves', () => {
    const sitemap = readFileSync('public/sitemap.xml', 'utf8')
    const published = [...sitemap.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((match) => match[1]!)
    const linked = [...llms.matchAll(/\]\((https:\/\/[^)]+)\)/g)]
      .map((match) => match[1]!)
      .filter((url) => url.startsWith(SITE.url))

    expect(linked).toHaveLength(published.length)
    expect(new Set(linked)).toEqual(new Set(published))
    for (const url of linked) {
      expect(published, `${url} is linked but not in the sitemap`).toContain(url)
    }
  })

  it('ships no unverified marker, template token or retired address', () => {
    expect(llms).not.toContain('[UNVERIFIED]')
    expect(llms).not.toMatch(/\{\{[A-Z0-9_]+\}\}/)
    // Retired on purpose: the number is the published line.
    expect(llms).not.toContain('hello@kairven.com')
    expect(llms.toLowerCase()).not.toContain('lorem ipsum')
  })

  it('does not claim a profile it cannot point at', () => {
    for (const profile of SOCIALS) {
      expect(llms).toContain(profile)
    }
    if (!SOCIALS.length) {
      expect(llms).not.toMatch(/linkedin\.com|instagram\.com|twitter\.com|x\.com\//i)
    }
  })
})
