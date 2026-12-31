/**
 * Pages middleware — canonical host and API-safe pass-through.
 *
 * `redirectFor` implements the www-to-apex rule (301 for GET/HEAD, 308 for other
 * methods). Its pure logic is unit-tested; DNS, dashboard host routing and the
 * live redirect still require a post-deploy probe.
 *
 * Document requests always go through `context.next()`; this file does not
 * synthesise an SPA shell. The build emits `dist/404.html` as a noindex error
 * document, but the Pages project's build-output/404 and SPA-fallback settings
 * must still be checked in the dashboard and with a live unknown-path probe.
 *
 * API misses are the exception: an empty or HTML 404 is converted to a JSON
 * 404, while an existing JSON error and every non-404 response pass through.
 * Document responses are never rewritten, preserving their status and headers.
 *
 * `_headers` do not apply to Function responses. The API guard therefore sets
 * its own safe headers. Local `wrangler pages dev` results are emulator evidence
 * only, not proof of production host routing or project settings.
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

  const response = await context.next()
  const pathname = new URL(context.request.url).pathname
  const isApi = pathname === '/api' || pathname.startsWith('/api/')

  // A missing API route must remain machine-readable even when the asset layer
  // or a project-level SPA fallback returns an empty/HTML 404. Do not touch
  // document responses: their static headers and real 404 status stay intact.
  if (isApi && response.status === 404) {
    const contentType = (response.headers.get('content-type') ?? '').toLowerCase()
    if (!contentType.includes('application/json')) {
      return new Response(JSON.stringify({error: 'Not found.'}), {
        status: 404,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
        },
      })
    }
  }

  return response
}
