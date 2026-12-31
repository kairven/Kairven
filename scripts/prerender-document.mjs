/**
 * Prerender — the pure half. `scripts/prerender.mjs` is the jsdom wrapper.
 *
 * WHAT THIS FIXES
 *
 * Before per-route prerendering, every published route returned the *same*
 * document: the same `<title>`, the same canonical, the same meta description,
 * and an empty `<div id="root">` that only filled in after JavaScript ran. A
 * crawler sees a blank page; an answer engine, which almost never executes
 * JavaScript, sees a blank page and has nothing to cite. Each route now gets its
 * own document instead.
 *
 * So each route gets its own file: real markup, its own title, its own
 * description, its own canonical, and a `WebPage` node that says which page in
 * the site this is and where it sits. Home keeps the organisation / FAQ / offer
 * graph the build already generates — that belongs once, on the page that
 * actually makes those claims.
 *
 * WHY REGEX RATHER THAN A PARSER
 *
 * The input is our own `dist/index.html`: one build, one shape, asserted below.
 * Every substitution throws if its target is not found exactly once, so a change
 * to the document that this file does not know about fails the build instead of
 * shipping a page with two `<title>` tags. The alternative — parse, mutate,
 * serialise — silently normalises the document and makes "what changed?" a diff
 * of the whole file.
 */

/** Attribute-safe text. These values are ours, but one stray quote breaks a page. */
const escapeAttr = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')

const escapeRe = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Absolute URL for a document path. `/` keeps its trailing slash. */
export function canonicalFor(siteUrl, path) {
  const base = String(siteUrl).replace(/\/+$/, '')
  return path === '/' ? `${base}/` : `${base}${path}`
}

/** Count non-overlapping matches — used to assert there is exactly one. */
const count = (haystack, needle) => haystack.split(needle).length - 1

function replaceOnce(html, pattern, replacement, label) {
  const matches = [...html.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g'))]
  if (matches.length !== 1) {
    throw new Error(
      `prerender: expected exactly one ${label} in dist/index.html, found ${matches.length}. ` +
        'The document shape changed; update scripts/prerender-document.mjs.',
    )
  }
  return html.replace(pattern, replacement)
}

/** Rewrite a `<meta>` by its property/name, preserving which attribute was used. */
export function setMeta(html, key, content, {optional = false} = {}) {
  const pattern = new RegExp(`<meta\\b[^>]*?(?:property|name)\\s*=\\s*["']${escapeRe(key)}["'][^>]*>`, 'i')
  const match = pattern.exec(html)
  if (!match) {
    if (optional) return html
    throw new Error(`prerender: <meta ${key}> not found in dist/index.html`)
  }
  const attribute = /\bproperty\s*=/i.test(match[0]) ? 'property' : 'name'
  return html.slice(0, match.index) + `<meta ${attribute}="${key}" content="${escapeAttr(content)}" />` + html.slice(match.index + match[0].length)
}

/** Rewrite a `<link rel>`. */
export function setLink(html, rel, href) {
  const pattern = new RegExp(`<link\\b[^>]*rel\\s*=\\s*["']${escapeRe(rel)}["'][^>]*>`, 'i')
  const match = pattern.exec(html)
  if (!match) throw new Error(`prerender: <link rel="${rel}"> not found in dist/index.html`)
  return html.slice(0, match.index) + `<link rel="${rel}" href="${escapeAttr(href)}" />` + html.slice(match.index + match[0].length)
}

/** Short human name for a document, from its title: "Privacy notice | Kairven". */
export function nameOf(doc) {
  return doc.title.split(/\s+[—|·]\s+/)[0].trim()
}

/**
 * The structured data for a non-home document.
 *
 * `WebPage` says which page this is and where it sits; the breadcrumb says how a
 * reader arrived. The organisation node is passed in rather than re-written here,
 * because the previous version referenced `${siteUrl}/#organization` without ever
 * publishing it: the non-home documents carried a dangling `@id`, so a crawler that
 * landed on /services directly had a page and no entity to attach it to.
 *
 * What is still withheld per page: FAQ markup on pages with no FAQ, and Offer
 * prices on pages that do not sell the plan. Both are statements about the page
 * that would be false on it.
 *
 * @param {{path: string, title: string, description: string, faqs?: readonly {q: string, a: string}[]}} doc
 * @param {string} siteUrl
 * @param {Record<string, unknown>} [organization] Shared entity node
 * @returns {Record<string, unknown>}
 */
export function schemaFor(doc, siteUrl, organization) {
  const base = String(siteUrl).replace(/\/+$/, '')
  const url = canonicalFor(siteUrl, doc.path)

  const graph = []
  if (organization) graph.push(organization)
  // Nested routes get a middle crumb. `/industries/<slug>` is two levels deep and
  // a Home > page breadcrumb would claim the page hangs directly off the root,
  // which is a different URL than the one the footer links to.
  const nested = doc.path.startsWith('/industries/')
  const crumbs = [
    {'@type': 'ListItem', position: 1, name: 'Home', item: `${base}/`},
    ...(nested
      ? [{'@type': 'ListItem', position: 2, name: 'Industries', item: `${base}/industries`}]
      : []),
    {
      '@type': 'ListItem',
      position: nested ? 3 : 2,
      name: nameOf(doc),
      item: url,
    },
  ]

  graph.push(
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: doc.title,
      description: doc.description,
      inLanguage: 'en-IN',
      isPartOf: {'@id': `${base}/#organization`},
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: crumbs,
    },
  )

  // The FAQ node is built from the same objects the component renders, so a
  // question cannot exist in the markup and not on the page. Pages with no
  // visible FAQ get no FAQPage — an empty or invented one is a markup lie.
  if (Array.isArray(doc.faqs) && doc.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      url,
      inLanguage: 'en-IN',
      isPartOf: {'@id': `${url}#webpage`},
      mainEntity: doc.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {'@type': 'Answer', text: faq.a},
      })),
    })
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  }
}

