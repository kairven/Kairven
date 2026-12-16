/**
 * The Worker entry is the thing production actually runs, so it is tested
 * directly rather than through a preview server.
 *
 * Two of these assertions have already earned their keep elsewhere in this
 * codebase: an unknown `/api/*` path must answer JSON (a 200 with the SPA shell
 * is how leads disappear without an error), and the deploy must resolve every
 * document route to `index.html` rather than a 404.
 */
import {readFileSync} from 'node:fs'
import {describe, expect, it} from 'vitest'
import {API_PATH, handle, wantsHtml, type WorkerEnv} from '../src/worker'

const NUMBER = '917398948772'

type Assets = WorkerEnv['ASSETS']

/** Minimal static layer: real files exist, everything else is a 404. */
function assets(files: Record<string, string> = {'index.html': '<!doctype html><div id="root"></div>'}): Assets {
  const calls: string[] = []
  const fetch = async (request: Request) => {
    const path = new URL(request.url).pathname
    calls.push(path)
    const body = files[path.replace(/^\/+/, '')]
    return body === undefined
      ? new Response('not found', {status: 404, headers: {'content-type': 'text/plain'}})
      : new Response(body, {status: 200, headers: {'content-type': 'text/html; charset=utf-8'}})
  }
  return {fetch}
}

const env = (overrides: Partial<WorkerEnv> = {}): WorkerEnv => ({
  KAIRVEN_WHATSAPP_NUMBER: NUMBER,
  ASSETS: assets(),
  ...overrides,
})

const post = (body: unknown, path = API_PATH) =>
  new Request(`https://kairvenhq.com${path}`, {
    method: 'POST',
    headers: {'content-type': 'application/json', origin: 'https://kairvenhq.com'},
    body: JSON.stringify(body),
  })

const navigation = (path: string) =>
  new Request(`https://kairvenhq.com${path}`, {
    method: 'GET',
    headers: {accept: 'text/html,application/xhtml+xml'},
  })

describe('the worker entry', () => {
  it('routes a scored lead to the shared handler', async () => {
    const res = await handle(
      post({
        name: 'Sameer',
        business: 'Meridian Dental',
        painPoint: 'Missed calls after hours',
        source: 'vertical:clinic',
        answers: {afterHours: 'morning'},
        score: 75,
      }),
      env(),
    )
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({redirect: expect.stringContaining('wa.me')})
    expect(res.headers.get('x-request-id')).toBeTruthy()
  })

  it('answers GET on the API with 405, never with a document', async () => {
    const res = await handle(navigation(API_PATH), env())
    expect(res.status).toBe(405)
    expect(res.headers.get('allow')).toBe('POST')
  })

  it('keeps unknown /api paths as JSON 404s', async () => {
    const res = await handle(navigation('/api/anything-else'), env())
    expect(res.status).toBe(404)
    expect(res.headers.get('content-type')).toContain('application/json')
  })

  it('serves the shell for a document route the asset layer does not have', async () => {
    for (const path of ['/services', '/pricing', '/work', '/contact', '/privacy', '/terms']) {
      const res = await handle(navigation(path), env())
      expect(res.status, path).toBe(200)
      expect(await res.text()).toContain('<div id="root">')
    }
  })

  it('does not turn a non-document 404 into the shell', async () => {
    const res = await handle(
      new Request('https://kairvenhq.com/missing.js', {headers: {accept: '*/*'}}),
      env(),
    )
    expect(res.status).toBe(404)
  })

  it('passes real assets straight through', async () => {
    const withFile = env({ASSETS: assets({'index.html': '<!doctype html>', 'robots.txt': 'User-agent: *'})})
    const res = await handle(new Request('https://kairvenhq.com/robots.txt'), withFile)
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('User-agent: *')
  })

  it('returns 503 rather than a shell when the routing number is unset', async () => {
    const res = await handle(
      post({name: 'Sameer', business: 'Meridian Dental', painPoint: 'Missed calls'}),
      env({KAIRVEN_WHATSAPP_NUMBER: undefined}),
    )
    expect(res.status).toBe(503)
  })
/**
 * The Worker is only deployed if `wrangler.toml` says so, and the connected
 * Cloudflare build runs `wrangler deploy` with no arguments. These assertions
 * lock the four keys that made the first deploy fail — or would make it
 * "succeed" while breaking the lead form.
 */
describe('wrangler.toml', () => {
  const config = readFileSync('wrangler.toml', 'utf8')

  it('declares an entry point', () => {
    expect(config).toMatch(/^main\s*=\s*"src\/worker\.ts"/m)
  })

  it('points the asset layer at the build output and binds it', () => {
    expect(config).toMatch(/^directory\s*=\s*"\.\/dist"/m)
    expect(config).toMatch(/^binding\s*=\s*"ASSETS"/m)
  })

  it('lets the Worker decide 404s, and puts /api/* in front of the asset layer', () => {
    expect(config).toMatch(/^not_found_handling\s*=\s*"none"/m)
    expect(config).toMatch(/^run_worker_first\s*=\s*\["\/api\/\*"\]/m)
  })

  it('never carries a Pages-only key alongside main', () => {
    // `wrangler deploy` refuses a config with both; the Pages variant lives in
    // wrangler.pages.toml so the two deploy paths cannot break each other.
    const settings = config
      .split('\n')
      .filter((line) => !line.trim().startsWith('#'))
      .join('\n')
    expect(settings).not.toMatch(/pages_build_output_dir/)
  })
})

})

describe('wantsHtml', () => {
  it('accepts navigations and rejects everything else', () => {
    expect(wantsHtml(navigation('/services'))).toBe(true)
    expect(wantsHtml(new Request('https://x.test/', {method: 'GET', headers: {accept: 'application/json'}}))).toBe(false)
    expect(wantsHtml(new Request('https://x.test/', {method: 'POST', headers: {accept: 'text/html'}}))).toBe(false)
    expect(wantsHtml(new Request('https://x.test/', {method: 'GET'}))).toBe(false)
  })
})
