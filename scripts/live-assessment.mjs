/**
 * Production verification — the pure half.
 *
 * "The deploy succeeded" is a claim about a workflow, not about the internet.
 * This module answers the only question that matters after a merge: *is the
 * thing I just built the thing people are being served?*
 *
 * Three failure modes it exists for, all of which have happened:
 *
 *  1. Cloudflare credentials missing → the deploy step is skipped and the job
 *     reports success. The site stays on an old build indefinitely.
 *  2. Static assets upload but `./functions` does not → `/api/route-to-whatsapp`
 *     falls through `_redirects` to index.html and the lead form returns HTML
 *     with a 200. Silent lead loss.
 *  3. The upload takes, but a cached older document is served at the edge → 200,
 *     wrong build.
 *
 * Kept free of I/O so it can be unit-tested; the CLI wrapper does the fetching.
 */

/**
 * `<meta name="kairven-build" content="abc1234">` → `abc1234`.
 *
 * Parses each `<meta>` tag and looks for the attributes independently: a
 * formatter that reorders them, or switches to single quotes, must not be able
 * to make production look unverifiable and fail a deploy that actually worked.
 */
export function readBuildStamp(html) {
  for (const tag of (html ?? '').match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/name\s*=\s*["']kairven-build["']/i.test(tag)) continue
    const content = /content\s*=\s*["']([^"']*)["']/i.exec(tag)
    if (content) return content[1].trim()
  }
  return ''
}

/** First `mailto:` target in the document — proves which copy is being served. */
export function readContactEmail(html) {
  const match = /mailto:([^"?'\s]+)/i.exec(html ?? '')
  return match?.[1]?.trim() ?? ''
}

/**
 * Should the verifier stop retrying and judge this response?
 *
 * Only when the edge has *settled on the build we are waiting for*. The earlier
 * version of this predicate stopped at the first 200 carrying any non-`dev`
 * stamp, which meant that during a rolling deploy it could evaluate the previous
 * release and fail a deploy that was about to succeed a second later.
 */
export function isSettled({status, html, expectedSha}) {
  if (status !== 200) return false
  const stamp = readBuildStamp(html)
  if (!stamp || stamp === 'dev') return false
  if (!expectedSha) return true
  return stamp === String(expectedSha).slice(0, 7)
}

/**
 * @param {object} input
 * @param {number} input.status         HTTP status of the homepage
 * @param {string} input.html           Homepage body
 * @param {number} input.endpointStatus HTTP status of GET /api/route-to-whatsapp
 * @param {string} [input.expectedSha]  Commit SHA that was deployed
 * @param {string} [input.expectedEmail] Email from the built dist/index.html
 * @param {{path: string, status: number}[]} [input.routes] Document routes probed live
 * @returns {{ok: boolean, stamp: string, checks: {label: string, ok: boolean, detail: string}[]}}
 */
export function assessLive({status, html, endpointStatus, expectedSha, expectedEmail, routes = []}) {
  const checks = []
  const check = (label, ok, detail) => checks.push({label, ok: Boolean(ok), detail})

  const stamp = readBuildStamp(html)
  const email = readContactEmail(html)

  check('homepage responds 200', status === 200, `HTTP ${status}`)

  check(
    'document carries a build stamp',
    stamp && stamp !== 'dev',
    stamp ? `kairven-build = ${stamp}` : 'no <meta name="kairven-build"> in the served HTML',
  )

  if (expectedSha) {
    const want = String(expectedSha).slice(0, 7)
    check(
      'served build is the commit just deployed',
      stamp === want,
      stamp === want ? `stamp matches ${want}` : `served ${stamp || '(none)'}, expected ${want}`,
    )
  }

  check(
    'API route is live (GET must be 405)',
    endpointStatus === 405,
    endpointStatus === 405
      ? 'GET /api/route-to-whatsapp → 405'
      : `GET /api/route-to-whatsapp → ${endpointStatus}. 200 means the Worker entry did not ` +
          'receive the request and the form now gets HTML instead of a wa.me link.',
  )

  // Route parity, proven in production. Every URL in the built sitemap must
  // answer 200 — a deploy that drops a page behind the SPA fallback still
  // returns 200 with the shell, so the sitemap is checked against itself here
  // and the per-page content is asserted in the smoke suite.
  if (routes.length) {
    const broken = routes.filter((route) => route.status !== 200)
    check(
      'every published route responds 200',
      broken.length === 0,
      broken.length === 0
        ? `${routes.length} routes`
        : broken.map((route) => `${route.path} → ${route.status}`).join(', '),
    )
  }

  if (expectedEmail) {
    check(
      'served document matches the build',
      email === expectedEmail,
      email === expectedEmail
        ? `contact identity ${email}`
        : `served ${email || '(none)'}, built ${expectedEmail}`,
    )
  }

  return {ok: checks.every((c) => c.ok), stamp, checks}
}
