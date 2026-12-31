import {describe, expect, it} from 'vitest'
import {
  assertRelease,
  checkNotFoundDocument,
  findUnresolvedTokens,
  readLinkHref,
  readMetaContent,
  readSitemapLocs,
} from '../scripts/release-contract.mjs'

const SITE = 'https://kairvenhq.com'

/** A build that satisfies every check — each test breaks exactly one thing. */
type Build = {
  html: string
  sitemap: string
  robots: string
  siteUrl: string
  productionUrl?: string
  documents?: {path: string; html: string}[]
}

function goodBuild(overrides: Partial<Build> = {}) {
  return {
    html:
      '<!doctype html><html><head>' +
      '<meta name="kairven-build" content="1310ca6" />' +
      `<link rel="canonical" href="${SITE}/" />` +
      `<meta property="og:url" content="${SITE}/" />` +
      '</head><body></body></html>',
    sitemap:
      '<?xml version="1.0"?><urlset>' +
      `<url><loc>${SITE}/</loc></url>` +
      `<url><loc>${SITE}/services</loc></url>` +
      `<url><loc>${SITE}/work</loc></url>` +
      '</urlset>',
    robots: `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`,
    siteUrl: SITE,
    ...overrides,
  }
}

type Result = ReturnType<typeof assertRelease>
const failed = (result: Result) => result.checks.filter((check) => !check.ok)
const labels = (result: Result) => failed(result).map((check) => check.label)

describe('release contract', () => {
  it('passes a consistent build', () => {
    const result = assertRelease(goodBuild())
    expect(failed(result)).toEqual([])
    expect(result.ok).toBe(true)
  })

  it('reads a canonical link whatever order the attributes are in', () => {
    expect(readLinkHref('<link href="https://a.test/" rel="canonical">', 'canonical')).toBe('https://a.test/')
    expect(readLinkHref('<link rel="canonical" href="https://a.test/">', 'canonical')).toBe('https://a.test/')
    expect(readLinkHref('<link rel="preload" href="https://a.test/f.woff2">', 'canonical')).toBe('')
  })

  it('reads meta content by property or name, case-insensitively', () => {
    expect(readMetaContent('<meta property="og:url" content="https://a.test/">', 'og:url')).toBe('https://a.test/')
    expect(readMetaContent("<meta name='og:url' content='https://b.test/'>", 'og:url')).toBe('https://b.test/')
    expect(readMetaContent('<meta name="description" content="x">', 'og:url')).toBe('')
  })

  it('lists sitemap locations in order', () => {
    expect(readSitemapLocs('<urlset><url><loc> https://a.test/ </loc></url><url><loc>https://a.test/x</loc></url></urlset>'))
      .toEqual(['https://a.test/', 'https://a.test/x'])
  })

  it('finds leftover template tokens', () => {
    expect(findUnresolvedTokens('<p>{{SITE_EMAIL}}</p><p>{{SITE_URL}}</p><p>{{SITE_EMAIL}}</p>')).toEqual([
      '{{SITE_EMAIL}}',
      '{{SITE_URL}}',
    ])
    expect(findUnresolvedTokens('<p>sameer@kairvenhq.com</p>')).toEqual([])
  })

  it('refuses a document that still contains tokens', () => {
    const result = assertRelease(goodBuild({html: goodBuild().html.replace('</body>', '<p>{{SITE_PHONE}}</p></body>')}))
    expect(labels(result)).toEqual(['no unresolved template tokens'])
  })

  /**
   * The failure this whole file exists for: an older branch, built and deployed
   * by a Pages project whose production branch was never updated. The build is
   * internally consistent — canonical, og:url, sitemap and robots all agree —
   * so only the external anchor catches it.
   */
  it('refuses a build that addresses a different domain than the one it is deployed to', () => {
    const old = 'https://kairven.com'
    const result = assertRelease(
      goodBuild({
        html: goodBuild().html.split(SITE).join(old),
        sitemap: goodBuild().sitemap.split(SITE).join(old),
        robots: goodBuild().robots.split(SITE).join(old),
        siteUrl: old,
        productionUrl: SITE,
      }),
    )
    expect(result.ok).toBe(false)
    expect(labels(result)).toEqual(['build addresses the domain it is being served from'])
    expect(failed(result)[0].detail).toContain('build targets kairven.com but is being deployed to kairvenhq.com')
  })

  it('treats a trailing slash as identical', () => {
    const result = assertRelease(goodBuild({productionUrl: `${SITE}/`}))
    expect(result.ok).toBe(true)
  })

  it('skips the domain guard when no production URL is supplied', () => {
    const result = assertRelease(goodBuild({siteUrl: 'https://kairven.com'}))
    expect(failed(result).map((c) => c.label)).not.toContain('build addresses the domain it is being served from')
  })

  it('fails when canonical and og:url disagree', () => {
    const result = assertRelease(goodBuild({html: goodBuild().html.replace(`<meta property="og:url" content="${SITE}/"`, `<meta property="og:url" content="${SITE}/services"`)}))
    expect(labels(result)).toEqual(['og:url agrees with canonical'])
  })

  it('fails when the sitemap names another host', () => {
    const result = assertRelease(
      goodBuild({sitemap: goodBuild().sitemap.replace(`<loc>${SITE}/services</loc>`, '<loc>https://kairven.com/services</loc>')}),
    )
    expect(labels(result)).toEqual(['every sitemap entry is on that domain'])
  })

  it('fails when the sitemap lists a URL twice', () => {
    const result = assertRelease(
      goodBuild({sitemap: goodBuild().sitemap.replace('</urlset>', `<url><loc>${SITE}/work</loc></url></urlset>`)}),
    )
    expect(labels(result)).toEqual(['sitemap has no duplicate entries'])
  })

  it('fails when robots advertises an old sitemap', () => {
    const result = assertRelease(goodBuild({robots: 'User-agent: *\nSitemap: https://kairven.com/sitemap.xml\n'}))
    expect(labels(result)).toEqual(['robots.txt advertises the same sitemap'])
  })

  it('fails on an empty sitemap', () => {
    const result = assertRelease(goodBuild({sitemap: '<urlset></urlset>'}))
    expect(labels(result)).toEqual(['sitemap is populated'])
  })

  it('fails when a build that is going somewhere cannot name its commit', () => {
    const result = assertRelease({
      ...goodBuild({html: goodBuild().html.replace('content="1310ca6"', 'content="dev"')}),
      expectedSha: '1310ca6',
    })
    // Both fail, and both should: the document cannot be verified, and it
    // certainly is not the commit being deployed.
    expect(labels(result)).toEqual(['build carries a real commit stamp', 'build is the commit being deployed'])
  })

  it('tolerates a dev stamp on a local build', () => {
    // `npm run verify` on a laptop has no commit to name; that must not fail.
    const result = assertRelease(goodBuild({html: goodBuild().html.replace('content="1310ca6"', 'content="dev"')}))
    expect(result.ok).toBe(true)
    expect(result.checks.find((check) => check.label === 'build carries a real commit stamp')?.detail).toContain(
      'local build, not a release',
    )
  })

  it('fails when dist is from a different commit than the one being deployed', () => {
    const result = assertRelease({...goodBuild(), expectedSha: 'deadbeef'})
    expect(labels(result)).toEqual(['build is the commit being deployed'])
    expect(failed(result)[0].detail).toBe('stamp 1310ca6 vs commit deadbee')
  })
})

