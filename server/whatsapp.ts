/**
 * Server-side WhatsApp routing — the single implementation.
 *
 * This module is runtime-agnostic Web-standard code (Request → Response) so the
 * same logic runs in three places without forking:
 *
 *   functions/api/route-to-whatsapp.ts   Cloudflare Pages Function (production)
 *   api/route-to-whatsapp.ts             Vercel / Netlify adapter (portability)
 *   vite.audit-plugin.ts                 dev + preview middleware (one code path)
 *
 * Nothing in here imports Node built-ins or a framework, which is what keeps it
 * portable — and what makes it unit-testable under vitest's node environment.
 *
 * Threat model, stated honestly:
 *   - The number is NOT secret from a determined scraper. Any endpoint that
 *     hands back a `wa.me` link must contain the number, so one POST reveals it.
 *     What we actually get is: no number in the client bundle, no number in the
 *     page source, rotation without a redeploy, and abuse controls (origin
 *     check, honeypot, per-IP rate limit, body cap) that stop casual harvesting
 *     and stop the form being used as a free spam relay.
 *   - The Origin check is CSRF defence, not authentication. It is spoofable by
 *     anyone using curl; it exists so a random page cannot silently drive the
 *     endpoint from a visitor's browser.
 */

export type Env = {
  KAIRVEN_WHATSAPP_NUMBER?: string
  KAIRVEN_WA_TOKEN?: string
  KAIRVEN_WA_PHONE_ID?: string
  KAIRVEN_WA_NOTIFY_TO?: string
  KAIRVEN_WA_TEMPLATE?: string
  KAIRVEN_WA_TEMPLATE_LANG?: string
  /** Extra allowed origins, comma separated (preview deploys, custom domains). */
  KAIRVEN_ALLOWED_ORIGINS?: string
}

export type WaitUntilCtx = {waitUntil(promise: Promise<unknown>): void}

const LIMITS = {
  name: {max: 80, min: 2},
  business: {max: 120, min: 2},
  painPoint: {max: 600, min: 3},
  source: {max: 48, min: 0},
  answers: {max: 160, min: 0},
} as const

/** 8 KB is generous for three short fields and keeps JSON parsing cheap. */
const MAX_BODY_BYTES = 8 * 1024

/** Per-IP abuse budget. Counters are per-isolate; see note in README. */
const RATE = {burst: 6, burstWindowMs: 10 * 60_000, sustained: 30, sustainedWindowMs: 24 * 60 * 60_000}
const MAX_TRACKED_IPS = 5_000

export type AuditInput = {
  name: string
  business: string
  painPoint: string
  source: string
  /** 0-100 leak score from the four diagnostic answers, when the visitor ran them. */
  score?: number
  /** Compact answer summary, e.g. `after_hours:later, booking:manual, …`. */
  answers?: string
}

const json = (body: unknown, status = 200, extraHeaders: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
  })

/**
 * Strips control characters, zero-width joiners and bidi overrides (all of which
 * are used to smuggle hidden text or break log rendering), collapses whitespace
 * and caps length. Everything is re-encoded with encodeURIComponent before it
 * reaches a URL, so this is defence in depth rather than the only guard.
 */
