/**
 * Pages middleware — runs before every Function and every asset.
 *
 * Its one job: send the `www` host to the canonical apex, keeping the path and
 * the query string. See server/www.ts for why this cannot be a `_redirects`
 * rule (Pages requires a file path as the rule source, so a host-level source
 * is silently discarded at build time).
 *
 * Two properties this file must keep, both of which are easy to break:
 *
 *   1. Pass through on the canonical host. Returning a redirect unconditionally
 *      loops the entire site — including every asset the browser asks for.
 *   2. Do not touch `/api/`. The form posts to a relative URL, so a page served
 *      on `www` posts to `www`, and a 301 there would turn the POST into a GET
 *      and discard the lead. server/www.ts answers that with 308.
 *
 ******************************************************************************
 * NOTE FOR THE DEPLOYED PROJECT: `_headers` are NOT applied to Function
 * responses, so this redirect carries no security headers. That is acceptable
 * for a 301/308 that a browser follows immediately — but if you ever return a
 * body from here, add the headers to the Response itself.
 ******************************************************************************
 */
import {redirectFor} from '../server/www'

type MiddlewareContext = {
  request: Request
  next(): Promise<Response>
}

export const onRequest = async (context: MiddlewareContext): Promise<Response> => {
  const redirect = redirectFor(context.request)
  if (!redirect) return context.next()
  return new Response(null, {
    status: redirect.status,
    headers: {location: redirect.location, 'cache-control': 'public, max-age=3600'},
  })
}
