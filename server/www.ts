/**
 * Canonical-host enforcement — the pure half.
 *
 * Two hosts serving the same document is duplicate content with no winner:
 * Google splits whatever authority the site earns, and every backlink to `www`
 * counts for a URL that is not the canonical one. `www.kairvenhq.com` used to
 * CNAME to `kairven.netlify.app` unproxied, which meant Cloudflare never even
 * saw that traffic — a second codebase on a second host, answerable to nobody.
 *
 * The record now points at the Pages project, so the redirect is finally
 * possible. It has to be done in a Pages Function: a `_redirects` line cannot
 * do it, because Cloudflare Pages requires the *source* of a rule to be a file
 * path. A host-level source (`https://www.example.com/*`) is valid on Netlify
 * and invalid on Pages — it lands in the build log's "invalid redirect lines"
 * block and is silently ignored, which is the worst possible failure mode: the
 * apex still answers 200, so a naive check passes while `www` keeps serving.
 *
 * Kept pure and separate from the middleware so every branch is unit-tested.
 */

export type WwwRedirect = {location: string; status: 301 | 308}

/** Host of the canonical site. One value, used by the middleware and the tests. */
export const CANONICAL_HOST = 'kairvenhq.com'

/**
 * Where a request to the `www` host must be sent, or `null` when it is already
 * on the canonical host (in which case the caller must pass the request through,
 * or the whole site redirect-loops).
 *
 * The URL is rebuilt rather than string-replaced so the path, the query string
 * and any fragment survive intact: `www…/services?x=1` → `kairvenhq.com/services?x=1`.
 * Dropping the path would send every deep link to the homepage — the exact
 * consolidation bug this site is already fighting.
 */
export function wwwRedirect(requestUrl: string, canonicalHost: string = CANONICAL_HOST): WwwRedirect | null {
  const url = new URL(requestUrl)
  const host = url.hostname.toLowerCase()

  if (host !== `www.${canonicalHost}`) return null

  url.hostname = canonicalHost
  url.protocol = 'https:'
  url.port = ''

  return {location: url.toString(), status: 301}
}

/**
 * A redirect for a request, with the method preserved.
 *
 * 301 is what search engines need for GET/HEAD. For anything else (the lead
 * form posting to a relative `/api/…` from a `www` page) a 301 rewrites the
 * method to GET and drops the body, so a visitor's enquiry would silently
 * vanish. 308 keeps the method and the body; crawlers treat it as permanent too.
 */
export function redirectFor(request: Request, canonicalHost: string = CANONICAL_HOST): WwwRedirect | null {
  const target = wwwRedirect(request.url, canonicalHost)
  if (!target) return null
  const method = request.method.toUpperCase()
  return method === 'GET' || method === 'HEAD' ? target : {...target, status: 308}
}
