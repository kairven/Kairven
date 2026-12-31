/**
 * Release contract — the pure half of `assert-release.mjs`.
 *
 * The deploy that must never happen is the one that republishes the *old* site
 * on the *new* domain. That is not hypothetical: this repository spent a phase
 * pointing at `kairven.com` (a domain that resolves to nothing) while the
 * business actually lives on `kairvenhq.com`, and Cloudflare Pages will happily
 * publish whichever branch you nominate as production. If that branch is an
 * older one, the upload reports success and the site silently drops seven
 * indexed URLs and repoints every canonical at a dead host.
 *
 * So before anything is uploaded, the *built output* has to satisfy the contract
 * of the domain it will be served from:
 *
 *   canonical · og:url · every sitemap <loc> · robots Sitemap: line
 *
 * must all name the same host, that host must be the one we are deploying to,
 * and the document must carry a real commit stamp rather than `dev`.
 *
 * Pure by design — no I/O, no environment reads — so every branch is unit
 * tested. `scripts/assert-release.mjs` is the twelve-line CLI wrapper.
 */

/** `<link rel="canonical" href="…">` → href. Attribute order is not assumed. */
export function readLinkHref(html, rel) {
  for (const tag of (html ?? '').match(/<link\b[^>]*>/gi) ?? []) {
    const relAttr = /rel\s*=\s*["']([^"']*)["']/i.exec(tag)
    if (!relAttr || relAttr[1].trim().toLowerCase() !== rel.toLowerCase()) continue
    const href = /href\s*=\s*["']([^"']*)["']/i.exec(tag)
    if (href) return href[1].trim()
  }
  return ''
}

/** `<meta property="og:url" content="…">` → content. */
export function readMetaContent(html, key) {
  for (const tag of (html ?? '').match(/<meta\b[^>]*>/gi) ?? []) {
    const attr = /(?:property|name)\s*=\s*["']([^"']*)["']/i.exec(tag)
    if (!attr || attr[1].trim().toLowerCase() !== key.toLowerCase()) continue
    const content = /content\s*=\s*["']([^"']*)["']/i.exec(tag)
    if (content) return content[1].trim()
  }
  return ''
}

/**
 * The error document is deliberately not a published route: it must be a real,
 * useful 404 body, must not be indexed, and must not claim a canonical URL.
 */
export function checkNotFoundDocument(html) {
  const robots = readMetaContent(html, 'robots').toLowerCase()
  const hasHeading = /<h1\b[^>]*>[\s\S]*?<\/h1>/i.test(html ?? '')
  const canonical = readLinkHref(html, 'canonical')
  const noindex = robots.split(/[,\s]+/).includes('noindex')
  const ok = Boolean(html) && hasHeading && noindex && !canonical
  return {
    label: '404.html is a noindex error document',
    ok,
    detail: ok
      ? 'real H1, noindex, no canonical; excluded from the 14-route manifest'
      : !html
        ? 'dist/404.html is missing'
        : !hasHeading || !noindex || canonical
          ? 'expected an H1, noindex robots meta, and no canonical'
          : 'empty error document',
  }
}

