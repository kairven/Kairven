import type {IncomingMessage, ServerResponse} from 'node:http'
import {Readable} from 'node:stream'
import {loadEnv, type Connect, type Plugin} from 'vite'
import {handleAuditPost, methodNotAllowed, type Env, type WaitUntilCtx} from './server/whatsapp'

/**
 * Dev/preview shim for the production Pages Function.
 *
 * Production serves `functions/api/route-to-whatsapp.ts` on Cloudflare Pages.
 * Locally nothing compiles that directory, so this middleware mounts the SAME
 * core handler at the same path — the frontend under test is identical in both
 * environments, and the WhatsApp number still comes from the environment rather
 * than the bundle.
 *
 * Configuration comes from the process environment first, then from the `.env`
 * files at the project root (`.env.local`, `.env.<mode>.local`, …). Loading those
 * files is what makes the documented `cp .env.example .env.local` workflow work;
 * before this, only an inline `KAIRVEN_WHATSAPP_NUMBER=… npm run dev` did.
 *
 * Nothing here reaches the client bundle: `loadEnv(..., '')` is scoped to this
 * plugin and its values are never passed to `define`.
 */

const ENDPOINT = '/api/route-to-whatsapp'

type NodeRequestInit = RequestInit & {duplex: 'half'}

/**
 * Keep the Node request as a Web stream. Buffering it here would bypass the
 * shared handler's incremental 8 KiB limit and let a preview request allocate
 * without bound before JSON parsing starts.
 */
function requestBody(req: IncomingMessage): ReadableStream<Uint8Array> {
  return Readable.toWeb(req) as ReadableStream<Uint8Array>
}

function headersFrom(req: IncomingMessage): Headers {
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(key, value)
    else if (Array.isArray(value)) headers.set(key, value.join(', '))
  }
  return headers
}

/** Populated by `configResolved` from the project's `.env` files. */
let fileEnv: Record<string, string> = {}

function envFromSources(): Env {
  const pick = (key: string) => process.env[key] ?? fileEnv[key]
  return {
    KAIRVEN_WHATSAPP_NUMBER: pick('KAIRVEN_WHATSAPP_NUMBER'),
    KAIRVEN_WA_TOKEN: pick('KAIRVEN_WA_TOKEN'),
    KAIRVEN_WA_PHONE_ID: pick('KAIRVEN_WA_PHONE_ID'),
    KAIRVEN_WA_NOTIFY_TO: pick('KAIRVEN_WA_NOTIFY_TO'),
    KAIRVEN_WA_TEMPLATE: pick('KAIRVEN_WA_TEMPLATE'),
    KAIRVEN_WA_TEMPLATE_LANG: pick('KAIRVEN_WA_TEMPLATE_LANG'),
    KAIRVEN_ALLOWED_ORIGINS: pick('KAIRVEN_ALLOWED_ORIGINS'),
    KAIRVEN_TRUST_PROXY_HEADERS: pick('KAIRVEN_TRUST_PROXY_HEADERS'),
  }
}

const middleware: Connect.NextHandleFunction = async (req, res: ServerResponse, next) => {
  const host = req.headers.host ?? 'localhost'
  const rawUrl = req.url ?? '/'

  // Match the exact path (plus an optional query string); a prefix match would
  // also swallow unrelated routes such as /api/route-to-whatsapp-debug.
  let pathname: string
  try {
    pathname = new URL(rawUrl, `http://${host}`).pathname
  } catch {
    return next()
  }
  if (pathname !== ENDPOINT) return next()

  if (req.method !== 'POST') {
    const response = methodNotAllowed()
    res.statusCode = response.status
    response.headers.forEach((value, key) => res.setHeader(key, value))
    res.end(await response.text())
    return
  }

  const init: NodeRequestInit = {
    method: 'POST',
    headers: headersFrom(req),
    body: requestBody(req),
    // Node's Request implementation requires this for streamed bodies. It is
    // ignored by standards-compliant runtimes that already support them.
    duplex: 'half',
  }
  const request = new Request(`http://${host}${rawUrl}`, init)

  const ctx: WaitUntilCtx = {waitUntil: (promise) => void promise.catch(() => {})}
  const response = await handleAuditPost(request, envFromSources(), ctx)

  res.statusCode = response.status
  response.headers.forEach((value, key) => res.setHeader(key, value))
  res.end(await response.text())
}

export function auditEndpoint(): Plugin {
  return {
    name: 'kairven-audit-endpoint',
    configResolved(config) {
      fileEnv = loadEnv(config.mode, config.root, '')
    },
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}
