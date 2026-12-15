import type {IncomingMessage, ServerResponse} from 'node:http'
import type {Connect, Plugin} from 'vite'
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
 * Run `KAIRVEN_WHATSAPP_NUMBER=919999999999 npm run dev` (see .env.example).
 */

const ENDPOINT = '/api/route-to-whatsapp'

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString('utf8')
}

function headersFrom(req: IncomingMessage): Headers {
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(key, value)
    else if (Array.isArray(value)) headers.set(key, value.join(', '))
  }
  return headers
}

function envFromProcess(): Env {
  return {
    KAIRVEN_WHATSAPP_NUMBER: process.env.KAIRVEN_WHATSAPP_NUMBER,
    KAIRVEN_WA_TOKEN: process.env.KAIRVEN_WA_TOKEN,
    KAIRVEN_WA_PHONE_ID: process.env.KAIRVEN_WA_PHONE_ID,
    KAIRVEN_WA_NOTIFY_TO: process.env.KAIRVEN_WA_NOTIFY_TO,
    KAIRVEN_WA_TEMPLATE: process.env.KAIRVEN_WA_TEMPLATE,
    KAIRVEN_WA_TEMPLATE_LANG: process.env.KAIRVEN_WA_TEMPLATE_LANG,
    KAIRVEN_ALLOWED_ORIGINS: process.env.KAIRVEN_ALLOWED_ORIGINS,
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

  const request = new Request(`http://${host}${rawUrl}`, {
    method: 'POST',
    headers: headersFrom(req),
    body: await readBody(req),
  })

  const ctx: WaitUntilCtx = {waitUntil: (promise) => void promise.catch(() => {})}
  const response = await handleAuditPost(request, envFromProcess(), ctx)

  res.statusCode = response.status
  response.headers.forEach((value, key) => res.setHeader(key, value))
  res.end(await response.text())
}

export function auditEndpoint(): Plugin {
  return {
    name: 'kairven-audit-endpoint',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}