describe('the dedicated 404 document', () => {
  const errorDocument =
    '<!doctype html><html><head><meta name="robots" content="noindex, follow"></head><body><h1>Not found</h1></body></html>'

  it('accepts a useful noindex error page without a canonical', () => {
    expect(checkNotFoundDocument(errorDocument).ok).toBe(true)
  })

  it('fails when the error document is missing', () => {
    expect(checkNotFoundDocument('').ok).toBe(false)
  })

  it('fails when the error page is indexable or claims a route canonical', () => {
    expect(checkNotFoundDocument(errorDocument.replace('noindex, follow', 'index, follow')).ok).toBe(false)
    expect(
      checkNotFoundDocument(
        errorDocument.replace('</head>', '<link rel="canonical" href="https://kairvenhq.com/"></head>'),
      ).ok,
    ).toBe(false)
  })
})

/** One document per URL in `goodBuild().sitemap`, each self-canonical. */
function documents(overrides: Record<string, string> = {}) {
  return ['/', '/services', '/work'].map((path) => ({
    path,
    html:
      overrides[path] ??
      goodBuild()
        .html.replace(`<link rel="canonical" href="${SITE}/" />`, `<link rel="canonical" href="${SITE}${path === '/' ? '/' : path}" />`)
        .replace('<body>', '<body><h1>A real heading</h1>'),
  }))
}

describe('release contract · prerendered documents', () => {
  it('passes when every published URL has its own self-canonical document', () => {
    const result = assertRelease({...goodBuild(), documents: documents()})
    expect(failed(result)).toEqual([])
  })

  it('fails when a URL in the sitemap has no document', () => {
    const result = assertRelease({
      ...goodBuild(),
      documents: documents({ '/work': '' }),
    })
    expect(labels(result)).toContain('every published URL has its own document')
  })

  it('fails when a document still claims the homepage as its canonical', () => {
    const result = assertRelease({
      ...goodBuild(),
      documents: documents({
        '/services': goodBuild().html.replace('<body>', '<body><h1>Services</h1>'),
      }),
    })
    expect(labels(result)).toContain('each document names its own canonical')
  })

  it('fails when a document has no heading in its markup', () => {
    const result = assertRelease({
      ...goodBuild(),
      documents: documents({
        '/services': goodBuild().html.replace(`<link rel="canonical" href="${SITE}/" />`, `<link rel="canonical" href="${SITE}/services" />`),
      }),
    })
    expect(labels(result)).toContain('each document has an h1 in its markup')
  })

  it('skips the document checks for an unprerendered build', () => {
    // Nothing here asserts that a build *must* be prerendered — that is the
    // build script's job. This guards against a green result while documents
    // are silently absent.
    const result = assertRelease(goodBuild())
    expect(failed(result)).toEqual([])
  })
})
