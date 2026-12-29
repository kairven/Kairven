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
 *
 * ONE THING THAT IS NOT THE BUILD'S FAULT
 *
 * This zone has Cloudflare **Email Address Obfuscation** on, so every address in
 * a served document is rewritten into `[email protected]` plus a
 * `/cdn-cgi/l/email-protection#<hex>` link. Comparing served HTML against the
 * built HTML byte for byte therefore fails on a perfectly good deploy — it did,
 * on 18 Dec, with the build stamp matching on the same document. The fix is to
 * decode the obfuscated form before comparing, not to switch obfuscation off: the
 * address still works for a visitor, and stripping it would make the check pass by
 * making the site worse.
 *
 * ONE CHECK THIS FILE CANNOT PASS ON THE CODEBASE'S BEHALF
 *
 * An unknown path must be a 404. `not_found_handling: Single Page App` on the
 * Pages project turns it into `200 index.html` with no code change, and no file in
 * this repository can prevent that. That check is therefore reported as a warning
 * by default and promoted to a failure with `KAIRVEN_STRICT_404=1`, because a
 * permanently red job for a setting the repo cannot reach is how a team learns to
 * ignore red.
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
  const source = String(html ?? '')
  // Unobfuscated: the built document, or a zone with obfuscation off.
  const direct = /mailto:([^"'?\s]+@[^"'?\s]+)/i.exec(source)
  if (direct) return direct[1].trim()
  // Obfuscated: Cloudflare replaces the whole href, `mailto:` included, with a
  // /cdn-cgi/l/email-protection link. Decode it rather than reporting "no address"
  // — that false negative is what turned a good deploy red on 18 Dec.
  const hex = /\/cdn-cgi\/l\/email-protection#([0-9a-f]+)/i.exec(source)?.[1]
  return hex ? decodeCfEmail(hex) : ''
}

/**
 * Cloudflare's obfuscation is its own encoding: the first byte of the hex string
 * is the key, and every following byte is the character XORed with it.
 *
 * Returns '' on anything malformed rather than throwing — a decoder that can
 * crash the verifier is worse than one that reports "no address found", which is
 * already a failing state with a clear message.
 */
export function decodeCfEmail(hex) {
  const clean = String(hex ?? '').trim()
  if (clean.length < 4 || clean.length % 2 !== 0 || /[^0-9a-f]/i.test(clean)) return ''
  const key = parseInt(clean.slice(0, 2), 16)
  let out = ''
  for (let i = 2; i < clean.length; i += 2) {
    out += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16) ^ key)
  }
  return out
}

/**
 * Undo the two shapes Cloudflare obfuscation leaves in served HTML:
 *
 *   <a href="/cdn-cgi/l/email-protection#<hex>">[email protected]</a>
 *   [email protected]            (text nodes with no link)
 *
 * Applied before any comparison against the built document. Without it, every
 * live check of a contact address is a false negative on this zone.
 */
export function normaliseServed(html) {
  return String(html ?? '')
    .replace(
      /<a\b[^>]*\/cdn-cgi\/l\/email-protection#([0-9a-f]+)[^>]*>[\s\S]*?<\/a>/gi,
      (_, hex) => decodeCfEmail(hex),
    )
    .replace(/\[email&#160;protected\]|\[email\s*protected\]/gi, '')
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
 * @param {{status: number, bytes?: number}} [input.unknownPath] GET of a path that cannot exist
 * @param {{status: number, location?: string, path: string}} [input.www] GET of the www host, no redirects followed
 * @param {boolean} [input.strict404] Promote the soft-404 warning to a failure
 * @returns {{ok: boolean, stamp: string, checks: {label: string, ok: boolean, severity?: 'warn', detail: string}[]}}
 */
export function assessLive({
  status,
  html,
  endpointStatus,
  expectedSha,
  expectedEmail,
  routes = [],
  unknownPath,
  www,
  strict404 = false,
}) {
  const checks = []
  const check = (label, ok, detail, severity) =>
    checks.push({label, ok: Boolean(ok), detail, ...(severity ? {severity} : {})})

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

  /**
   * The soft 404. An unknown path must be a 404; today it is `200` + the whole
   * homepage, which is an unbounded duplicate of the best page on the site.
   *
   * No file in this repo can fix it — it is `not_found_handling` on the Pages
   * project — so this is a warning unless the caller opts into strict mode. The
   * point is that it cannot be *forgotten*: the line prints on every run, and it
   * disappears the hour the dashboard switch is set to `None`.
   */
  if (unknownPath) {
    const soft = unknownPath.status === 200
    check(
      'unknown paths are a real 404',
      unknownPath.status === 404,
      soft
        ? 'GET /zzz-path-probe-991 → 200. Pages → kairven → Settings → Build and deployment → ' +
          'Not found handling → None. Until then every invented URL serves a duplicate homepage.'
        : `GET /zzz-path-probe-991 → ${unknownPath.status}`,
      strict404 || !soft ? undefined : 'warn',
    )
  }

  /**
   * The `www` redirect. Once the zone rule exists this is the only witness to it;
   * while the middleware still owns it, this is corroboration. Probed with
   * `redirect: 'manual'`, because with `follow` a 200 from www and a 200 from apex
   * are the same response — which is exactly the regression.
   */
  if (www) {
    const redirected = www.status === 301 || www.status === 308
    const keepsPath = String(www.location ?? '').replace(/\/+$/, '').endsWith(www.path)
    check(
      `www redirects to the apex, keeping ${www.path}`,
      redirected && keepsPath,
      redirected
        ? keepsPath
          ? `${www.status} → ${www.location}`
          : `${www.status} → ${www.location || '(no location)'} — the path was dropped`
        : `HTTP ${www.status} from www${www.location ? ` → ${www.location}` : ''}. Expected 301. ` +
            'A 200 means www serves a duplicate document; a 302 is a weaker instruction to a crawler.',
    )
  }

  return {
    ok: checks.every((c) => c.ok || c.severity === 'warn'),
    stamp,
    checks,
  }
}
