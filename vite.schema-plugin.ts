import type {Plugin} from 'vite'
import {
  CLAIMS_VERIFIED,
  FAQS,
  PRICING,
  RESULT_STORIES,
  SITE,
  UNVERIFIED_MARKER,
} from './src/data/content'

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
  return {
    '@type': 'ProfessionalService',
    '@id': `${SITE.url}/#organization`,
    name: SITE.name,
    url: `${SITE.url}/`,
    description: SITE.shortDescription,
    email: SITE.email,
    founder: {'@type': 'Person', name: SITE.founder},
    areaServed: {'@type': 'Country', name: 'India'},
    address: {
      '@type': 'PostalAddress',
      addressLocality: SITE.locality,
      addressRegion: SITE.region,
      postalCode: SITE.postalCode,
      addressCountry: SITE.country,
    },
    knowsAbout: [
      'AI front desk automation',
      'WhatsApp lead response',
      'Local SEO and generative engine optimization',
      'CRM pipeline automation',
    ],
    makesOffer: PRICING.map((plan) => ({
      '@type': 'Offer',
      name: plan.name,
      description: plan.tagline,
      price: String(plan.inr),
      priceCurrency: 'INR',
      url: `${SITE.url}/#pricing`,
      availability: 'https://schema.org/InStock',
    })),
  }
}

function webSiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE.url}/#website`,
    url: `${SITE.url}/`,
    name: SITE.name,
    description: SITE.shortDescription,
    inLanguage: 'en-IN',
    publisher: {'@id': `${SITE.url}/#organization`},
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

export function findClaimProblems(): string[] {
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
  walk({FAQS, PRICING, RESULT_STORIES, SITE}, '')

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
          'Fix the copy in src/data/content.ts, or add the verified facts, then rebuild.',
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
