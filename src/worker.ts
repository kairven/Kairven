/**
 * Optional standalone Worker adapter.
 *
 * The repository also contains a Cloudflare Pages adapter. This file does not
 * establish which target owns `kairvenhq.com`; confirm the active deployment
 * target before publishing. When explicitly deployed as a Worker, it owns:
 *
 *   1. `/api/route-to-whatsapp` → the shared handler in `server/whatsapp.ts`.
 *   2. Known prerendered documents: retry only a path in `DOCUMENTS` as its own
 *      `.html` file. Unknown paths keep their 404, and unknown `/api/*` paths
 *      return JSON rather than the SPA shell.
 */
import {
  handleAuditPost,
  methodNotAllowed,
  type Env,
  type WaitUntilCtx,
} from '../server/whatsapp'
import {documentFor} from './data/pages'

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
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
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

  // The prerenderer writes one real document per published route (for example
  // `dist/services.html`). Some asset configurations do not resolve that
  // extensionless URL on their own, so retry only a route in DOCUMENTS. Never
  // fall back to index.html for an arbitrary path: that creates a 200 duplicate
  // of the homepage under every invented URL and hides a broken route.
  if (asset.status === 404 && wantsHtml(request)) {
    const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname
    const document = documentFor(pathname)
    if (document) {
      const documentUrl = document.path === '/' ? '/index.html' : `${document.path}.html`
      const prerendered = await env.ASSETS.fetch(
        new Request(new URL(documentUrl, url), {
          method: request.method,
          headers: request.headers,
        }),
      )
      if (prerendered.status === 200) return prerendered
    }
  }

  return asset
}

export default {
  fetch(request: Request, env: WorkerEnv, ctx?: WaitUntilCtx & {waitUntil(p: Promise<unknown>): void}) {
    return handle(request, env, ctx)
  },
}
