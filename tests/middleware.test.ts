/**
 * Pages middleware, exercised against a stubbed context.
 *
 * The middleware now does exactly one thing — redirect `www` to the apex — and
 * otherwise hands the request to the asset layer untouched. These tests exist to
 * keep it that way, because this file has twice grown behaviour that looked
 * harmless and was not:
 *
 *   1. Inspecting `Accept` and returning the SPA shell for HTML navigations. That
 *      converts `/` into a Function response, and `_headers` do not apply to those,
 *      so it would have stripped CSP, HSTS and `X-Content-Type-Options` from every
 *      page at once with a green suite.
 *   2. Synthesising the shell only on a 404. Reasonable at the time — the routes had
 *      no documents — and later an unbounded duplicate of the homepage under any
 *      invented URL.
 *
 * So the assertions below are as much about absence as presence: no `env`, no shell,
 * and a 404 stays a 404 whatever the request asks for.
 */
import {describe, expect, it, vi} from 'vitest'
import {onRequest} from '../functions/_middleware'

type Stub = {next?: (request: Request) => Response | Promise<Response>}

/** A context whose "asset layer" is whatever the test says it is. */
function context(request: Request, stub: Stub = {}) {
  const calls = {next: 0}
  const next = vi.fn(async () => {
    calls.next += 1
    if (stub.next) return stub.next(request)
    return new Response('not found', {status: 404})
  })

  return {
    calls,
    run: () => onRequest({request, next}),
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
  })

  it('preserves the method for a POST, so a form body is not discarded', async () => {
    const request = new Request('https://www.kairvenhq.com/api/route-to-whatsapp', {
      method: 'POST',
      body: '{}',
      headers: {'content-type': 'application/json'},
    })
    expect((await context(request).run()).status).toBe(308)
  })

  it('does not redirect the canonical host to itself', async () => {
    const c = context(navigate('/services'), {next: () => new Response('services', {status: 200})})
    const response = await c.run()

    expect(response.status).toBe(200)
    expect(c.calls.next).toBe(1)
  })
})

describe('the asset layer answers', () => {
  it('passes a real file through untouched', async () => {
    const robots = 'User-agent: *\nSitemap: https://kairvenhq.com/sitemap.xml\n'
    const c = context(navigate('/robots.txt'), {
      next: () => new Response(robots, {status: 200, headers: {'content-type': 'text/plain'}}),
    })
    const response = await c.run()

    expect(await response.text()).toBe(robots)
    expect(response.headers.get('content-type')).toContain('text/plain')
  })

  it('keeps the security headers that _headers put on the homepage', async () => {
    // The failure this guards: middleware answering "/" itself makes the page a
    // Function response, and _headers do not apply to those.
    const c = context(navigate('/'), {
      next: () =>
        new Response('<!doctype html><div id="root"></div>', {
          status: 200,
          headers: {'content-type': 'text/html', 'x-content-type-options': 'nosniff'},
        }),
    })
    const response = await c.run()

    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('lets an unknown document path through as a 404', async () => {
    // This path used to be answered with the homepage and a 200 — 118 KB of real
    // copy under any URL a crawler invented. Every route has its own document now,
    // so a miss is a miss.
    const response = await context(navigate('/zzz-path-probe-991')).run()

    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).not.toContain('text/html')
  })

  it('keeps a missing script a 404', async () => {
    const request = new Request('https://kairvenhq.com/missing.js', {headers: {accept: '*/*'}})
    expect((await context(request).run()).status).toBe(404)
  })

  it('keeps a missing download a 404 even when a browser asked for it', async () => {
    const request = new Request('https://kairvenhq.com/missing.pdf', {headers: {accept: 'text/html'}})
    expect((await context(request).run()).status).toBe(404)
  })
})

describe('the API is never a document', () => {
  // These no longer guard an exclusion in this file — the exclusion went with the
  // shell. They guard against anyone reintroducing a document fallback, which would
  // answer a missing API path with HTML: the silent lead-loss bug this codebase has
  // fixed twice. Delete them last, not first.
  it('lets a missing GET through as a JSON 404, not HTML', async () => {
    const response = await context(navigate('/api/does-not-exist')).run()

    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(await response.json()).toEqual({error: 'Not found.'})
  })

  it('does not answer a POST to a missing API path with a document', async () => {
    const request = new Request('https://kairvenhq.com/api/nope', {
      method: 'POST',
      body: '{}',
      headers: {'content-type': 'application/json'},
    })
    const response = await context(request).run()

    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(await response.json()).toEqual({error: 'Not found.'})
  })

  it('converts an HTML SPA fallback on an API miss to JSON', async () => {
    const response = await context(navigate('/api/nope'), {
      next: () => new Response('<h1>Home</h1>', {status: 404, headers: {'content-type': 'text/html'}}),
    }).run()
    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(await response.json()).toEqual({error: 'Not found.'})
  })

  it('preserves an existing JSON API error', async () => {
    const response = await context(navigate('/api/nope'), {
      next: () =>
        new Response(JSON.stringify({error: 'Specific API error'}), {
          status: 404,
          headers: {'content-type': 'application/json'},
        }),
    }).run()
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({error: 'Specific API error'})
  })
})

describe('no document synthesis', () => {
  it('never answers 2xx on its own', async () => {
    // The middleware may only redirect or defer. Anything else means a branch came
    // back — the two that did are documented at the top of this file.
    const statuses = await Promise.all(
      ['/', '/services', '/zzz-probe', '/api/nope', '/missing.js'].map(
        async (path) => (await context(navigate(path)).run()).status,
      ),
    )
    expect(statuses).toEqual([404, 404, 404, 404, 404])
  })
})
