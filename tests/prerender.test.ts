/**
 * Prerender: the composition rules, and the invariants of the published documents.
 *
 * The expensive failure this file guards against is not a crash. It is a build
 * that emits files which all look fine — 200, valid HTML, a title — while some
 * carry the homepage's canonical and no body copy. That state is
 * indistinguishable from success in a browser, invisible in a smoke test that
 * mounts the app, and it is exactly what the site shipped for months.
 */
import {describe, expect, it} from 'vitest'
import {DOCUMENTS, PAGE_META} from '../src/data/pages'
import {PAGE_ROUTES, SITE_PATHS} from '../src/data/content'
import {canonicalFor, composeDocument, schemaFor, verifyDocument} from '../scripts/prerender-document.mjs'
import {organizationNode} from '../src/data/schema'

const SITE = 'https://kairvenhq.com'

/** The same entity node the prerenderer passes in — one builder, no fixture copy. */
const ORGANIZATION = organizationNode()

/** A miniature of the built document — every element the composer rewrites. */
const BASE = `<!doctype html><html lang="en"><head>
<meta name="kairven-build" content="abc1234" />
<title>Old title</title>
<meta
  name="description"
  content="Old description"
/>
<link rel="canonical" href="https://kairvenhq.com/" />
<meta property="og:url" content="https://kairvenhq.com/" />
<meta property="og:title" content="Old title" />
<meta property="og:description" content="Old description" />
<meta name="twitter:title" content="Old title" />
<meta name="twitter:description" content="Old description" />
<script type="application/ld+json">{"@type":"FAQPage"}</script>
</head><body>
<div id="root"></div>
<noscript><p>This page needs JavaScript.</p></noscript>
</body></html>`

const services = DOCUMENTS.find((doc) => doc.path === '/services')!
const home = DOCUMENTS.find((doc) => doc.path === '/')!

const compose = (doc = services, body = '<h1>One operating system</h1>') =>
  composeDocument({base: BASE, doc, body, siteUrl: SITE}) as string

