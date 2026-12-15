# Kairven

An AI front desk, lead ledger and search-visibility system for appointment-driven
local businesses in India — clinics, diagnostics labs and home services where a
missed enquiry is a missed booking.

This repository is the marketing site **and** the one server-side endpoint that
matters: `/api/route-to-whatsapp`, which takes the free-diagnostic form and hands
back a WhatsApp deep link without ever putting the business's number in the
client bundle.

React 18 · TypeScript · Vite 5 · Tailwind 4 · GSAP + Lenis · OGL WebGL hero ·
Cloudflare Pages Functions.

---

## Quick start

```bash
npm ci
cp .env.example .env.local        # then set KAIRVEN_WHATSAPP_NUMBER
npm run dev                       # http://localhost:5173
```

Node 20 or newer. Without `KAIRVEN_WHATSAPP_NUMBER` the site renders normally and
the form returns a clear 503 — it does not fail silently.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server, with the API handler mounted as middleware |
| `npm run build` | `tsc --noEmit` + production build (also runs the claims gate) |
| `npm run preview` | Serve `dist/` on :4173 with the same `/api` middleware |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (flat config: TS + react-hooks + jsx-a11y) |
| `npm run test` | Vitest unit tests for the routing core |
| `npm run smoke` | jsdom render + interaction test against the built bundle |
| `npm run verify` | Everything above, in CI order |
| `npm run og:image` | Regenerate the social card + touch icon (optional deps, see below) |

The smoke test needs a bundle first:
`npm run build && npm run smoke:bundle && npm run smoke`.

---

## The WhatsApp endpoint

### Why it exists

A phone number hardcoded in client JavaScript is scraped within days of launch,
and rotating it means a redeploy. The number lives in
`KAIRVEN_WHATSAPP_NUMBER`; the browser posts three fields and receives a link.

### Where the code lives

One implementation, three thin adapters. `server/whatsapp.ts` is runtime-agnostic
Web-standard code; everything else is a shim.

| File | Runtime |
| --- | --- |
| `server/whatsapp.ts` | The only implementation (Request → Response) |
| `functions/api/route-to-whatsapp.ts` | **Cloudflare Pages** — production |
| `api/route-to-whatsapp.ts` | Vercel / Netlify adapter (portability) |
| `vite.audit-plugin.ts` | Dev + preview middleware |

> **Cloudflare-specific:** Pages only compiles Functions from a `functions/`
> directory at the root of the deploy. A route that exists only in `api/` is never
> uploaded — the request falls through `_redirects` to `index.html`, and the form
> receives HTML where it expects JSON. This was a real production bug in an
> earlier revision of this branch; do not "simplify" `functions/` away.

### Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `KAIRVEN_WHATSAPP_NUMBER` | yes | Digits only, with country code. The destination. |
| `KAIRVEN_ALLOWED_ORIGINS` | no | Extra origins allowed to POST, comma separated |
| `KAIRVEN_WA_TOKEN` | no | Meta Cloud API token (owner notifications) |
| `KAIRVEN_WA_PHONE_ID` | no | Cloud API phone number ID |
| `KAIRVEN_WA_TEMPLATE` | no | Pre-approved template name — required with the two above |
| `KAIRVEN_WA_TEMPLATE_LANG` | no | Template language code, default `en` |
| `KAIRVEN_WA_NOTIFY_TO` | no | Override the notification destination |

```bash
npx wrangler pages secret put KAIRVEN_WHATSAPP_NUMBER --project-name kairven
```

Never prefix these with `VITE_` — that inlines them into the client bundle at
build time and undoes the entire point.

### Owner notifications: templates only

Meta rejects free-form text outside an open 24-hour customer-service window, and
there is no such window on the business's own number. So the notification path
requires a **pre-approved template**; if none is configured the endpoint skips the
send and logs why, rather than firing a request that cannot succeed. The visitor
flow never depends on it — they always get the `wa.me` link.

### Threat model, stated honestly

The number is **not** secret from a determined scraper. Any endpoint that returns
a `wa.me` link necessarily contains the number, so one POST reveals it. What the
design actually buys:

- no number in the client bundle or page source;
- rotation is a secret update, not a redeploy;
- no silent third-party traffic — the browser only ever talks to our own origin;
- abuse controls: origin check, honeypot, per-IP rate limit, 8 KB body cap.

The Origin check is CSRF defence, not authentication — it is trivially spoofed by
`curl`, which is why rate limiting exists alongside it. Counters are held in
module memory, so they are per-isolate and best-effort; if the endpoint ever
attracts real abuse, move the counter to a Durable Object or KV. There is a test
for every one of these paths in `tests/whatsapp.test.ts`.

---

## Deploy (Cloudflare Pages)

```bash
npm run build
npx wrangler pages deploy dist --project-name=kairven
```

Run that **from the repository root** so Wrangler finds `./functions`.
`.github/workflows/deploy.yml` does the same on every push to `main` and skips
cleanly if the Cloudflare secrets are absent.