/** Every `<loc>` in a sitemap, in document order. */
export function readSitemapLocs(xml) {
  return [...String(xml ?? '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].trim())
}

/** Tokens the HTML plugin failed to replace — these leak straight to users. */
export function findUnresolvedTokens(html) {
  return [...new Set([...String(html ?? '').matchAll(/\{\{[A-Z0-9_]+\}\}/g)].map((m) => m[0]))]
}

/** Trailing slash stripped, so `https://x.com` and `https://x.com/` agree. */
const bare = (url) => String(url ?? '').trim().replace(/\/+$/, '')

function hostOf(url) {
  try {
    return new URL(bare(url)).host.toLowerCase()
  } catch {
    return ''
  }
}

/**
 * @param {object} input
 * @param {string} input.html            Built `dist/index.html`
 * @param {string} input.sitemap         Built `dist/sitemap.xml`
 * @param {string} input.robots          Built `dist/robots.txt`
 * @param {string} input.siteUrl         `SITE.url` — the domain the build claims
 * @param {string} [input.productionUrl] The domain this artefact will be served from
 * @param {string} [input.expectedSha]   Commit being deployed
 * @param {{path: string, html: string}[]} [input.documents] One entry per published URL
 * @returns {{ok: boolean, checks: {label: string, ok: boolean, detail: string}[]}}
 */
/** Absolute canonical for a path: `/` keeps its slash, everything else does not. */
export function canonicalForPath(site, path) {
  const base = bare(site)
  return path === '/' ? `${base}/` : `${base}${path}`
}

export function assertRelease({
  html,
  sitemap,
  robots,
  siteUrl,
  productionUrl = '',
  expectedSha = '',
  documents = [],
}) {
  const checks = []
  const check = (label, ok, detail) => checks.push({label, ok: Boolean(ok), detail})

  const site = bare(siteUrl)
  const canonical = readLinkHref(html, 'canonical')
  const ogUrl = readMetaContent(html, 'og:url')
  const stamp = readMetaContent(html, 'kairven-build')
  const locs = readSitemapLocs(sitemap)

  const tokens = findUnresolvedTokens(html)
  check(
    'no unresolved template tokens',
    tokens.length === 0,
    tokens.length === 0 ? 'every {{TOKEN}} was substituted' : `left in the document: ${tokens.join(', ')}`,
  )

  check(
    'build claims a domain',
    Boolean(hostOf(site)),
    hostOf(site) ? `SITE.url = ${site}` : `SITE.url is missing or unparseable (${JSON.stringify(siteUrl)})`,
  )

  check(
    'canonical names that domain',
    canonical === `${site}/`,
    canonical === `${site}/` ? `canonical ${canonical}` : `canonical ${canonical || '(none)'}, expected ${site}/`,
  )

  check(
    'og:url agrees with canonical',
    ogUrl === canonical,
    ogUrl === canonical ? `og:url ${ogUrl}` : `og:url ${ogUrl || '(none)'} ≠ canonical ${canonical || '(none)'}`,
  )

  check(
    'sitemap is populated',
    locs.length > 0,
    locs.length > 0 ? `${locs.length} URLs` : 'dist/sitemap.xml has no <loc> entries',
  )

  // Prerendering is what turns each published URL into its own document. Without
  // it every route serves the same file with the same canonical, and a crawler
  // reads one page under many aliases — the condition this contract prevents.
  if (documents.length) {
    const locPaths = locs
      .map((loc) => {
        try {
          return new URL(loc).pathname
        } catch {
          return ''
        }
      })
      .filter(Boolean)

    const undocumented = locPaths.filter((path) => !documents.some((doc) => doc.path === path && doc.html))
    check(
      'every published URL has its own document',
      undocumented.length === 0,
      undocumented.length === 0 ? `${locPaths.length} documents` : `no document for ${undocumented.join(', ')}`,
    )

    const wrongCanonical = documents
      .filter((doc) => readLinkHref(doc.html, 'canonical') !== canonicalForPath(site, doc.path))
      .map((doc) => `${doc.path} → ${readLinkHref(doc.html, 'canonical') || '(none)'}`)
    check(
      'each document names its own canonical',
      wrongCanonical.length === 0,
      wrongCanonical.length === 0
        ? `${documents.length} self-canonical documents`
        : `wrong: ${wrongCanonical.join(', ')}`,
    )

    const withoutHeading = documents.filter((doc) => !/<h1\b[^>]*>[\s\S]*?<\/h1>/i.test(doc.html)).map((doc) => doc.path)
    check(
      'each document has an h1 in its markup',
      withoutHeading.length === 0,
      withoutHeading.length === 0 ? 'every document has a heading' : `no h1: ${withoutHeading.join(', ')}`,
    )
  }

  check(
    'sitemap has no duplicate entries',
    new Set(locs).size === locs.length,
    new Set(locs).size === locs.length ? 'all entries unique' : 'a URL is listed twice',
  )

  const foreign = locs.filter((loc) => !loc.startsWith(`${site}/`))
  check(
    'every sitemap entry is on that domain',
    foreign.length === 0,
    foreign.length === 0 ? `all ${locs.length} on ${hostOf(site)}` : `off-domain: ${foreign.join(', ')}`,
  )

  const robotsSitemap = /sitemap\s*:\s*(\S+)/i.exec(String(robots ?? ''))?.[1] ?? ''
  check(
    'robots.txt advertises the same sitemap',
    robotsSitemap === `${site}/sitemap.xml`,
    robotsSitemap === `${site}/sitemap.xml`
      ? `Sitemap: ${robotsSitemap}`
      : `robots says ${robotsSitemap || '(nothing)'}, expected ${site}/sitemap.xml`,
  )

  // A local build is not a release, so `dev` is only a failure when this
  // artefact is actually going somewhere: expectedSha is set (CI, Pages) or a
  // production URL is named. Everywhere else the stamp is reported, not enforced
  // — otherwise `npm run verify` on a laptop would fail a build that is fine.
  const stampMatters = Boolean(expectedSha) || Boolean(productionUrl)
  const stampIsReal = Boolean(stamp) && stamp !== 'dev'
  check(
    'build carries a real commit stamp',
    !stampMatters || stampIsReal,
    stampIsReal
      ? `kairven-build = ${stamp}`
      : stampMatters
        ? `kairven-build = ${stamp || '(none)'}. Set KAIRVEN_BUILD_SHA (or build where ` +
          'CF_PAGES_COMMIT_SHA / GITHUB_SHA exists); a `dev` stamp cannot be verified after upload.'
        : `kairven-build = ${stamp || '(none)'} — local build, not a release`,
  )

  if (expectedSha) {
    const want = String(expectedSha).slice(0, 7)
    check('build is the commit being deployed', stamp === want, `stamp ${stamp || '(none)'} vs commit ${want}`)
  }

  if (productionUrl) {
    const wanted = hostOf(productionUrl)
    check(
      'build addresses the domain it is being served from',
      hostOf(site) === wanted,
      hostOf(site) === wanted
        ? `${hostOf(site)}`
        : `build targets ${hostOf(site) || '(none)'} but is being deployed to ${wanted}. ` +
            'This is an older branch: publishing it repoints every canonical, sitemap entry and ' +
            'robots declaration at the wrong host, and the seven routes it lacks become soft 404s.',
    )
  }

  return {ok: checks.every((c) => c.ok), checks}
}
