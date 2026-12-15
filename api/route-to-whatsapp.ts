/**
 * Vercel / Netlify adapter — POST /api/route-to-whatsapp
 *
 * Kept for portability only. The Cloudflare Pages deployment uses
 * `functions/api/route-to-whatsapp.ts`; both import the same core in
 * `server/whatsapp.ts`, so there is one implementation to maintain.
 *
 * Vercel: set `KAIRVEN_WHATSAPP_NUMBER` in Project → Settings → Environment
 * Variables. `export const config = {runtime: 'edge'}` gives the handler the
 * Web-standard Request/Response pair this core expects.
 */

import {handleAuditPost, methodNotAllowed, type Env} from '../server/whatsapp'

export const config = {runtime: 'edge'}

type HandlerRequest = Request & {env?: Env}

export default async function handler(request: HandlerRequest): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed()
  // Vercel Edge exposes env on `process.env`; Cloudflare-style `request.env` is
  // supported too so the same file works behind a compat shim.
  const env: Env = request.env ?? ((globalThis as {process?: {env?: Env}}).process?.env as Env) ?? {}
  return handleAuditPost(request, env)
}