export function clean(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value
    .normalize('NFC')
    // C0/C1 controls, zero-width + bidi marks, BOM.
    // eslint-disable-next-line no-control-regex -- matching control characters is the intent here.
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

/** Attribution tag from the CTA that opened the modal (hero, pricing:…, footer). */
function cleanSource(value: unknown): string {
  const raw = clean(value, LIMITS.source.max).toLowerCase()
  if (!raw) return 'unknown'
  return /^[a-z0-9:_\-./ ]+$/.test(raw) ? raw : 'unknown'
}

export function sanitize(input: unknown): AuditInput | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, unknown>

  const name = clean(raw.name, LIMITS.name.max)
  const business = clean(raw.business, LIMITS.business.max)
  const painPoint = clean(raw.painPoint, LIMITS.painPoint.max)

  if (name.length < LIMITS.name.min) return null
  if (business.length < LIMITS.business.min) return null
  if (painPoint.length < LIMITS.painPoint.min) return null

  // Optional diagnostic context. Absent or malformed values are dropped rather
  // than rejected — the scorecard is a bonus, never a requirement to reach us.
  const scoreNum = typeof raw.score === 'number' ? raw.score : Number(raw.score)
  const score = Number.isFinite(scoreNum) ? Math.min(100, Math.max(0, Math.round(scoreNum))) : undefined

  const answersRaw = clean(raw.answers, LIMITS.answers.max)
  const answers = /^[a-z0-9_:,\s]+$/i.test(answersRaw) ? answersRaw : ''

  return {
    name,
    business,
    painPoint,
    source: cleanSource(raw.source),
    ...(score === undefined ? {} : {score}),
    ...(answers ? {answers} : {}),
  }
}

/** Digits only: the value is embedded in a wa.me URL path. */
export function normaliseNumber(value: string | undefined): string {
  return (value ?? '').replace(/[^\d]/g, '')
}

export function buildMessage(input: AuditInput): string {
  const lines = [
    'New audit request',
    `Source: ${input.source}`,
    `Name: ${input.name}`,
    `Business: ${input.business}`,
    `Biggest leak: ${input.painPoint}`,
  ]
  if (input.score !== undefined) lines.push(`Leak score: ${input.score}/100 (self-reported)`)
  if (input.answers) lines.push(`Answers: ${input.answers}`)
  return lines.join('\n')
}

export function buildWaLink(number: string, input: AuditInput): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(buildMessage(input))}`
}

// ---------------------------------------------------------------------------
// Origin / CSRF
// ---------------------------------------------------------------------------

function allowedHosts(request: Request, env: Env): Set<string> {
  const hosts = new Set<string>([new URL(request.url).host])
  for (const entry of (env.KAIRVEN_ALLOWED_ORIGINS ?? '').split(',')) {
    const trimmed = entry.trim()
    if (!trimmed) continue
    try {
      hosts.add(new URL(trimmed).host)
    } catch {
      // A malformed entry in configuration must not take the endpoint down.
      console.warn('[route-to-whatsapp] ignoring malformed KAIRVEN_ALLOWED_ORIGINS entry')
    }
  }
  return hosts
}

export type OriginVerdict = 'ok' | 'cross-origin' | 'malformed'

/**
 * Same-origin guard.
 *
 * Returns 'malformed' for values that are present but unparseable — notably the
 * literal string "null" that sandboxed iframes, `file://` documents and some
 * privacy proxies send. The previous implementation called `new URL(origin)`
 * directly, so `Origin: null` threw a TypeError and took the function down with
 * a 500 instead of a clean 403.
 *
 * A missing Origin is allowed: non-browser clients legitimately omit it, and
 * this endpoint is unauthenticated, so the header can only ever be a CSRF
 * speed-bump — never an access control. Rate limiting is what caps abuse.
 */
export function checkOrigin(request: Request, env: Env): OriginVerdict {
  const origin = request.headers.get('origin')
  if (!origin) return 'ok'

  let host: string
  try {
    host = new URL(origin).host
  } catch {
    return 'malformed'
  }
  if (!host) return 'malformed'
  return allowedHosts(request, env).has(host) ? 'ok' : 'cross-origin'
}

// ---------------------------------------------------------------------------
// Rate limiting (best effort, per isolate)
// ---------------------------------------------------------------------------

type Bucket = {hits: number[]}

const buckets = new Map<string, Bucket>()

function sweep(now: number) {
  if (buckets.size <= MAX_TRACKED_IPS) return
  for (const [key, bucket] of buckets) {
    bucket.hits = bucket.hits.filter((t) => now - t < RATE.sustainedWindowMs)
    if (!bucket.hits.length) buckets.delete(key)
  }
  // Still oversized (everything active): drop the oldest entries.
  if (buckets.size > MAX_TRACKED_IPS) {
    const excess = buckets.size - MAX_TRACKED_IPS
    let i = 0
    for (const key of buckets.keys()) {
      if (i++ >= excess) break
      buckets.delete(key)
    }
  }
}

