/**
 * The optional standalone Worker adapter is tested directly rather than through
 * a preview server. These unit tests do not establish the active custom-domain
 * target or verify a live deployment.
 *
 * An unknown `/api/*` path must answer JSON, and every published document route
 * must resolve to its own prerendered file rather than the homepage shell.
 */
import {readFileSync} from 'node:fs'
import {describe, expect, it} from 'vitest'
import {API_PATH, handle, wantsHtml, type WorkerEnv} from '../src/worker'
import {DOCUMENTS} from '../src/data/pages'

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
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('serves every published prerendered document when the extensionless asset is missing', async () => {
    const files = Object.fromEntries(
      DOCUMENTS.map((doc) => [
        doc.path === '/' ? 'index.html' : `${doc.path.slice(1)}.html`,
        `<!doctype html><h1>${doc.path}</h1>`,
      ]),
    )
    const withDocuments = env({ASSETS: assets(files)})

    for (const doc of DOCUMENTS) {
      const res = await handle(navigation(doc.path), withDocuments)
      expect(res.status, doc.path).toBe(200)
      expect(await res.text(), doc.path).toContain(`<h1>${doc.path}</h1>`)
    }
    expect(DOCUMENTS).toHaveLength(14)
  })

  it('returns a real 404 for an unknown document instead of the homepage shell', async () => {
    const res = await handle(navigation('/zzz-path-probe-991'), env())
    expect(res.status).toBe(404)
    expect(await res.text()).toBe('not found')
  })

  it('normalises trailing slashes without retrying non-HTML requests', async () => {
    const files = Object.fromEntries(
      DOCUMENTS.map((doc) => [
        doc.path === '/' ? 'index.html' : `${doc.path.slice(1)}.html`,
        `<!doctype html><h1>${doc.path}</h1>`,
      ]),
    )
    const withDocuments = env({ASSETS: assets(files)})
    const slash = await handle(navigation('/services/'), withDocuments)
    expect(slash.status).toBe(200)
    expect(await slash.text()).toContain('<h1>/services</h1>')

    const jsonRequest = new Request('https://kairvenhq.com/services', {
      headers: {accept: 'application/json'},
    })
    const json = await handle(jsonRequest, withDocuments)
    expect(json.status).toBe(404)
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
 * These assertions lock only the optional standalone Worker configuration;
 * they are not evidence of a Worker route or a live deployment.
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
