import type {Plugin} from 'vite'
import {SITE} from './src/data/content'
import {DOCUMENTS} from './src/data/pages'

/**
 * index.html tokens — one source for everything outside the React tree.
 *
 * The noscript fallback, the canonical URL and the `og:*` tags cannot read
 * `SITE`, so the email, phone, WhatsApp number and domain used to be hand-copied
 * into the document. Changing `SITE.email` left four stale literals behind, and
 * nothing failed — the fallback is invisible to anyone with JavaScript.
 *
 * Tokens are substituted at dev start and at build time from the real values.
 * An unknown or misspelled token is a hard error rather than a `{{EMAIL}}`
 * shipped to production, which is the only way this stays true for a year.
 *
 * The build stamp (`kairven-build`) is what makes "the site is live" checkable:
 * it carries the short commit SHA, so the deploy job can compare production
 * against the commit it just shipped instead of trusting an HTTP 200 from a
 * stale cache.
 */

const HOST = SITE.url.replace(/^https?:\/\//, '')

/** Every token index.html is allowed to use. Adding one here is the contract. */
const HOME = DOCUMENTS[0]

export const HTML_TOKENS = {
  SITE_NAME: SITE.name,
  // The homepage document's title and description live in src/data/pages.ts with
  // the other published routes. They used to be literals here and there, which meant the
  // <title> a crawler saw and the one scripts/prerender.mjs wrote could disagree.
  HOME_TITLE: HOME.title,
  HOME_DESCRIPTION: HOME.description,
  SITE_URL: SITE.url,
  SITE_HOST: HOST,
  SITE_EMAIL: SITE.email,
  SITE_PHONE: SITE.phone,
  SITE_PHONE_TEL: SITE.phoneHref,
  SITE_WA_URL: `https://wa.me/${SITE.whatsapp}`,
} as const

export type HtmlToken = keyof typeof HTML_TOKENS

const TOKEN_PATTERN = /\{\{([A-Z0-9_]+)\}\}/g

/** Short SHA, or `dev` when nobody set one. */
export function buildStamp(raw: string | undefined): string {
  const value = (raw ?? '').trim()
  return value ? value.slice(0, 7) : 'dev'
}

/**
 * The commit this build came from.
 *
 * Three build environments set three different variables, and a build that
 * cannot name its own commit cannot be verified after it is uploaded — the
 * verifier would compare production against `dev` and fail a deploy that worked.
 *
 *   KAIRVEN_BUILD_SHA   our own GitHub Actions workflow
 *   CF_PAGES_COMMIT_SHA Cloudflare Pages build environment (Git integration)
 *   GITHUB_SHA          anything else running in Actions
 */
export function resolveBuildSha(env: Record<string, string | undefined> = process.env): string | undefined {
  return env.KAIRVEN_BUILD_SHA ?? env.CF_PAGES_COMMIT_SHA ?? env.GITHUB_SHA
}

/**
 * Pure substitution — exported so it can be unit-tested without a dev server.
 * Throws on a token it does not recognise, which turns a typo into a failed
 * build rather than a broken meta tag in production.
 */
export function renderHtmlTokens(html: string, options: {buildSha?: string} = {}): string {
  const values: Record<string, string> = {...HTML_TOKENS, BUILD_SHA: buildStamp(options.buildSha)}

  const rendered = html.replace(TOKEN_PATTERN, (_match, key: string) => {
    if (!(key in values)) {
      throw new Error(
        `index.html uses {{${key}}}, which is not a known token. ` +
          `Add it to HTML_TOKENS in vite.html-plugin.ts or remove it.`,
      )
    }
    return values[key]!
  })

  // A token that survived substitution means the replacement produced another
  // token (a value containing braces). Refuse to ship it.
  const leftover = rendered.match(TOKEN_PATTERN)
  if (leftover) {
    throw new Error(`Unresolved index.html token(s): ${[...new Set(leftover)].join(', ')}`)
  }

  return rendered
}

export function htmlTokens(): Plugin {
  return {
    name: 'kairven-html-tokens',
    transformIndexHtml(html) {
      return renderHtmlTokens(html, {buildSha: resolveBuildSha()})
    },
  }
}