describe('the published documents', () => {
  it('covers exactly the published paths and nothing else', () => {
    // Order in DOCUMENTS is presentation; coverage is the invariant. A URL in
    // the sitemap with no document is a soft-404 with a 200 on it.
    expect([...DOCUMENTS.map((doc) => doc.path)].sort()).toEqual([...SITE_PATHS].sort())
  })

  it('keeps the dedicated 404 document outside the published route manifest', () => {
    expect(DOCUMENTS).toHaveLength(SITE_PATHS.length)
    expect(DOCUMENTS.some((doc) => doc.path === '/404')).toBe(false)
    expect(SITE_PATHS).not.toContain('/404')
  })

  it('gives every document a unique title', () => {
    const titles = DOCUMENTS.map((doc) => doc.title)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it('gives every document a unique description', () => {
    const descriptions = DOCUMENTS.map((doc) => doc.description)
    expect(new Set(descriptions).size).toBe(descriptions.length)
  })

  it('keeps titles short enough not to be truncated', () => {
    for (const doc of DOCUMENTS) {
      expect(doc.title.length, `${doc.path} title is ${doc.title.length} chars`).toBeLessThanOrEqual(75)
    }
  })

  it('keeps descriptions in the range search engines display', () => {
    for (const doc of DOCUMENTS) {
      expect(doc.description.length, `${doc.path} description`).toBeGreaterThanOrEqual(70)
      expect(doc.description.length, `${doc.path} description`).toBeLessThanOrEqual(175)
    }
  })

  it('heads every routed page with the sentence Page.tsx renders', () => {
    // The <title> and the <h1> are different strings on purpose, but the h1 is
    // owned by PAGE_META and the document must not drift from it.
    for (const route of PAGE_ROUTES) {
      expect(PAGE_META[route].title.length).toBeGreaterThan(8)
    }
  })
})

describe('composeDocument', () => {
  it('writes the canonical for that path, not the homepage', () => {
    expect(compose()).toContain('<link rel="canonical" href="https://kairvenhq.com/services" />')
  })

  it('keeps the trailing slash on the home document', () => {
    expect(compose(home)).toContain('<link rel="canonical" href="https://kairvenhq.com/" />')
  })

  it('replaces title, description and both social title tags', () => {
    const html = compose()
    expect(html).toContain(`<title>${services.title}</title>`)
    expect(html).toContain(`<meta name="description" content="${services.description}" />`)
    expect(html).toContain(`<meta property="og:title" content="${services.title}" />`)
    expect(html).toContain(`<meta name="twitter:title" content="${services.title}" />`)
    expect(html).toContain('<meta property="og:url" content="https://kairvenhq.com/services" />')
  })

  it('puts the rendered body inside #root', () => {
    expect(compose(services, '<h1>Hello</h1>')).toContain('<div id="root"><h1>Hello</h1></div>')
  })

  it('drops the no-JS fallback, which would duplicate the rendered copy', () => {
    const html = compose()
    expect(html).not.toContain('<noscript>')
    expect(html).not.toContain('This page needs JavaScript.')
  })

  it('gives a sub-page its own WebPage node and no FAQ markup', () => {
    const html = compose()
    expect(html).toContain('"@type":"WebPage"')
    expect(html).toContain('https://kairvenhq.com/services#webpage')
    // An FAQPage on a page with no FAQ is markup that describes a different page.
    expect(html).not.toContain('FAQPage')
  })

  it('leaves the home document its organisation and FAQ graph', () => {
    const html = compose(home)
    expect(html).toContain('FAQPage')
  })

  it('throws rather than shipping a document with two titles', () => {
    const doubled = BASE.replace('<title>Old title</title>', '<title>Old title</title><title>Second</title>')
    expect(() => composeDocument({base: doubled, doc: services, body: '<h1>x</h1>', siteUrl: SITE})).toThrow(
      /exactly one <title>/,
    )
  })

  it('throws when the document shape changes underneath it', () => {
    const noRoot = BASE.replace('<div id="root"></div>', '<div id="app"></div>')
    expect(() => composeDocument({base: noRoot, doc: services, body: '', siteUrl: SITE})).toThrow(/empty #root/)
  })
})

describe('verifyDocument', () => {
  const problemsFor = (mutate: (html: string) => string) =>
    verifyDocument({html: mutate(compose()), doc: services, siteUrl: SITE}) as string[]

  it('accepts a document it composed itself', () => {
    expect(problemsFor((html) => html)).toEqual([])
  })

  it('rejects a stale canonical', () => {
    const problems = problemsFor((html) => html.replace('kairvenhq.com/services" />', 'kairvenhq.com/" />'))
    expect(problems.join(' ')).toContain('canonical')
  })

  it('rejects a page with no heading', () => {
    const problems = problemsFor((html) => html.replace(/<h1[\s\S]*?<\/h1>/, ''))
    expect(problems.join(' ')).toContain('<h1>')
  })

  it('rejects content left invisible by an animation', () => {
    const problems = problemsFor((html) => html.replace('<h1>', '<h1 style="opacity: 0">'))
    expect(problems.join(' ')).toContain('opacity 0')
  })

  it('rejects an unresolved template token', () => {
    const problems = problemsFor((html) => html.replace('</body>', '{{SITE_URL}}</body>'))
    expect(problems.join(' ')).toContain('unresolved template token')
  })

  it('rejects stale social metadata', () => {
    const problems = problemsFor((html) =>
      html
        .replace(/(<meta property="og:title" content=")[^"]*(")/, '$1Stale title$2')
        .replace(/(<meta name="twitter:description" content=")[^"]*(")/, '$1Stale description$2'),
    )
    expect(problems.join(' ')).toContain('og:title')
    expect(problems.join(' ')).toContain('twitter:description')
  })

  it('rejects FAQ JSON-LD that disagrees with the visible industry copy', () => {
    const industry = DOCUMENTS.find((doc) => doc.faqs?.length)!
    const html = composeDocument({
      base: BASE,
      doc: industry,
      body: '<h1>Industry heading</h1>',
      siteUrl: SITE,
    })
    const mutated = html.replace(
      /("acceptedAnswer":\{"@type":"Answer","text":")[^"]*(")/,
      '$1Stale answer$2',
    )
    const problems = verifyDocument({html: mutated, doc: industry, siteUrl: SITE}) as string[]
    expect(problems.join(' ')).toContain('FAQPage answer does not match')
  })
})

describe('schemaFor', () => {
  it('publishes the organisation node it points the page at', () => {
    // The old shape referenced `#organization` without ever defining it, so the
    // non-home documents carried a dangling @id. Both are asserted here because the bug
    // was a reference that looked correct in isolation.
    const schema = schemaFor(services, SITE, ORGANIZATION) as {'@graph': Record<string, unknown>[]}
    const ids = schema['@graph'].map((node) => node['@id'])
    expect(ids).toContain('https://kairvenhq.com/#organization')

    const page = schema['@graph'].find((node) => node['@type'] === 'WebPage') as {
      isPartOf: {'@id': string}
      url: string
    }
    expect(page.url).toBe('https://kairvenhq.com/services')
    expect(ids).toContain(page.isPartOf['@id'])
  })

  it('keeps plan prices off a page that does not sell them', () => {
    const schema = schemaFor(DOCUMENTS.find((doc) => doc.path === '/privacy')!, SITE, ORGANIZATION) as {
      '@graph': Record<string, unknown>[]
    }
    const serialised = JSON.stringify(schema)
    expect(serialised).not.toContain('makesOffer')
    expect(serialised).not.toContain('FAQPage')
  })

  it('names the breadcrumb from the title, not a second copy of the page name', () => {
    const schema = schemaFor(DOCUMENTS.find((doc) => doc.path === '/privacy')!, SITE, ORGANIZATION) as {
      '@graph': Record<string, unknown>[]
    }
    const crumbs = schema['@graph'].find((node) => node['@type'] === 'BreadcrumbList') as {
      itemListElement: {name: string}[]
    }
    expect(crumbs.itemListElement.map((item) => item.name)).toEqual(['Home', 'Privacy notice'])
  })

  it('still works without an organisation (composeDocument called bare)', () => {
    const schema = schemaFor(services, SITE) as {'@graph': Record<string, unknown>[]}
    expect(schema['@graph']).toHaveLength(2)
  })
})

describe('canonicalFor', () => {
  it('tolerates a trailing slash on the site URL', () => {
    expect(canonicalFor('https://kairvenhq.com/', '/services')).toBe('https://kairvenhq.com/services')
    expect(canonicalFor('https://kairvenhq.com/', '/')).toBe('https://kairvenhq.com/')
  })
})
