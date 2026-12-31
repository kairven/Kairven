export type AuditPayload = {
  name: string
  business: string
  painPoint: string
  /** Which CTA produced the lead — `hero`, `pricing:autonomous:inr`, … */
  source: string
  /** Honeypot. People never see it; naive form-fillers fill it in. */
  company_website: string
  /** 0-100 self-reported leak score, when the visitor ran the scorecard. */
  score?: number
  /** Compact answer summary for the four diagnostic questions. */
  answers?: string
}

export type AuditResult = {ok: true; redirect: string} | {ok: false; message: string}

const ENDPOINT = '/api/route-to-whatsapp'

/**
 * Client half of the diagnostic.
 *
 * Posts to a same-origin serverless function and follows the redirect URL it
 * hands back. The diagnostic API request contains the endpoint path and form
 * payload; public contact links may still contain the published business number.
 */
export async function requestAuditRoute(
  payload: AuditPayload,
  signal?: AbortSignal,
  idempotencyKey?: string,
): Promise<AuditResult> {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(idempotencyKey ? {'idempotency-key': idempotencyKey} : {}),
      },
      body: JSON.stringify(payload),
      signal,
    })

    if (res.status === 204) {
      // Honeypot path: pretend it worked, open nothing.
      return {ok: false, message: 'Something went wrong on our side.'}
    }

    if (!res.ok) {
      return {ok: false, message: await messageForStatus(res)}
    }

    const data = (await res.json()) as {redirect?: unknown}
    if (typeof data?.redirect !== 'string' || !/^https:\/\//.test(data.redirect)) {
      return {ok: false, message: 'Routing endpoint returned no destination.'}
    }
    return {ok: true, redirect: data.redirect}
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      return {ok: false, message: 'Request cancelled.'}
    }
    return {ok: false, message: 'Network error — check your connection and retry.'}
  }
}

async function messageForStatus(res: Response): Promise<string> {
  // Server copy is authoritative when it is JSON; these fallbacks cover the
  // case where a proxy or a misconfigured deploy returns HTML instead (which is
  // exactly what a Cloudflare Pages deploy without `functions/` used to do).
  let serverMessage = ''
  try {
    const data = (await res.json()) as {error?: unknown}
    if (typeof data?.error === 'string') serverMessage = data.error
  } catch {
    /* non-JSON body */
  }

  switch (res.status) {
    case 429:
      return 'Too many requests — please try again in a few minutes, or email us.'
    case 413:
      return 'That message is too long. Try a shorter description.'
    case 422:
      return serverMessage || 'Please fill in every field.'
    case 503:
      return 'WhatsApp routing is not live yet — email us and we’ll reply within one business day.'
    default:
      return serverMessage || 'Something went wrong on our side.'
  }
}