export function clientIp(request: Request): string | null {
  const direct = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-real-ip')
  if (direct) return direct.trim()
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]!.trim()
  return null
}

export type RateVerdict = {allowed: true} | {allowed: false; retryAfter: number}

export function checkRateLimit(request: Request, now = Date.now()): RateVerdict {
  const ip = clientIp(request)
  // No reliable client identity: skip rather than punish every visitor behind
  // a shared "unknown" bucket. Deployments behind Cloudflare always send
  // cf-connecting-ip, and Vercel/Netlify send x-forwarded-for.
  if (!ip) return {allowed: true}

  sweep(now)
  const bucket = buckets.get(ip) ?? {hits: []}
  bucket.hits = bucket.hits.filter((t) => now - t < RATE.sustainedWindowMs)

  const burstHits = bucket.hits.filter((t) => now - t < RATE.burstWindowMs)
  if (burstHits.length >= RATE.burst) {
    const oldest = burstHits[burstHits.length - RATE.burst]!
    return {allowed: false, retryAfter: Math.max(1, Math.ceil((oldest + RATE.burstWindowMs - now) / 1000))}
  }
  if (bucket.hits.length >= RATE.sustained) {
    const oldest = bucket.hits[bucket.hits.length - RATE.sustained]!
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((oldest + RATE.sustainedWindowMs - now) / 1000)),
    }
  }

  bucket.hits.push(now)
  buckets.set(ip, bucket)
  return {allowed: true}
}

/** Test seam: rate-limit counters are module state. */
export function __resetRateLimits() {
  buckets.clear()
}

// ---------------------------------------------------------------------------
// Optional owner notification via the Meta WhatsApp Cloud API
// ---------------------------------------------------------------------------

type NotifyResult = {sent: boolean; reason?: string}

/**
 * Notifies the business owner that a new audit request landed.
 *
 * Meta only accepts free-form text inside an open 24-hour customer service
 * window, and there is no such window on the business's own number — so a
 * notification MUST be a pre-approved template. If no template is configured we
 * skip the send instead of firing a request the API will always reject (the old
 * code sent `type: 'text'` to the business's own number, which could never
 * work, and swallowed the failure).
 */
export async function notifyOwner(
  env: Env,
  input: AuditInput,
  requestId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<NotifyResult> {
  const token = env.KAIRVEN_WA_TOKEN
  const phoneId = env.KAIRVEN_WA_PHONE_ID
  const template = env.KAIRVEN_WA_TEMPLATE
  const number = normaliseNumber(env.KAIRVEN_WHATSAPP_NUMBER)
  const to = normaliseNumber(env.KAIRVEN_WA_NOTIFY_TO) || number

  if (!token || !phoneId) return {sent: false, reason: 'cloud-api-not-configured'}
  if (!to) return {sent: false, reason: 'no-destination'}
  if (!template) {
    console.warn(
      `[route-to-whatsapp] ${requestId} Cloud API credentials set without KAIRVEN_WA_TEMPLATE — skipping owner notification (Meta rejects free-form text outside the 24h window)`,
    )
    return {sent: false, reason: 'no-template'}
  }

  const body = JSON.stringify({
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name: template,
      language: {code: env.KAIRVEN_WA_TEMPLATE_LANG || 'en'},
      components: [
        {
          // Four parameters exactly — an approved template rejects extras, so
          // the leak score travels in the wa.me body rather than here.
          type: 'body',
          parameters: [
            {type: 'text', text: input.name.slice(0, 60)},
            {type: 'text', text: input.business.slice(0, 60)},
            {type: 'text', text: input.painPoint.slice(0, 120)},
            {type: 'text', text: input.source.slice(0, 48)},
          ],
        },
      ],
    },
  })

  try {
    const res = await fetchImpl(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: 'POST',
      headers: {authorization: `Bearer ${token}`, 'content-type': 'application/json'},
      body,
      signal: AbortSignal.timeout(4_000),
    })
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      console.error(
        `[route-to-whatsapp] ${requestId} Cloud API rejected the owner notification`,
        res.status,
        detail.slice(0, 300),
      )
      return {sent: false, reason: `http-${res.status}`}
    }
    return {sent: true}
  } catch (err) {
    console.error(`[route-to-whatsapp] ${requestId} Cloud API request failed`, err)
    return {sent: false, reason: 'network'}
  }
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

