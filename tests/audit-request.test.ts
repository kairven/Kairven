import {afterEach, describe, expect, it, vi} from 'vitest'
import {requestAuditRoute, type AuditPayload} from '../src/lib/auditRequest'

const payload: AuditPayload = {
  name: 'Sameer Khan',
  business: 'Meridian Dental',
  painPoint: 'We lose evening enquiries.',
  source: 'hero',
  company_website: '',
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('diagnostic request idempotency', () => {
  it('sends the retry key with the JSON POST', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify({redirect: 'https://wa.me/919999999999?text=hello'}), {
        status: 200,
        headers: {'content-type': 'application/json'},
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await requestAuditRoute(payload, undefined, 'retry-key-123')

    expect(result.ok).toBe(true)
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/route-to-whatsapp')
    expect(new Headers(init?.headers).get('idempotency-key')).toBe('retry-key-123')
    expect(new Headers(init?.headers).get('content-type')).toBe('application/json')
  })

  it('keeps the header optional for existing API clients', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify({redirect: 'https://wa.me/919999999999?text=hello'}), {
        status: 200,
        headers: {'content-type': 'application/json'},
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await requestAuditRoute(payload)

    const init = fetchMock.mock.calls[0]![1]
    expect(new Headers(init?.headers).has('idempotency-key')).toBe(false)
  })
})
