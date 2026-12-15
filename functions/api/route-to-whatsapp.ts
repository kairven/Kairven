/**
 * Cloudflare Pages Function — POST /api/route-to-whatsapp
 *
 * IMPORTANT: Pages only compiles Functions from a `functions/` directory at the
 * root of the project being deployed. Files in `api/` are a Vercel convention
 * and are NOT uploaded as Functions — a route that only exists in `api/` falls
 * through `_redirects` to index.html and the browser gets HTML where it expects
 * JSON. That is exactly the bug this file fixes; `api/route-to-whatsapp.ts` is
 * kept as a thin adapter for Vercel/Netlify and shares the same core.
 *
 * Route mapping: functions/api/route-to-whatsapp.ts → /api/route-to-whatsapp
 *
 * Note: `_headers` does NOT apply to Function responses. Every header this route
 * needs is set on the Response itself (see server/whatsapp.ts).
 */

import {
  handleAuditPost,
  methodNotAllowed,
  type Env,
  type WaitUntilCtx,
} from '../../server/whatsapp'

type PagesContext = {
  request: Request
  env: Env
  waitUntil?: (promise: Promise<unknown>) => void
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const ctx: WaitUntilCtx | undefined = context.waitUntil
    ? {waitUntil: (p) => context.waitUntil!(p)}
    : undefined
  return handleAuditPost(context.request, context.env, ctx)
}

export async function onRequestGet(): Promise<Response> {
  return methodNotAllowed()
}
