/**
 * Types for `release-contract.mjs`.
 *
 * The module is plain ESM because the Cloudflare build environment runs it
 * before any TypeScript compilation exists; this declaration keeps the tests and
 * `tsc --noEmit` honest about its shape without duplicating the logic.
 */

export type ReleaseCheck = {label: string; ok: boolean; detail: string}

export type ReleaseInput = {
  html: string
  sitemap: string
  robots: string
  siteUrl: string
  productionUrl?: string
  expectedSha?: string
  /** One entry per published URL. Empty `html` means the document is missing. */
  documents?: {path: string; html: string}[]
}

export function readLinkHref(html: string, rel: string): string
export function readMetaContent(html: string, key: string): string
export function readSitemapLocs(xml: string): string[]
export function checkNotFoundDocument(html: string): ReleaseCheck
export function canonicalForPath(site: string, path: string): string
export function findUnresolvedTokens(html: string): string[]
export function assertRelease(input: ReleaseInput): {ok: boolean; checks: ReleaseCheck[]}
