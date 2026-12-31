import {readFileSync, readdirSync} from 'node:fs'
import {join} from 'node:path'
import type {Plugin} from 'vite'
import * as content from './src/data/content'
import * as pages from './src/data/pages'
import * as industries from './src/data/industries'
import {ORGANIZATION_ID, offersNode, organizationNode} from './src/data/schema'

const {
  CLAIMS_VERIFIED,
  FAQS,
  RESULT_STORIES,
  SITE,
  UNVERIFIED_MARKER,
} = content

const contentClaims = Object.fromEntries(
  Object.entries(content).filter(([key]) => key !== 'UNVERIFIED_MARKER'),
)

/** Hardcoded copy can bypass the data-module scan, so include the files that ship it. */
function publishedSources(): Record<string, string> {
  const files = ['index.html', 'public/404.html', 'public/llms.txt', 'src/App.tsx']
  const collect = (directory: string) => {
    for (const entry of readdirSync(directory, {withFileTypes: true})) {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) collect(path)
      else if (entry.isFile() && entry.name.endsWith('.tsx')) files.push(path)
    }
  }
  collect('src/components')
  return Object.fromEntries(files.map((file) => [file, readFileSync(file, 'utf8')]))
}

/**
 * Two jobs, one plugin:
 *
 * 1. BUILD THE STRUCTURED DATA FROM `src/data/content.ts`.
 *    The FAQ answers and the `Offer` prices used to be hand-copied into
 *    index.html with a comment begging the next person to keep both in sync.
 *    Google penalises FAQPage markup that disagrees with the visible page, and a
 *    price edit in one place silently rotted the other. Now there is exactly one
 *    source and the JSON-LD is generated from it on every build and dev start.
 *
 * 2. FAIL THE BUILD WHEN UNVERIFIED CLAIMS ARE PRESENT.
 *    A dev-only console.warn is not a control. If the claims flag is false, a
 *    leftover [UNVERIFIED] marker exists, or a client story has no written
 *    permission and measurement window, the production build stops.
 */

const MARKUP_PLACEHOLDER = '<!--app-schema-->'

function orgSchema() {
  // Identity comes from src/data/schema.ts so the homepage and every prerendered
  // route publish the same entity; the plan prices are added here because the
  // homepage is the only page that also sells them.
  return {...organizationNode(), ...offersNode()}
}

function webSiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE.url}/#website`,
    url: `${SITE.url}/`,
    name: SITE.name,
    description: SITE.shortDescription,
    inLanguage: 'en-IN',
    publisher: {'@id': ORGANIZATION_ID},
  }
}

function faqSchema() {
  return {
    '@type': 'FAQPage',
    '@id': `${SITE.url}/#faq`,
    isPartOf: {'@id': `${SITE.url}/#website`},
    mainEntity: FAQS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {'@type': 'Answer', text: item.a},
    })),
  }
}

/**
 * Escapes the characters that can terminate a <script> block early, so a stray
 * "</script>" in future copy cannot break out of the JSON-LD element.
 */
export function escapeForScriptTag(json: string): string {
  return json
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

export function buildSchema(): string {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [orgSchema(), webSiteSchema(), faqSchema()],
  }
  return escapeForScriptTag(JSON.stringify(graph))
}

export function findClaimProblems(
  extraClaims: Record<string, unknown> = {},
  sources: Record<string, string> = publishedSources(),
): string[] {
  const problems: string[] = []

  if (!CLAIMS_VERIFIED) {
    problems.push(
      'CLAIMS_VERIFIED is false — the copy in src/data/content.ts has not been signed off for publication.',
    )
  }

  // Deep scan of every exported string for the build-breaking marker.
  const walk = (value: unknown, path: string) => {
    if (typeof value === 'string') {
      if (value.includes(UNVERIFIED_MARKER)) problems.push(`Unverified claim marker at content${path}`)
      return
    }
    if (Array.isArray(value)) {
      value.forEach((item, i) => walk(item, `${path}[${i}]`))
      return
    }
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        walk(child, `${path}.${key}`)
      }
    }
  }
  // Scan every published data module, not just the collections used by the
  // homepage schema. The marker constant itself is excluded to avoid flagging
  // the scanner's own sentinel. `extraClaims` is a test seam for regression
  // fixtures; production always scans the real modules and published sources above.
  walk({...contentClaims, ...pages, ...industries, ...extraClaims}, '')
  for (const [file, source] of Object.entries(sources)) {
    if (source.includes(UNVERIFIED_MARKER)) problems.push(`Unverified claim marker at ${file}`)
  }

  RESULT_STORIES.forEach((story, i) => {
    if (!story.permissionOnFile) {
      problems.push(`RESULT_STORIES[${i}] has no written permission on file (permissionOnFile: false).`)
    }
    if (!story.measuredBetween.trim()) {
      problems.push(`RESULT_STORIES[${i}] is missing the measurement window (measuredBetween).`)
    }
  })

  return problems
}

export function schemaPlugin(): Plugin {
  let isProduction = false
  let warn: (message: string) => void = (message) => console.warn(message)

  return {
    name: 'kairven-schema-and-claims',

    configResolved(config) {
      isProduction = config.command === 'build' && config.mode === 'production'
      warn = (message) => config.logger.warn(message)
    },

    buildStart() {
      if (!isProduction) return
      const problems = findClaimProblems()
      if (!problems.length) return
      this.error(
        [
          '',
          'Production build blocked: unverified marketing claims.',
          ...problems.map((p) => `  • ${p}`),
          '',
          'Fix the flagged copy in the data modules or published components, or add verified facts, then rebuild.',
          'See README → "Claims policy".',
          '',
        ].join('\n'),
      )
    },

    transformIndexHtml(html) {
      if (!html.includes(MARKUP_PLACEHOLDER)) {
        warn(`index.html is missing the ${MARKUP_PLACEHOLDER} placeholder — structured data was not injected.`)
        return html
      }
      return {
        html: html.replace(MARKUP_PLACEHOLDER, ''),
        tags: [
          {
            tag: 'script',
            attrs: {type: 'application/ld+json'},
            children: buildSchema(),
            injectTo: 'head',
          },
        ],
      }
    },
  }
}