/**
 * Compose one route's document.
 *
 * @param {object} input
 * @param {string} input.base    Built `dist/index.html`
 * @param {{path: string, title: string, description: string}} input.doc
 * @param {string} input.body    Prerendered `#root` markup for this route
 * @param {string} input.siteUrl `SITE.url`
 * @param {object} [input.organization] Entity node shared with the homepage
 * @returns {string}
 */
export function composeDocument({base, doc, body, siteUrl, organization}) {
  const url = canonicalFor(siteUrl, doc.path)
  let html = base

  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(doc.title)}</title>`, '<title>')
  html = setMeta(html, 'description', doc.description)
  html = setLink(html, 'canonical', url)
  html = setMeta(html, 'og:url', url)
  html = setMeta(html, 'og:title', doc.title)
  html = setMeta(html, 'og:description', doc.description)
  html = setMeta(html, 'twitter:title', doc.title)
  html = setMeta(html, 'twitter:description', doc.description)

  html = replaceOnce(html, /<div id="root"><\/div>/, `<div id="root">${body}</div>`, 'empty #root')

  // The <noscript> fallback said "this page needs JavaScript" — true when it was
  // written, false now, and on a sub-page it showed homepage copy under a
  // /pricing title. It is also the same words as the prerendered markup, and
  // duplicate body copy is exactly what this site must not ship.
  html = replaceOnce(html, /<noscript>[\s\S]*?<\/noscript>\n?/, '', '<noscript> fallback')

  if (doc.path !== '/') {
    // Home keeps the generated organisation / FAQ / offer graph. Every other page
    // replaces it with its own WebPage + breadcrumb, plus the *identity* half of
    // the organisation node — name, address, phone, catalogue — which is true on
    // every route. The prices stay on the homepage: an Offer for a plan the page
    // does not sell is a statement about the page that is false.
    const schema = JSON.stringify(schemaFor(doc, siteUrl, organization)).replace(/</g, '\\u003c')
    html = replaceOnce(
      html,
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
      `<script type="application/ld+json">${schema}</script>`,
      'JSON-LD block',
    )
  }

  return html
}

/**
 * Facts every composed document must satisfy.
 *
 * Returns problems rather than throwing so the build can report all of them at
 * once — a failing build that names one issue per run is a slow way to find out
 * you forgot the canonical on a published page.
 */
export function verifyDocument({html, doc, siteUrl}) {
  const problems = []
  const url = canonicalFor(siteUrl, doc.path)
  const metaContent = (key) => {
    const pattern = new RegExp(
      `<meta\\b[^>]*?(?:property|name)\\s*=\\s*["']${escapeRe(key)}["'][^>]*>`,
      'i',
    )
    const tag = pattern.exec(html)?.[0] ?? ''
    return /content\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1] ?? ''
  }

  const titles = [...html.matchAll(/<title>([\s\S]*?)<\/title>/gi)].map((m) => m[1])
  if (titles.length !== 1) problems.push(`${doc.path}: ${titles.length} <title> elements`)
  else if (titles[0] !== escapeAttr(doc.title)) problems.push(`${doc.path}: title is ${JSON.stringify(titles[0])}`)

  const canonical = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1]
  if (canonical !== url) problems.push(`${doc.path}: canonical ${canonical ?? '(none)'}, expected ${url}`)

  const ogUrl = /<meta property="og:url" content="([^"]*)"/.exec(html)?.[1]
  if (ogUrl !== url) problems.push(`${doc.path}: og:url ${ogUrl ?? '(none)'}, expected ${url}`)

  const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1]
  if (description !== escapeAttr(doc.description)) problems.push(`${doc.path}: description not applied`)

  for (const [key, expected] of [
    ['og:title', doc.title],
    ['og:description', doc.description],
    ['twitter:title', doc.title],
    ['twitter:description', doc.description],
  ]) {
    if (metaContent(key) !== escapeAttr(expected)) {
      problems.push(`${doc.path}: ${key} does not match the document metadata`)
    }
  }

  if (/\{\{[A-Z0-9_]+\}\}/.test(html)) problems.push(`${doc.path}: unresolved template token`)
  if (count(html, 'application/ld+json') !== 1) problems.push(`${doc.path}: expected exactly one JSON-LD block`)
  if (/<noscript>/.test(html)) problems.push(`${doc.path}: noscript fallback survived`)

  const jsonLd = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i.exec(html)?.[1]
  let graph = []
  if (jsonLd) {
    try {
      const parsed = JSON.parse(jsonLd)
      graph = Array.isArray(parsed?.['@graph']) ? parsed['@graph'] : [parsed]
    } catch {
      problems.push(`${doc.path}: JSON-LD is not valid JSON`)
    }
  }

  if (doc.path !== '/') {
    const webPage = graph.find((node) => node?.['@type'] === 'WebPage')
    if (!webPage) problems.push(`${doc.path}: missing WebPage JSON-LD`)
    else {
      if (webPage.url !== url) problems.push(`${doc.path}: WebPage url does not match canonical`)
      if (webPage.name !== doc.title) problems.push(`${doc.path}: WebPage name does not match title`)
      if (webPage.description !== doc.description) {
        problems.push(`${doc.path}: WebPage description does not match metadata`)
      }
    }
  }

  if (doc.faqs?.length) {
    const faq = graph.find((node) => node?.['@type'] === 'FAQPage')
    const entities = faq?.mainEntity
    if (!Array.isArray(entities) || entities.length !== doc.faqs.length) {
      problems.push(`${doc.path}: FAQPage does not match the visible questions`)
    } else if (doc.faqs.some((faqItem, index) => {
      const entity = entities[index]
      return entity?.name !== faqItem.q || entity?.acceptedAnswer?.text !== faqItem.a
    })) {
      problems.push(`${doc.path}: FAQPage answer does not match the visible copy`)
    }
  } else if (doc.path !== '/' && graph.some((node) => node?.['@type'] === 'FAQPage')) {
    problems.push(`${doc.path}: FAQPage exists without visible FAQs`)
  }

  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)]
  if (h1s.length !== 1) problems.push(`${doc.path}: ${h1s.length} <h1> elements, expected 1`)
  else if (h1s[0][1].replace(/<[^>]*>/g, '').trim().length < 8) problems.push(`${doc.path}: <h1> is empty`)

  // The failure this catches is the expensive one: an animated hero shipped at
  // opacity 0, so the page is "there" for a crawler and blank for a reader.
  if (/style="[^"]*opacity:\s*0/i.test(html)) problems.push(`${doc.path}: elements left at opacity 0`)

  return problems
}