function requestId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `req_${Date.now().toString(36)}`
  }
}

async function readJson(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get('content-length') ?? '0')
  if (declared > MAX_BODY_BYTES) throw new RangeError('body-too-large')

  const text = await request.text()
  if (text.length > MAX_BODY_BYTES) throw new RangeError('body-too-large')
  return JSON.parse(text)
}

export async function handleAuditPost(
  request: Request,
  env: Env,
  ctx?: WaitUntilCtx,
): Promise<Response> {
  const id = requestId()
  const trailers = {'x-request-id': id}

  const origin = checkOrigin(request, env)
  if (origin !== 'ok') {
    console.warn(`[route-to-whatsapp] ${id} rejected origin (${origin})`)
    return json({error: 'Origin not allowed.'}, 403, trailers)
  }

  let body: unknown
  try {
    body = await readJson(request)
  } catch (err) {
    const tooLarge = err instanceof RangeError
    return json(
      {error: tooLarge ? 'That request was too large.' : 'Invalid JSON body.'},
      tooLarge ? 413 : 400,
      trailers,
    )
  }

  // Honeypot: a real browser leaves this empty. Answer 204 and do nothing so
  // automation gets no feedback about which control caught it.
  if (typeof (body as Record<string, unknown>)?.company_website === 'string') {
    const trap = (body as Record<string, unknown>).company_website as string
    if (trap.trim() !== '') {
      console.info(`[route-to-whatsapp] ${id} honeypot tripped`)
      return new Response(null, {status: 204, headers: trailers})
    }
  }

  const input = sanitize(body)
  if (!input) {
    return json({error: 'Name, business and biggest leak are all required.'}, 422, trailers)
  }

  const rate = checkRateLimit(request)
  if (!rate.allowed) {
    return json(
      {error: 'Too many requests. Please try again in a few minutes, or email us.'},
      429,
      {...trailers, 'retry-after': String(rate.retryAfter)},
    )
  }

  const number = normaliseNumber(env.KAIRVEN_WHATSAPP_NUMBER)
  if (!number) {
    console.error(
      `[route-to-whatsapp] ${id} KAIRVEN_WHATSAPP_NUMBER is not configured — set it with: npx wrangler pages secret put KAIRVEN_WHATSAPP_NUMBER --project-name kairven`,
    )
    return json({error: 'Routing is not configured yet.'}, 503, trailers)
  }

  // Fire-and-forget: a slow or failing Meta call must never delay the visitor
  // or change the outcome of the request.
  const notify = notifyOwner(env, input, id).catch((err) => {
    console.error(`[route-to-whatsapp] ${id} notifyOwner threw`, err)
    return {sent: false as const}
  })
  if (ctx?.waitUntil) ctx.waitUntil(notify)
  else void notify

  console.info(`[route-to-whatsapp] ${id} routed`, {source: input.source})

  // No PII is echoed back: the browser already holds what the user typed.
  return json({redirect: buildWaLink(number, input)}, 200, trailers)
}

/** GET/HEAD must not hint at the number. */
export function methodNotAllowed(allow = 'POST'): Response {
  return new Response(JSON.stringify({error: 'Method not allowed.'}), {
    status: 405,
    headers: {'content-type': 'application/json; charset=utf-8', allow, 'cache-control': 'no-store'},
  })
}
