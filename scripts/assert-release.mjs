#!/usr/bin/env node
/**
 * Refuse to publish a build that would repoint the site at the wrong domain.
 *
 *   npm run assert:release                      # against dist/, using SITE.url
 *   PRODUCTION_URL=https://kairvenhq.com npm run assert:release
 *
 * Run it as part of the deploy command, not just in CI:
 *
 *   "deploy": "npm run assert:release && wrangler pages deploy"
 *
 * Why this exists: Cloudflare Pages builds whichever branch the project names
 * as production. If that branch predates the domain cutover, the build is
 * internally consistent — canonical, sitemap and robots all agree — and it
 * uploads cleanly, replacing the published route set with a smaller one on a host
 * the document does not name. Nothing in the upload reports an error.
 *
 * `PRODUCTION_URL` is the external anchor that makes that impossible: it names
 * the domain the artefact is about to be served from, and the build must agree.
 * Set it as a Pages environment variable (see docs/domain-cutover.md).
 *
 * Exits 1 on any failed check. The pure logic lives in release-contract.mjs.
 */
import {existsSync, readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {assertRelease, checkNotFoundDocument} from './release-contract.mjs'

const root = process.cwd()
const read = (file) => readFileSync(resolve(root, file), 'utf8')

function readSiteUrl() {
  const source = read('src/data/content.ts')
  const match = /url:\s*'(https:\/\/[^']+)'/.exec(source)
  if (!match) {
    console.error('assert-release: cannot find `url:` in src/data/content.ts — SITE.url is the source of truth.')
    process.exit(1)
  }
  return match[1]
}

let html, sitemap, robots, llms, notFound
try {
  html = read('dist/index.html')
  sitemap = read('dist/sitemap.xml')
  robots = read('dist/robots.txt')
  llms = read('dist/llms.txt')
} catch {
  console.error('assert-release: dist/ is not built — run `npm run build` first.')
  process.exit(1)
}

try {
  notFound = read('dist/404.html')
} catch {
  notFound = ''
}

const productionUrl = (process.env.PRODUCTION_URL ?? '').trim()
const expectedSha = (
  process.env.KAIRVEN_BUILD_SHA ??
  process.env.CF_PAGES_COMMIT_SHA ??
  process.env.GITHUB_SHA ??
  ''
).trim()

/**
 * The published URLs, straight from the sitemap the build just wrote, each read
 * back from the file the prerenderer was supposed to produce. An empty entry is
 * a URL that exists in the sitemap and nowhere on disk — the soft-404 this
 * contract is meant to refuse.
 */
const documentPaths = [...sitemap.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((match) => {
  try {
    return new URL(match[1]).pathname
  } catch {
    return ''
  }
})
const documents = documentPaths.filter(Boolean).map((path) => {
  const file = path === '/' ? 'dist/index.html' : `dist${path.replace(/\/$/, '')}.html`
  return {path, html: existsSync(resolve(root, file)) ? read(file) : ''}
})

/**
 * `llms.txt` is the file an answer engine reads before it reads a page, so a build
 * that silently drops it — a moved `public/` directory, a `publicDir` override —
 * takes the site out of every assistant index without a single failing page. It is
 * checked here rather than in vitest because only `dist/` proves it was copied.
 */
const llmsCheck = {
  label: 'llms.txt shipped',
  ok: llms.startsWith('# ') && llms.length > 400,
  detail: llms.trim() ? `${llms.length} bytes, one H1` : 'dist/llms.txt is empty',
}
const notFoundCheck = checkNotFoundDocument(notFound)

const result = assertRelease({
  html,
  sitemap,
  robots,
  siteUrl: readSiteUrl(),
  productionUrl,
  expectedSha,
  documents,
})

for (const {label, ok, detail} of [...result.checks, llmsCheck, notFoundCheck]) {
  console.log(`${ok ? '✓' : '✗'} ${label} — ${detail}`)
}

if (!productionUrl) {
  console.log(
    '· PRODUCTION_URL is unset, so the "right domain?" guard did not run. Set it in the build ' +
      'environment to catch a deploy from an older branch.',
  )
}

if (!result.ok || !llmsCheck.ok || !notFoundCheck.ok) {
  const failed = [...result.checks, llmsCheck, notFoundCheck].filter((c) => !c.ok).length
  console.error(`\nassert-release: ${failed} check(s) failed — refusing to publish.`)
  process.exit(1)
}

console.log('\nassert-release: dist/ satisfies the release contract.')
