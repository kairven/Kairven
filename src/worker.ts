/**
 * Worker entry — the deploy target the repository is actually connected to.
 *
 * The Cloudflare service `kairven` is a **Worker** with static assets, not a
 * Pages project (its build check is `Workers Builds: kairven`). That is why the
 * connected build ran `wrangler deploy` and failed with "Missing entry-point to
 * Worker script or to assets directory": a Worker needs a `main` script, and the
 * configuration only carried the Pages-only `pages_build_output_dir` field.
 *
 * So this file exists: it is the entry point, and it owns the two things the
 * static asset layer cannot do by itself —
 *
 *   1. `/api/route-to-whatsapp` → the shared, runtime-agnostic handler in
 *      `server/whatsapp.ts` (the same core the Pages and Vercel adapters use).
 *   2. The SPA fallback. Every one of the ten document routes is rendered by
 *      `src/App.tsx`, so an unknown *document* path must return `index.html`
 *      with a 200. Crucially, an unknown `/api/*` path must **not**: returning
 *      HTML where the browser expects JSON is the silent lead-loss bug this
 *      codebase has fixed twice, and it is not coming back through the fallback.
 *
 * `public/_redirects` still describes the same rules for the Pages adapter, but
 * this Worker is the source of truth for what production does.
 */
import {
  handleAuditPost,
  methodNotAllowed,
  type Env,
  type WaitUntilCtx,
} from '../server/whatsapp'

export const API_PATH = '/api/route-to-whatsapp'

type AssetFetcher = {fetch(request: Request): Promise<Response>}

export type WorkerEnv = Env & {ASSETS: AssetFetcher}

/** A request that a browser navigated to, rather than one a script made. */
export function wantsHtml(request: Request): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false
  return (request.headers.get('accept') ?? '').toLowerCase().includes('text/html')
}

/** JSON 404 — never the SPA shell. */
function apiNotFound(): Response {
  return new Response(JSON.stringify({error: 'Not found.'}), {
    status: 404,
    headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'},
  })
}

export async function handle(
  request: Request,
  env: WorkerEnv,
  ctx?: WaitUntilCtx,
): Promise<Response> {
  const url = new URL(request.url)

  if (url.pathname === API_PATH) {
    return request.method === 'POST' ? handleAuditPost(request, env, ctx) : methodNotAllowed()
  }

  // Anything else under /api is a client bug or a probe. Answer it as JSON.
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return apiNotFound()

  const asset = await env.ASSETS.fetch(request)

  // 404 on a document path means "SPA route", not "not found": /services,
  // /pricing and the rest are client-rendered. Everything else keeps its 404.
  if (asset.status === 404 && wantsHtml(request)) {
    const shell = await env.ASSETS.fetch(
      new Request(new URL('/index.html', url), {method: 'GET', headers: request.headers}),
    )
    if (shell.status === 200) return new Response(shell.body, shell)
  }

  return asset
}

export default {
  fetch(request: Request, env: WorkerEnv, ctx?: WaitUntilCtx & {waitUntil(p: Promise<unknown>): void}) {
    return handle(request, env, ctx)
  },
}
