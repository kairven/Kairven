/**
 * index.html is the one file the React tree cannot own.
 *
 * Everything outside the app — the noscript fallback, the canonical URL, the
 * `og:*` tags, the build stamp — is rendered from tokens. These tests exist
 * because the failure mode is invisible: a stale email in a `<noscript>` block
 * looks like nothing at all until someone without JavaScript tries to hire you.
 */

import {readFileSync} from 'node:fs'
import {describe, expect, it} from 'vitest'
import {HTML_TOKENS, buildStamp, renderHtmlTokens, resolveBuildSha} from '../vite.html-plugin'
import {SITE} from '../src/data/content'

const template = readFileSync('index.html', 'utf8')
const KNOWN = new Set([...Object.keys(HTML_TOKENS), 'BUILD_SHA'])

describe('the token contract', () => {
  it('uses only tokens the plugin knows', () => {
    const used = [...template.matchAll(/\{\{([A-Z0-9_]+)\}\}/g)].map((m) => m[1])
    expect(used.length).toBeGreaterThan(0)
    expect(used.filter((token) => !KNOWN.has(token!))).toEqual([])
  })

  it('keeps no contact literal in the source document', () => {
    expect(template).not.toContain(SITE.email)
    expect(template).not.toContain(SITE.phone)
    expect(template).not.toContain('7398948772')
    expect(template).not.toContain('https://kairvenhq.com')
  })

  it('throws on an unknown token instead of shipping it', () => {
    expect(() => renderHtmlTokens('<p>{{NOT_A_TOKEN}}</p>')).toThrow(/not a known token/)
  })
})

describe('rendering', () => {
  const rendered = renderHtmlTokens(template, {buildSha: '2f649afbd7edb11821d0658fd5e9cbc674addbc0'})

  it('leaves no token behind', () => {
    expect(rendered).not.toMatch(/\{\{[A-Z0-9_]+\}\}/)
  })

  it('puts the real contact identity in the fallback', () => {
    expect(rendered).toContain(`mailto:${SITE.email}`)
    expect(rendered).toContain(`tel:+917398948772`)
    expect(rendered).toContain('https://wa.me/917398948772')
    expect(rendered).toContain('>sameer@kairvenhq.com<')
  })

  it('derives the canonical and social URLs from SITE.url', () => {
    expect(rendered).toContain('<link rel="canonical" href="https://kairvenhq.com/" />')
    expect(rendered).toContain('content="https://kairvenhq.com/og-image.jpg"')
    expect(rendered).toContain('property="og:url" content="https://kairvenhq.com/"')
  })

  it('stamps the short commit SHA', () => {
    expect(rendered).toContain('<meta name="kairven-build" content="2f649af" />')
  })

  it('falls back to dev when no SHA is provided', () => {
    expect(renderHtmlTokens('<meta name="kairven-build" content="{{BUILD_SHA}}" />')).toContain(
      'content="dev"',
    )
  })
  /**
   * Three build environments, three variable names. A build that cannot name
   * its own commit is unverifiable after upload: the production verifier would
   * compare the live stamp against `dev` and fail a deploy that worked.
   */
  describe('resolveBuildSha', () => {
    it('prefers our own variable, then Cloudflare Pages, then Actions', () => {
      expect(resolveBuildSha({KAIRVEN_BUILD_SHA: 'aaa', CF_PAGES_COMMIT_SHA: 'bbb', GITHUB_SHA: 'ccc'})).toBe('aaa')
      expect(resolveBuildSha({CF_PAGES_COMMIT_SHA: 'bbb', GITHUB_SHA: 'ccc'})).toBe('bbb')
      expect(resolveBuildSha({GITHUB_SHA: 'ccc'})).toBe('ccc')
    })

    it('returns undefined when the environment says nothing', () => {
      expect(resolveBuildSha({})).toBeUndefined()
    })
  })

})

describe('buildStamp', () => {
  it('shortens a full SHA to seven characters', () => {
    expect(buildStamp('2f649afbd7edb11821d0658fd5e9cbc674addbc0')).toBe('2f649af')
  })

  it('tolerates an empty or whitespace value', () => {
    expect(buildStamp(undefined)).toBe('dev')
    expect(buildStamp('   ')).toBe('dev')
  })
})
