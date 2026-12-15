/**
 * Unit tests for the WhatsApp routing core.
 *
 * These run without a browser, a network or a deploy. They exist because this
 * file is the only place in the project where a mistake costs real money: a
 * crash means a lost lead, and a wrong `to:` field means a notification that
 * silently never arrives.
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {
  __resetRateLimits,
  buildMessage,
  checkOrigin,
  checkRateLimit,
  clean,
  handleAuditPost,
  normaliseNumber,
  notifyOwner,
  sanitize,
  type Env,
} from '../server/whatsapp'

const URL_UNDER_TEST = 'https://kairvenhq.com/api/route-to-whatsapp'
const GOOD = {name: 'Sameer Khan', business: 'Meridian Dental', painPoint: 'We lose evening enquiries.'}

const ENV: Env = {KAIRVEN_WHATSAPP_NUMBER: '919999999999'}

type ReqOptions = {
  method?: string
  origin?: string | null
  body?: unknown
  rawBody?: string
  headers?: Record<string, string>
}

function makeRequest({method = 'POST', origin, body = GOOD, rawBody, headers = {}}: ReqOptions = {}) {
  const allHeaders: Record<string, string> = {
    'content-type': 'application/json',
    'cf-connecting-ip': '203.0.113.7',
    ...headers,
  }
  if (origin !== null && origin !== undefined) allHeaders.origin = origin

  return new Request(URL_UNDER_TEST, {
    method,
    headers: allHeaders,
    body: method === 'GET' || method === 'HEAD' ? undefined : (rawBody ?? JSON.stringify(body)),
  })
}

beforeEach(() => {
  __resetRateLimits()
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('clean / sanitize', () => {
  it('collapses whitespace and trims', () => {
    expect(clean('  a \n\t b  ', 20)).toBe('a b')
  })

  it('strips control characters and zero-width / bidi marks', () => {
    expect(clean('a\u0000b\u200Bc\u202Ed', 40)).toBe('a b c d')
  })

  it('caps length', () => {
    expect(clean('x'.repeat(500), 10)).toHaveLength(10)
  })

  it('rejects non-string values', () => {
    expect(clean(42, 10)).toBe('')
    expect(clean(null, 10)).toBe('')
    expect(clean({}, 10)).toBe('')
  })

  it('accepts a complete payload and normalises the source tag', () => {
    const out = sanitize({...GOOD, source: 'pricing:Autonomous:INR'})
    expect(out).toMatchObject({name: 'Sameer Khan', business: 'Meridian Dental', source: 'pricing:autonomous:inr'})
  })

  it('falls back to "unknown" for a source with hostile characters', () => {
    expect(sanitize({...GOOD, source: '<script>alert(1)</script>'})?.source).toBe('unknown')
    expect(sanitize({...GOOD})?.source).toBe('unknown')
  })

  it('rejects empty or too-short fields', () => {
    expect(sanitize({...GOOD, name: ''})).toBeNull()
    expect(sanitize({...GOOD, name: 'A'})).toBeNull()
    expect(sanitize({...GOOD, business: ' '})).toBeNull()
    expect(sanitize({...GOOD, painPoint: 'x'})).toBeNull()
    expect(sanitize(null)).toBeNull()
    expect(sanitize('nope')).toBeNull()
  })

  it('truncates over-long pain points instead of rejecting', () => {
    const out = sanitize({...GOOD, painPoint: 'y'.repeat(900)})
    expect(out?.painPoint).toHaveLength(600)
  })
})

describe('normaliseNumber', () => {
  it('keeps digits only, so the value is URL-path safe', () => {
    expect(normaliseNumber('+91 99999 99999')).toBe('919999999999')
    expect(normaliseNumber(undefined)).toBe('')
    expect(normaliseNumber('abc')).toBe('')
  })
})

describe('checkOrigin', () => {
  const env: Env = {}

  it('accepts a missing Origin (non-browser clients)', () => {
    expect(checkOrigin(makeRequest({origin: null}), env)).toBe('ok')
  })

  it('accepts the same origin', () => {
    expect(checkOrigin(makeRequest({origin: 'https://kairvenhq.com'}), env)).toBe('ok')
  })

  it('rejects a cross-origin POST', () => {
    expect(checkOrigin(makeRequest({origin: 'https://evil.example'}), env)).toBe('cross-origin')
  })

  it('rejects the literal "null" origin without throwing', () => {
    // Regression: `new URL('null')` used to throw and 500 the function.
    expect(checkOrigin(makeRequest({origin: 'null'}), env)).toBe('malformed')
  })

  it('rejects an unparseable origin without throwing', () => {
    expect(checkOrigin(makeRequest({origin: 'not a url'}), env)).toBe('malformed')
  })

  it('honours extra allowed origins from configuration', () => {
    const request = makeRequest({origin: 'https://preview.kairven.pages.dev'})
    expect(checkOrigin(request, env)).toBe('cross-origin')
    expect(
      checkOrigin(request, {KAIRVEN_ALLOWED_ORIGINS: 'https://preview.kairven.pages.dev, https://kairven.in'}),
    ).toBe('ok')
  })

  it('ignores malformed configuration entries instead of failing', () => {
    const request = makeRequest({origin: 'https://kairvenhq.com'})
    expect(checkOrigin(request, {KAIRVEN_ALLOWED_ORIGINS: '::::not-a-url'})).toBe('ok')
  })
})

describe('rate limiting', () => {
  it('allows the burst and then blocks with Retry-After', () => {
    const request = makeRequest()
    for (let i = 0; i < 6; i++) expect(checkRateLimit(request).allowed).toBe(true)
    const blocked = checkRateLimit(request)
    expect(blocked.allowed).toBe(false)
    if (!blocked.allowed) expect(blocked.retryAfter).toBeGreaterThan(0)
  })

  it('keeps separate budgets per IP', () => {
    const a = makeRequest({headers: {'cf-connecting-ip': '198.51.100.1'}})
    const b = makeRequest({headers: {'cf-connecting-ip': '198.51.100.2'}})
    for (let i = 0; i < 6; i++) expect(checkRateLimit(a).allowed).toBe(true)
    expect(checkRateLimit(a).allowed).toBe(false)
    expect(checkRateLimit(b).allowed).toBe(true)
  })

  it('does not limit when no client IP is available', () => {
    const request = new Request(URL_UNDER_TEST, {method: 'POST', headers: {'content-type': 'application/json'}})
    for (let i = 0; i < 50; i++) expect(checkRateLimit(request).allowed).toBe(true)
  })

  it('expires hits after the burst window', () => {
    const request = makeRequest()
    const start = Date.now()
    for (let i = 0; i < 6; i++) checkRateLimit(request, start)
    expect(checkRateLimit(request, start + 1).allowed).toBe(false)
    expect(checkRateLimit(request, start + 10 * 60_000 + 1).allowed).toBe(true)
  })
})

describe('POST /api/route-to-whatsapp', () => {
  it('returns a wa.me deep link with the number injected server-side', async () => {
    const res = await handleAuditPost(makeRequest({origin: 'https://kairvenhq.com'}), ENV)
    expect(res.status).toBe(200)
    const body = (await res.json()) as {redirect: string}
    expect(body.redirect.startsWith('https://wa.me/919999999999?text=')).toBe(true)
    expect(decodeURIComponent(body.redirect)).toContain('Business: Meridian Dental')
  })

  it('returns only the redirect — no transcript echo of the submitted PII', async () => {
    const res = await handleAuditPost(makeRequest(), ENV)
    const body = (await res.json()) as Record<string, unknown>
    expect(Object.keys(body)).toEqual(['redirect'])
    expect(body).not.toHaveProperty('transcript')
  })

  it('tags the message with the CTA that produced it', async () => {
    const res = await handleAuditPost(makeRequest({body: {...GOOD, source: 'pricing:signal:inr'}}), ENV)
    const {redirect} = (await res.json()) as {redirect: string}
    expect(decodeURIComponent(redirect)).toContain('Source: pricing:signal:inr')
  })

  it('403s a cross-origin POST', async () => {
    const res = await handleAuditPost(makeRequest({origin: 'https://evil.example'}), ENV)
    expect(res.status).toBe(403)
  })

  it('403s (does not 500) on Origin: null', async () => {
    const res = await handleAuditPost(makeRequest({origin: 'null'}), ENV)
    expect(res.status).toBe(403)
  })

  it('400s invalid JSON', async () => {
    const res = await handleAuditPost(makeRequest({rawBody: '{nope'}), ENV)
    expect(res.status).toBe(400)
  })

  it('422s when a field is missing', async () => {
    const res = await handleAuditPost(makeRequest({body: {name: 'A B'}}), ENV)
    expect(res.status).toBe(422)
  })

  it('413s an oversized body', async () => {
    const res = await handleAuditPost(makeRequest({rawBody: 'x'.repeat(9_000)}), ENV)
    expect(res.status).toBe(413)
  })

  it('503s with a clear message when the number is not configured', async () => {
    const res = await handleAuditPost(makeRequest(), {})
    expect(res.status).toBe(503)
    const body = (await res.json()) as {error: string}
    expect(body.error).toMatch(/not configured/i)
  })

  it('429s once the per-IP budget is spent', async () => {
    const ip = {'cf-connecting-ip': '192.0.2.55'}
    let last = 0
    for (let i = 0; i < 7; i++) {
      const res = await handleAuditPost(makeRequest({headers: ip}), ENV)
      last = res.status
      if (i < 6) expect(res.status).toBe(200)
    }
    expect(last).toBe(429)
  })

  it('answers 204 and does nothing when the honeypot is filled', async () => {
    const res = await handleAuditPost(makeRequest({body: {...GOOD, company_website: 'spam.example'}}), ENV)
    expect(res.status).toBe(204)
    expect(await res.text()).toBe('')
  })

  it('still works when the honeypot is present but empty', async () => {
    const res = await handleAuditPost(makeRequest({body: {...GOOD, company_website: ''}}), ENV)
    expect(res.status).toBe(200)
  })

  it('stamps every response with a request id and no-store', async () => {
    const res = await handleAuditPost(makeRequest(), ENV)
    expect(res.headers.get('x-request-id')).toBeTruthy()
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('builds a readable transcript', () => {
    expect(buildMessage({...GOOD, source: 'hero'})).toBe(
      'New audit request\nSource: hero\nName: Sameer Khan\nBusiness: Meridian Dental\nBiggest leak: We lose evening enquiries.',
    )
  })
})

describe('notifyOwner (Meta Cloud API)', () => {
  const cloudEnv: Env = {
    ...ENV,
    KAIRVEN_WA_TOKEN: 'tok',
    KAIRVEN_WA_PHONE_ID: '123456',
    KAIRVEN_WA_TEMPLATE: 'new_audit_request',
  }
  const input = {name: 'A', business: 'B', painPoint: 'C', source: 'hero'}

  it('sends an approved template — never free-form text', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response('{"ok":true}', {status: 200}),
    )
    const result = await notifyOwner(cloudEnv, input, 'req-1', fetchImpl as unknown as typeof fetch)

    expect(result).toEqual({sent: true})
    const [url, init] = fetchImpl.mock.calls[0]!
    expect(url).toBe('https://graph.facebook.com/v21.0/123456/messages')
    const payload = JSON.parse(String((init as RequestInit).body))
    expect(payload.type).toBe('template')
    expect(payload.template.name).toBe('new_audit_request')
    // Regression: the old code sent `type: 'text'` to the business's own number,
    // which Meta rejects outside a 24h window. Templates are the only valid path.
    expect(JSON.stringify(payload)).not.toContain('"text":{"preview_url"')
  })

  it('defaults the destination to the business number', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response('{}', {status: 200}),
    )
    await notifyOwner(cloudEnv, input, 'req-2', fetchImpl as unknown as typeof fetch)
    const init = fetchImpl.mock.calls[0]![1] as RequestInit
    const payload = JSON.parse(String(init.body))
    expect(payload.to).toBe('919999999999')
  })

  it('skips the send when no template is configured', async () => {
    const fetchImpl = vi.fn()
    const result = await notifyOwner(
      {...cloudEnv, KAIRVEN_WA_TEMPLATE: undefined},
      input,
      'req-3',
      fetchImpl as unknown as typeof fetch,
    )
    expect(result).toEqual({sent: false, reason: 'no-template'})
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('skips the send when Cloud API credentials are absent', async () => {
    const fetchImpl = vi.fn()
    const result = await notifyOwner(ENV, input, 'req-4', fetchImpl as unknown as typeof fetch)
    expect(result).toEqual({sent: false, reason: 'cloud-api-not-configured'})
  })

  it('reports a rejected send without throwing', async () => {
    const fetchImpl = vi.fn(async () => new Response('{"error":"nope"}', {status: 400}))
    const result = await notifyOwner(cloudEnv, input, 'req-5', fetchImpl as unknown as typeof fetch)
    expect(result).toEqual({sent: false, reason: 'http-400'})
  })

  it('reports a network failure without throwing', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('ECONNRESET')
    })
    const result = await notifyOwner(cloudEnv, input, 'req-6', fetchImpl as unknown as typeof fetch)
    expect(result).toEqual({sent: false, reason: 'network'})
  })

  it('never lets a failing owner notification change the API response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('ECONNRESET')
      }),
    )
    const res = await handleAuditPost(makeRequest(), cloudEnv)
    expect(res.status).toBe(200)
    await new Promise((r) => setTimeout(r, 10))
    vi.unstubAllGlobals()
  })
})

describe('diagnostic scorecard payload', () => {
  const base = {name: 'Sameer Khan', business: 'Meridian Dental', painPoint: 'After-hours leads go cold', source: 'vertical:clinic'}

  it('keeps a valid score and answer summary', () => {
    const input = sanitize({...base, score: 62, answers: 'after_hours:later, booking:manual'})
    expect(input?.score).toBe(62)
    expect(input?.answers).toBe('after_hours:later, booking:manual')
  })

  it('clamps and rounds a score instead of rejecting the lead', () => {
    expect(sanitize({...base, score: 250})?.score).toBe(100)
    expect(sanitize({...base, score: -40})?.score).toBe(0)
    expect(sanitize({...base, score: 66.7})?.score).toBe(67)
  })

  it('drops a non-numeric score without failing the request', () => {
    const input = sanitize({...base, score: 'high'})
    expect(input).not.toBeNull()
    expect(input?.score).toBeUndefined()
  })

  it('drops an answer summary containing markup or newlines', () => {
    const input = sanitize({...base, answers: '<script>alert(1)</script>'})
    expect(input?.answers).toBeUndefined()
  })

  it('caps an over-long answer summary', () => {
    const input = sanitize({...base, answers: 'a:'.repeat(200)})
    expect((input?.answers ?? '').length).toBeLessThanOrEqual(160)
  })

  it('includes the score and answers in the WhatsApp message', () => {
    const input = sanitize({...base, score: 62, answers: 'after_hours:later, booking:manual'})
    const message = buildMessage(input!)
    expect(message).toContain('Leak score: 62/100 (self-reported)')
    expect(message).toContain('Answers: after_hours:later, booking:manual')
    expect(message).toContain('Source: vertical:clinic')
  })

  it('omits both lines when the visitor skipped the scorecard', () => {
    const message = buildMessage(sanitize(base)!)
    expect(message).not.toContain('Leak score:')
    expect(message).not.toContain('Answers:')
  })

  it('still routes a scored payload end to end', async () => {
    const res = await handleAuditPost(
      makeRequest({body: {...base, score: 80, answers: 'after_hours:morning, booking:manual'}}),
      {KAIRVEN_WHATSAPP_NUMBER: '917398948772'} as never,
    )
    expect(res.status).toBe(200)
    const body = (await res.json()) as {redirect: string}
    const decoded = decodeURIComponent(body.redirect)
    expect(decoded).toContain('Leak score: 80/100')
  })
})
