/**
 * Types for `prerender-document.mjs`.
 *
 * Plain ESM for the same reason as `release-contract.mjs`: it runs during the
 * build, before anything is compiled. Duplicating the logic here would be a
 * second implementation to keep in sync, so this file declares shapes only.
 */

export type PrerenderDocument = {
  path: string
  title: string
  description: string
  /** Rendered FAQs; when present the document also gets a `FAQPage` node. */
  faqs?: readonly {q: string; a: string}[]
}

export type ComposeInput = {
  base: string
  doc: PrerenderDocument
  body: string
  siteUrl: string
  /** The entity node shared with the homepage — see `src/data/schema.ts`. */
  organization?: Record<string, unknown>
}

export function canonicalFor(siteUrl: string, path: string): string
export function setMeta(html: string, key: string, content: string, options?: {optional?: boolean}): string
export function setLink(html: string, rel: string, href: string): string
export function nameOf(doc: PrerenderDocument): string
export function schemaFor(
  doc: PrerenderDocument,
  siteUrl: string,
  organization?: Record<string, unknown>,
): Record<string, unknown>
export function composeDocument(input: ComposeInput): string
export function verifyDocument(input: {html: string; doc: PrerenderDocument; siteUrl: string}): string[]
