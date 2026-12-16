#!/usr/bin/env node
/**
 * Verify that production is serving the build we think it is.
 *
 *   node scripts/check-live.mjs                        # https://kairvenhq.com
 *   node scripts/check-live.mjs https://kairvenhq.com <sha>
 *   node scripts/check-live.mjs https://kairvenhq.com <sha> dist/index.html
 *
 * The third argument is the local build. When supplied, the served document is
 * compared against it (build stamp + contact identity), which catches an edge
 * cache still serving the previous release — a 200 that looks like success.
 *
 * Exits 0 only when every check passes. CI runs this straight after deploying,
 * so a deploy that silently did nothing turns the job red within a minute.
 *
 * TWO SETTINGS THIS FILE IS THE ONLY WITNESS TO
 *
 * Both live outside the repository, both fail silently, and both are observed by
 * the same request — a GET of a path that cannot exist, expecting 404.
 *
 *   1. The `www` Dynamic Redirect Rule (zone-level). Once `functions/_middleware.ts`
 *      is deleted, nothing in this repo makes `www` redirect. If the rule is ever
 *      disabled, edited, or lost in a zone migration, `www.kairvenhq.com/services`
 *      serves a 200 duplicate and every other check stays green. Needs a request to
 *      the `www` host with `redirect: 'manual'` — with `follow`, a 200 from `www` and
 *      a 200 from apex are indistinguishable, which is exactly the regression.
 *   2. `not_found_handling` on the Pages project — currently unset, which is what
 *      makes an unknown path a real 404. Set it to Single Page App mode and
 *      `/zzz-path-probe-991` returns `200 index.html` again with no code change at
 *      all.
 *
 * Neither is covered by `npm run verify`, which is offline and cannot see them.
 */
import {readFileSync, existsSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {assessLive, isSettled, readContactEmail} from './live-assessment.mjs'

const baseUrl = (process.argv[2] || process.env.PRODUCTION_URL || 'https://kairvenhq.com').replace(
  /\/+$/,
  '',
)
const expectedSha = process.argv[3] || process.env.GITHUB_SHA || ''
const builtHtmlPath = process.argv[4] || ''

const ATTEMPTS = Number(process.env.CHECK_LIVE_ATTEMPTS ?? 6)
const DELAY_MS = Number(process.env.CHECK_LIVE_DELAY_MS ?? 10_000)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Edge caches revalidate; a first request after upload can still be the old one
 * — or, when Pages is still building the commit, the previous release entirely.
 * Keep asking until the build we are waiting for is the one being served.
 */
async function fetchWithRetry(url, {attempts = ATTEMPTS, expectedSha = ''} = {}) {
  let last = null
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: {'cache-control': 'no-cache', 'user-agent': 'kairven-check-live'},
        redirect: 'follow',
      })
      const body = await res.text()
      last = {status: res.status, html: body}
      // Retry while the edge is handing back something other than our build.
      if (isSettled({status: res.status, html: body, expectedSha})) return last
    } catch (error) {
      last = {status: 0, html: '', error: error instanceof Error ? error.message : String(error)}
    }
    if (attempt < attempts) await sleep(DELAY_MS)
  }
  return last ?? {status: 0, html: ''}
}

let expectedEmail = ''
if (builtHtmlPath) {
  try {
    expectedEmail = readContactEmail(readFileSync(builtHtmlPath, 'utf8'))
  } catch {
    console.error(`check-live: cannot read ${builtHtmlPath} — run \`npm run build\` first`)
    process.exit(1)
  }
}

const home = await fetchWithRetry(`${baseUrl}/`, {expectedSha})

let endpointStatus = 0
try {
  const res = await fetch(`${baseUrl}/api/route-to-whatsapp`, {
    method: 'GET',
    redirect: 'manual',
    headers: {'cache-control': 'no-cache'},
  })
  endpointStatus = res.status
} catch (error) {
  console.error(`check-live: endpoint unreachable — ${error instanceof Error ? error.message : error}`)
}

/**
 * The URLs the build claims to publish, probed for real. Read from the built
 * sitemap so the verifier cannot drift from what was shipped: add a page to
 * SITE_PATHS and it is checked here without touching this file.
 */
async function probeRoutes() {
  if (!builtHtmlPath) return []
  const sitemapPath = join(dirname(builtHtmlPath), 'sitemap.xml')
  if (!existsSync(sitemapPath)) return []
  const xml = readFileSync(sitemapPath, 'utf8')
  const paths = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => {
    try {
      return new URL(m[1].trim()).pathname
    } catch {
      return ''
    }
  })
  const unique = [...new Set(paths.filter((path) => path && path !== '/'))]
  const results = []
  for (const path of unique) {
    try {
      const res = await fetch(`${baseUrl}${path}`, {
        headers: {'cache-control': 'no-cache', 'user-agent': 'kairven-check-live'},
        redirect: 'follow',
      })
      results.push({path, status: res.status})
    } catch {
      results.push({path, status: 0})
    }
  }
  return results
}

const routes = await probeRoutes()

const result = assessLive({
  status: home.status,
  html: home.html,
  endpointStatus,
  expectedSha,
  expectedEmail,
  routes,
})

const width = Math.max(...result.checks.map((c) => c.label.length))
for (const item of result.checks) {
  const mark = item.ok ? 'ok  ' : 'FAIL'
  console.log(`${mark}  ${item.label.padEnd(width)}  ${item.detail}`)
}

if (result.ok) {
  console.log(`\ncheck-live: ${baseUrl} is serving build ${result.stamp}`)
  process.exit(0)
}

console.error(`\ncheck-live: ${baseUrl} is NOT serving the expected build`)
process.exit(1)
