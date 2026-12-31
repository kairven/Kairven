# Project structure

The real layout of the repository, with the reason each file exists. No line
counts — they drift within a week and then the document lies.

```
kairven/
├── src/
│   └── worker.ts                   ← Optional standalone Worker adapter; confirm the active
│                                     deploy target. /api/* → shared handler, with a
│                                     known-document .html retry and JSON API 404s.
├── server/
│   └── whatsapp.ts                 ← THE implementation of WhatsApp routing.
│                                     Runtime-agnostic Request → Response. Pure
│                                     enough to unit-test; every adapter below
│                                     imports this file. Change routing here.
├── functions/
│   ├── _middleware.ts              ← Canonical-host logic + pass-through; API misses
│   │                                 stay JSON. Live www → apex and Pages 404 settings
│   │                                 still require post-deploy probes.
│   └── api/
│       └── route-to-whatsapp.ts    ← Cloudflare Pages adapter (same core); confirm the
│                                     active target before deploying. Pages compiles
│                                     ./functions at the deploy root.
├── api/
│   └── route-to-whatsapp.ts        ← Vercel/Netlify adapter (portability only).
│                                     Same core import; no duplicated logic.
├── vite.audit-plugin.ts            ← Mounts the same core as dev/preview
│                                     middleware so local and production code
│                                     paths are identical.
├── vite.schema-plugin.ts           ← Generates JSON-LD from src/data/content.ts
├── vite.html-plugin.ts             ← index.html tokens: contact identity, canonical,
│                                     og:*, and the build stamp the deploy verifies
│                                     and FAILS the build on unverified claims.
├── src/
│   ├── components/
│   │   ├── ui/                     ← primitives
│   │   │   ├── MagneticButton.tsx     magnetic hover + useSpotlight
│   │   │   ├── Reveal.tsx             scroll-in entrance (reduced-motion aware)
│   │   │   ├── SectionHeading.tsx     index / label / title / lede
│   │   │   └── CountUpValue.tsx       rAF counter (replaced react-countup)
│   │   ├── Navbar.tsx              ← fixed header, mobile sheet (`inert` when shut)
│   │   ├── Hero.tsx                ← LCP section; one GSAP timeline for .hero-in
│   │   ├── HeroMetrics.tsx         ← the four numbers + the "not client averages" caption
│   │   ├── WebGLField.tsx          ← OGL shader, lazy, DPR-capped, pauses off-screen
│   │   ├── TrustStrip.tsx          ← CSS marquee of systems we can connect to
│   │   ├── Page.tsx               ← shell for the routed content pages
│   │   ├── Verticals.tsx          ← clinic / home services / coaching tabs, per-tab flow
│   │   ├── SignalSystem.tsx        ← four-stage path, per-node IntersectionObserver
│   │   ├── OpsConsole.tsx         ← seven-state path + sample workspace board (labelled)
│   │   ├── SandboxDemo.tsx         ← scripted WhatsApp replay (no live API, labelled)
│   │   ├── Architecture.tsx        ← pinned horizontal track, gsap.matchMedia teardown
│   │   ├── Comparison.tsx          ← before/after table
│   │   ├── Pricing.tsx             ← plans + INR/USD toggle
│   │   ├── Origin.tsx              ← founder story + evidence policy (no fake quotes)
│   │   ├── Faq.tsx                 ← native <details>, matches generated FAQPage
│   │   ├── FinalCta.tsx            ← closing call to action
│   │   ├── Footer.tsx              ← contact + legal links (/privacy, /terms)
│   │   ├── Legal.tsx               ← privacy notice and terms (real pages)
│   │   ├── AuditModal.tsx          ← scorecard (browser-scored) → contact → /api/route-to-whatsapp
│   │   ├── LazyAuditModal.tsx      ← imports the dialog only after the CTA opens it
│   │   └── ScrollProgress.tsx      ← hairline progress bar
│   ├── data/
│   │   └── content.ts              ← ALL copy, pricing, FAQ, SITE facts, claims, verticals,
│   │                                 pipeline, scorecard, sample console, work items,
│   │                                 contact facts, PAGE_ROUTES
│   │                                 flag. Single source of truth; JSON-LD is
│   │                                 generated from it.
│   ├── lib/
│   │   ├── gsap.config.ts          ← single plugin registration point
│   │   ├── smoothScroll.ts         ← Lenis ⟷ ScrollTrigger sync, ref-counted
│   │   │                             scroll lock
│   │   ├── useSectionReveal.ts     ← deferred refresh after a lazy section mounts
│   │   ├── auditRequest.ts         ← client half of the API call + error mapping
│   │   ├── store.ts                ← zustand: currency, modal, form, lead source
│   │   └── cn.ts                   ← clsx + tailwind-merge
│   ├── styles/
│   │   ├── global.css              ← @theme tokens + component classes
│   │   └── fonts.css               ← hand-written @font-face rules
│   ├── App.tsx                     ← route order + on-demand diagnostic modal loader
│   ├── main.tsx                    ← entry
│   └── vite-env.d.ts
├── public/
│   ├── fonts/                      ← latin-subset woff2 (two preloaded)
│   ├── _headers                    ← catch-all security headers + cache policy
│   ├── 404.html                    ← noindex error document; not a published route
│   ├── _redirects                  ← intentionally no rewrite rules; documents own routes
│   ├── robots.txt                  ← allow all + sitemap
│   ├── sitemap.xml                 ← all 14 published routes
│   ├── site.webmanifest            ← install metadata
│   ├── apple-touch-icon.png        ← 180×180 (iOS ignores SVG icons)
│   ├── og-image.jpg                ← 1200×630 social card (generated)
│   └── favicon.svg
├── scripts/
│   ├── smoke.mjs                   ← jsdom render + interaction harness
│   ├── check-live.mjs              ← CLI: is production serving this commit?
│   ├── live-assessment.mjs         ← pure verification logic (unit-tested)
│   └── generate-og.mjs             ← regenerates the social card from site tokens
├── tests/
│   ├── whatsapp.test.ts            ← routing, schema, scorecard payload, Cloud API
│   ├── html.test.ts                ← token contract, no contact literals, build stamp
│   ├── live-check.test.mjs         ← every deploy-verification failure mode
│   └── content.test.ts             ← contact identity, leak score, no invented claims
├── .github/workflows/
│   ├── ci.yml                      ← typecheck · lint · test · build · smoke
│   └── deploy.yml                  ← Cloudflare deploy; fails on a skipped deploy,
│                                     then verifies production against the commit
├── index.html                      ← meta, OG, font preload, noscript, schema slot
├── vite.config.ts                  ← alias, plugins, manualChunks
├── vitest.config.ts                ← node environment, tests/** + the Vite `@` alias
├── eslint.config.js                ← flat config: TS + react-hooks + jsx-a11y
├── tsconfig.json                   ← strict; includes src, server, functions, api, tests
├── wrangler.toml                   ← Optional standalone Worker config (main + assets)
├── wrangler.pages.toml             ← Pages-only config; confirm the target before deploying
├── .env.example                    ← every server-side variable, documented
└── package.json
```

## Invariants worth protecting

1. **`server/whatsapp.ts` is the only place routing logic lives.** The three
   adapters are shims. If you find yourself copying sanitisation or validation
   into an adapter, the abstraction has been broken.
2. **`functions/` must exist and must be deployed.** Without it the endpoint 404s
   in production and the only lead-capture path on the site is dead.
3. **`src/data/content.ts` is the single source of copy.** `index.html` gets its
   JSON-LD from it at build time; the FAQ page and the FAQ markup cannot diverge.
4. **The claims gate is not a formality.** `CLAIMS_VERIFIED`, the
   `[UNVERIFIED]` marker scan and the `RESULT_STORIES` permission check all run at
   `buildStart` and stop a production build.
5. **One animation loop.** Lenis is driven by `gsap.ticker`; nothing else may
   start a `requestAnimationFrame` that writes scroll position.
6. **The number never enters `src/`.** Only `/server` reads
   `KAIRVEN_WHATSAPP_NUMBER`, and nothing under `src/` may ever be prefixed
   `VITE_` if it holds a secret.
