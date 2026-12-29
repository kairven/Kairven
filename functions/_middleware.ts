/**
 * Pages middleware — runs before every Function and every request for an asset.
 *
 * One job now: send the `www` host to the canonical apex (see `server/www.ts`
 * for why this cannot be a `_redirects` rule — Pages requires a rule's source to
 * be a file path, so a host-level source is silently ignored).
 *
 * Everything else is `context.next()`: the asset layer answers, and a miss is a
 * real 404.
 *
 * WHY THE SHELL FALLBACK IS GONE
 *
 * This file used to synthesise the SPA shell for an unknown *document* path. That
 * existed because the ten routes had no documents of their own — every one of them
 * was `/index.html` behind a rewrite, so a deep link had nothing to resolve to.
 *
 * `scripts/prerender.mjs` now writes a document per route, so the reason is gone.
 * What the fallback had become was worse than the gap it filled: it served the
 * complete homepage — 118 KB of real copy, headings and prices — under any URL a
 * crawler or a scraper invented, with a 200 on it. An unbounded duplicate of the
 * best page on the site is not a soft-404; it is a duplicate-content surface that
 * grows with every invented URL.
 *
 * WHAT REMOVING IT DID **NOT** FIX — corrected by measurement, 16 Dec
 *
 * The obvious reading, written here first and wrong, was that deleting this branch
 * would turn an unknown path into a 404 on production. It did not. Measured after
 * the deploy, on a path that had never been requested before (so not a cached
 * response), production still answered `/zzz-*` with the full homepage while all
 * ten documents kept serving correctly.
 *
 * That result rules out every file in this repository: `_redirects` was reduced to
 * comments, this branch is gone, and the remaining Function only calls
 * `context.next()`. The cause is `not_found_handling: Single Page App` on the Pages
 * project — one dashboard switch, no code change, and nothing a commit can do about
 * it. `scripts/check-live.mjs` now probes for it on every deploy so it cannot be
 * forgotten; see `scripts/live-assessment.mjs` for why that check warns rather than
 * fails.
 *
 * Kept as a comment because the deleted code was reasonable, was reviewed twice,
 * and was still wrong about its own effect — the next person deserves the
 * correction rather than the confident version.
 *
 * WHAT WAS DELIBERATELY KEPT
 *
 * `context.next()` still runs first, and there is no request inspection at all.
 * The earlier version that inspected `Accept` was a security regression waiting to
 * happen: `_headers` attach to **static asset responses**, so answering `/` in
 * middleware converts it into a Function response and strips CSP, HSTS,
 * `Referrer-Policy`, `X-Content-Type-Options` and the HTML cache-control from every
 * page at once, with nothing red to show for it.
 *
 * The `/api` exclusion went with the fallback — there is no longer a branch that can
 * put HTML where JSON is expected — but `tests/middleware.test.ts` keeps asserting
 * the JSON content type on API misses, and `tests/content.test.ts` asserts this file
 * contains no documented fallback. Both are guards against this code coming back,
 * not descriptions of the code that is here.
 *
 * COST, stated where someone will find it at 23:50 UTC: a root `_middleware.ts` puts
 * every request on the Functions path, billed against the Workers Free
 * 100,000-requests/day allowance. `public/_routes.json` keeps `/assets/*`,
 * `/fonts/*` and the icons off it, so a page view costs one invocation rather than
 * a dozen — modelled from the request count, not measured; see brief §0.4.
 * Production has `fail_open: true`, so on exhaustion assets keep serving.
 *
 * The endgame is to delete this file: once the `www` redirect exists as a
 * zone-level rule, nothing here has a job, and `_routes.json` narrows to `/api/*`.
 */
import {redirectFor} from '../server/www'

type MiddlewareContext = {
  request: Request
  next(): Promise<Response>
}

export const onRequest = async (context: MiddlewareContext): Promise<Response> => {
  // Canonical host, before anything can answer.
  const redirect = redirectFor(context.request)
  if (redirect) {
    return new Response(null, {
      status: redirect.status,
      headers: {location: redirect.location, 'cache-control': 'public, max-age=3600'},
    })
  }

  // Everything else belongs to the asset layer, including its 404s.
  return context.next()
}
