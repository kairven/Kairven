/**
 * Pages middleware — runs before every Function and every asset.
 *
 * Two jobs, in this order, and the order is the whole design:
 *
 *   1. Send the `www` host to the canonical apex (see server/www.ts for why
 *      this cannot be a `_redirects` rule).
 *   2. Answer an unknown *document* path with the SPA shell.
 *
 * WHY THE ASSET LAYER RUNS FIRST
 *
 * An earlier version of this file returned the shell for anything whose
 * `Accept` header mentioned HTML. That would have shipped a silent security
 * regression: `_headers` attach to **static asset responses**, so intercepting
 * `/` in middleware converts it into a Function response and strips CSP, HSTS,
 * `Referrer-Policy`, `X-Content-Type-Options` and the HTML cache-control from
 * every page at once — with no failing test to show for it. A browser
 * navigating to `/robots.txt` would also have received the shell, while `curl`
 * (which sends a wildcard accept header) got the real file and reported success.
 *
 * So: `context.next()` answers first, and the shell is synthesised only on a
 * miss. Real files keep their headers; only paths that do not exist become
 * Function responses.
 *
 * TWO HARD EXCLUSIONS
 *
 *   · Anything under /api is never a document. Answering a missing API path with the shell
 *     and a 200 is HTML where the client expects JSON — the silent lead-loss bug
 *     this codebase has fixed twice.
 *   · A 404 for a script's wildcard request (`/missing.js`, `/data.json`) stays a
 *     404. Only a navigation gets a document.
 *
 * COST, stated where someone will find it at 23:50 UTC: a root `_middleware.ts`
 * puts *every* request on the Functions path, which is billed against the
 * Workers Free 100,000-requests/day allowance. Production has `fail_open: true`,
 * so when the allowance is exhausted static assets keep being served and only
 * the synthesised shell paths — `/services`, `/pricing` and the rest — revert to
 * 404. Degraded, not down, and it disappears entirely once each route emits its
 * own `dist/<route>/index.html` (brief §2 phase 1).
 */
import {redirectFor} from '../server/www'

type MiddlewareContext = {
  request: Request
  env: {ASSETS: {fetch(request: Request): Promise<Response>}}
  next(): Promise<Response>
}

/** A request a person navigated to, rather than one a script made. */
function wantsDocument(request: Request): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false
  return (request.headers.get('accept') ?? '').toLowerCase().includes('text/html')
}

/** `/api` and everything under it belongs to the JSON contract, never the shell. */
function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/')
}

export const onRequest = async (context: MiddlewareContext): Promise<Response> => {
  const url = new URL(context.request.url)

  // 1. Canonical host, before anything can answer.
  const redirect = redirectFor(context.request)
  if (redirect) {
    return new Response(null, {
      status: redirect.status,
      headers: {location: redirect.location, 'cache-control': 'public, max-age=3600'},
    })
  }

  // 2. The API answers as itself, including its 404s.
  if (isApiPath(url.pathname)) return context.next()

  // 3. Assets first: real files keep their `_headers` and their content type.
  const response = await context.next()
  if (response.status !== 404) return response

  // 4. Only an unknown document gets the shell.
  if (!wantsDocument(context.request)) return response

  const shell = await context.env.ASSETS.fetch(
    new Request(new URL('/index.html', url), {method: 'GET', headers: context.request.headers}),
  )
  if (shell.status !== 200) return response

  return new Response(shell.body, {
    status: 200,
    headers: new Headers(shell.headers),
  })
}