After deploying, verify the endpoint against production — this catches a missing
Functions directory in one command:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://kairven.com/api/route-to-whatsapp
# 405 = the Function is live. 200 with HTML = it is not, and the form is broken.
```

---

## Claims policy

Every number on the site is either a design target, a fact about how the service
works, or a figure a client approved in writing. Nothing else ships.

- `CLAIMS_VERIFIED` in `src/data/content.ts` must be `true`.
- Any string containing `[UNVERIFIED]` fails the production build.
- `RESULT_STORIES` entries require `permissionOnFile: true` **and** a
  `measuredBetween` window, or the build fails.

`vite.schema-plugin.ts` enforces all three at `buildStart`, so a placeholder
cannot reach production by being forgotten. Hero figures are labelled on the page
as design targets and capacity, not client averages — publishing invented
testimonials or unsupported performance claims is misleading advertising under
India's Consumer Protection Act 2019.

To publish a real result: get written permission, add the entry to
`RESULT_STORIES` with the measurement window, and render it in `Origin.tsx`.

## Legal pages

`/privacy` and `/terms` are real, linkable URLs rendered by `src/App.tsx` from
`src/components/Legal.tsx`. The privacy notice describes what this codebase
actually does: three form fields plus a source tag, an IP held briefly for rate
limiting, no cookies, no analytics, no pixels, delivery via WhatsApp, hosting on
Cloudflare, 24-month retention, and an email channel for data requests.

**If you add analytics, a CRM sync or an email list, update that file in the same
commit** — the notice is a description of the system, not marketing copy. Have
counsel review the retention period and the DPDP Act grievance wording before
launch.

---

## SEO / GEO / AEO

- **Structured data is generated, never hand-written.** `vite.schema-plugin.ts`
  builds `ProfessionalService` + `WebSite` + `FAQPage` from `src/data/content.ts`
  and injects it into `index.html` at build time. The FAQ answers and `Offer`
  prices used to be duplicated by hand and drifted silently.
- **`<noscript>` carries the real pitch** — headline, what the service does,
  all three plans with prices, and the contact route. The app is client-rendered,
  so without this the document is an empty div; most LLM and answer-engine
  fetchers do not execute JavaScript.
- `sitemap.xml`, `robots.txt`, canonical URL, OG/Twitter cards and a real
  1200×630 `public/og-image.jpg` are all present.
- Fonts are self-hosted latin-subset woff2, preloaded from `<head>` — no
  third-party font round-trip on the critical path.

Known gap: there is still no prerender/SSG pass. Adding one (so the marketing
sections ship as static HTML) is the single biggest remaining SEO + LCP win.

## Security headers

`public/_headers` applies one catch-all `/*` block — the earlier version scoped
CSP, HSTS and `nosniff` to `/` and `/index.html` only, so every SPA deep link was
served without them. `_headers` does **not** apply to Function responses; the API
sets its own headers on the `Response`.

`script-src` includes `'unsafe-inline'` because the JSON-LD block is inline. To
remove it, emit a sha256 hash of that block in place of the directive (the block
is generated by the schema plugin, so its content is known at build time), and
re-test in a browser with CSP reporting on.

## Performance

Measured on the current build (gzip):

| Asset | Size |
| --- | --- |
| `index.html` | 3.8 KB (structured data included) |
| CSS | 10.5 KB |
| Initial JS (`index` + `motion`) | ~141 KB |
| WebGL field (`ogl`) | 39 KB — lazy, only after the hero enters the viewport |
| Fonts | 84 KB across three files, two preloaded |

`react-countup` was removed in favour of a ~40-line `requestAnimationFrame`
counter (`src/components/ui/CountUpValue.tsx`); it had already caused one
production crash through its CJS default export resolving to a namespace object
under Vite's interop.

## Accessibility

Skip link to `<main id="main">` (focusable), `inert` on the closed mobile sheet so
its links leave the tab order, native `<details>` for the FAQ, `aria-live` on the
demo thread, Radix focus trap in the dialog, visible `:focus-visible` rings, and
`prefers-reduced-motion` checked on every motion path — Lenis is not even
initialised when it is set.

## Testing and CI

`.github/workflows/ci.yml` runs typecheck → lint → unit tests → build → smoke on
every branch and PR, plus an assertion that the deploy artefacts (`functions/`,
`dist/_headers`, `dist/_redirects`, injected JSON-LD) exist.

The smoke test previously failed on a clean checkout (an IIFE bundle cannot read
`import.meta.env`, so the app threw before mounting) and, once fixed, never
exited — the live render loop kept Node alive. Both are fixed: the bundle step
defines `import.meta.env`, and the script closes the jsdom window and exits with
an explicit status.

## Regenerating the social card

```bash
npm i -D @napi-rs/canvas wawoff2   # optional, ~10 MB, not needed to build the site
npm run og:image
```

The generator reads the site's own fonts from `public/fonts` and its colour tokens
from this file's source, so the card cannot drift from the design.

## Layout

See [STRUCTURE.md](./STRUCTURE.md). Short version:

```
server/          the one implementation of the WhatsApp routing
functions/       Cloudflare Pages Function adapter (production)
api/             Vercel/Netlify adapter (portability)
src/components/  sections + ui primitives
src/data/        all copy, pricing, FAQ, claims flag (single source of truth)
src/lib/         gsap config, smooth scroll, store, API client
public/          fonts, headers, redirects, robots, sitemap, OG image
scripts/         smoke harness, OG generator
tests/           vitest unit tests
```

## Licence

Proprietary. All rights reserved — see [LICENSE](./LICENSE).
