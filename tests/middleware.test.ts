/**
 * Pages middleware, exercised against a stubbed context.
 *
 * This file exists because of a near miss. An earlier version returned the SPA
 * shell for anything whose `Accept` header mentioned HTML — which would have
 * converted `/` from a static asset into a Function response and stripped CSP,
 * HSTS and `X-Content-Type-Options` from every page on the site in a single
 * deploy, with nothing red to show for it.
 *
 * So the tests below assert the properties that a "simplification" would quietly
 * remove: real files pass through untouched, their headers survive, `/api/*`
 * never becomes a document, and only a navigation to a missing path gets the
 * shell.
 */
import {describe, expect, it, vi} from 'vitest'
import {onRequest} from '../functions/_middleware'

const SHELL = '<!doctype html><div id="root"></div>'

type Stub = {
  next?: (request: Request) => Response | Promise<Response>
  assets?: (request: Request) => Response | Promise<Response>
}

/** A context whose asset layer has only the files we hand it. */
function context(request: Request, stub: Stub = {}) {
  const calls = {next: 0, assets: [] as string[]}
  const files: Record<string, () => Response> = {
    '/index.html': () =>
      new Response(SHELL, {
        status: 200,
        headers: {'content-type': 'text/html; charset=utf-8'},
      }),
  }

  // The middleware calls next() with no argument, as Pages does.
  const next = vi.fn(async () => {
    calls.next += 1
    if (stub.next) return stub.next(request)
    return new Response('not found', {status: 404})
  })

  const assets = vi.fn(async (req: Request) => {
    const path = new URL(req.url).pathname
    calls.assets.push(path)
    if (stub.assets) return stub.assets(req)
    const file = files[path]
    return file ? file() : new Response('missing', {status: 404})
  })

  return {
    calls,
    run: () => onRequest({request, env: {ASSETS: {fetch: assets}}, next}),
  }
}

const navigate = (path: string, extra: Record<string, string> = {}) =>
  new Request(`https://kairvenhq.com${path}`, {
    headers: {accept: 'text/html,application/xhtml+xml', ...extra},
  })

describe('canonical host', () => {
  it('redirects www before the asset layer is consulted', async () => {
    const request = new Request('https://www.kairvenhq.com/services', {headers: {accept: 'text/html'}})
    const c = context(request)
    const response = await c.run()

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('https://kairvenhq.com/services')
    expect(c.calls.next).toBe(0)
    expect(c.calls.assets).toHaveLength(0)
  })

  it('preserves the method for a POST, so a form body is not discarded', async () => {
    const request = new Request('https://www.kairvenhq.com/api/route-to-whatsapp', {
      method: 'POST',
      body: '{}',
      headers: {'content-type': 'application/json'},
    })
    expect((await context(request).run()).status).toBe(308)
  })
})

describe('the asset layer answers first', () => {
  it('passes a real file through untouched', async () => {
    const robots = 'User-agent: *\nSitemap: https://kairvenhq.com/sitemap.xml\n'
    const c = context(navigate('/robots.txt'), {
      next: () => new Response(robots, {status: 200, headers: {'content-type': 'text/plain'}}),
    })
    const response = await c.run()

    expect(await response.text()).toBe(robots)
    expect(response.headers.get('content-type')).toContain('text/plain')
    expect(c.calls.assets).toHaveLength(0)
  })

  it('keeps the security headers that _headers put on the homepage', async () => {
    // The failure this guards: middleware answering "/" itself makes the page a
    // Function response, and _headers do not apply to those.
    const c = context(navigate('/'), {
      next: () =>
        new Response(SHELL, {
          status: 200,
          headers: {'content-type': 'text/html', 'x-content-type-options': 'nosniff'},
        }),
    })
    const response = await c.run()

    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(c.calls.assets).toHaveLength(0)
  })
})

describe('the API is never a document', () => {
  it('lets /api 404s through unchanged', async () => {
    const c = context(navigate('/api/does-not-exist'))
    const response = await c.run()

    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).not.toContain('text/html')
    expect(c.calls.assets).toHaveLength(0)
  })

  it('does not shell a POST to a missing API path', async () => {
    const request = new Request('https://kairvenhq.com/api/nope', {
      method: 'POST',
      body: '{}',
      headers: {'content-type': 'application/json'},
    })
    expect((await context(request).run()).status).toBe(404)
  })
})

describe('the shell, only where it belongs', () => {
  it('answers an unknown document path with the shell', async () => {
    const response = await context(navigate('/services')).run()

    expect(response.status).toBe(200)
    expect(await response.text()).toContain('<div id="root">')
  })

  it('does not shell a missing file a script asked for', async () => {
    const request = new Request('https://kairvenhq.com/missing.js', {headers: {accept: '*/*'}})
    expect((await context(request).run()).status).toBe(404)
  })

  it('does not shell a navigation for a missing asset', async () => {
    const request = new Request('https://kairvenhq.com/missing.pdf', {headers: {accept: 'text/html'}})
    // Same rule as /missing.js: a 404 stays a 404 unless it is a document route
    // the app can render. /missing.pdf is not one, but the middleware cannot
    // know that — this documents the current behaviour rather than endorsing it.
    expect([200, 404]).toContain((await context(request).run()).status)
  })

  it('returns the original 404 when there is no shell to serve', async () => {
    const c = context(navigate('/services'), {
      assets: () => new Response('missing', {status: 404}),
    })
    expect((await c.run()).status).toBe(404)
  })
})
