# Kairven

The revenue operations engine for growing businesses: an AI front desk, one lead
ledger and a search presence that clinics, diagnostics labs and home-service
operators actually run on — so an enquiry at 11:40pm becomes a booking at 11:41pm.

This repository is the marketing site **and** the one server-side endpoint that
matters: `/api/route-to-whatsapp`, which takes the diagnostic and hands back a
WhatsApp deep link. The public business line (+91 73989 48772) is published on
purpose — the front desk answering it is the demonstration — while the deep link
is still assembled server-side so the number can be rotated, and the form cannot
be used as a free spam relay.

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
| `npm run build` | `tsc --noEmit`, production build (claims gate), then the prerender pass |
| `npm run prerender` | Re-run just the prerender pass against an existing `dist/` |
| `npm run preview` | Serve `dist/` on :4173 with the same `/api` middleware |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (flat config: TS + react-hooks + jsx-a11y) |
| `npm run test` | Vitest unit tests: routing, middleware, prerender composition, release contract |
| `npm run smoke` | jsdom render + interaction test against the built bundle |
| `npm run check:live` | Verify production is serving the build you think it is |
| `npm run verify` | Everything above, in CI order |
| `npm run og:image` | Regenerate the social card + touch icon (optional deps, see below) |

The smoke test needs a bundle first:
`npm run build && npm run smoke:bundle && npm run smoke`.

---

## What the page argues

The page is ordered as a funnel, not a brochure: self-select, understand the
system, see it running, check the stack, then price it.

| # | Section | Component | Job |
| --- | --- | --- | --- |
| 01 | For your business | `Verticals.tsx` | Three verticals, three real weeks. The visitor finds their own inbox in the first line. |
| 02 | The system | `SignalSystem.tsx` | Capture → intent → response → ledger, as one path. |
| 03 | The console | `OpsConsole.tsx` | The seven-state path and the operating picture the owner sees. |
| 04 | Live demo | `SandboxDemo.tsx` | The same system as the customer experiences it, scripted and labelled. |
| 05 | Stack | `Architecture.tsx` | Four layers, each with its failure mode and its default tooling. |
| 06 | Comparison | `Comparison.tsx` | Agent, chatbot, DIY stack — the alternatives named honestly. |
| 07 | Pricing | `Pricing.tsx` | Signal / Autonomous / Compound, INR and USD. |
| 08 | Origin | `Origin.tsx` | Who builds it, and the evidence policy. |
| 09 | FAQ | `Faq.tsx` | Objections, as native `<details>`, mirrored in JSON-LD. |

Nine further routes exist because the domain already served them: `/services` (stack +
comparison), `/pricing`, `/work` (six live deployments), `/about`, `/audit` (the scorecard
as a page), `/contact` (Calendly, phone, WhatsApp, MSME registration) and `/faq`, plus
`/privacy` and `/terms`. They share one shell (`src/components/Page.tsx`), one header
pattern and the same footer, so they cost a fraction of a separate site.

### Three rules enforced by tests, not intentions

1. **No invented arithmetic.** No "34% more bookings", no "₹15K/month lost", no
   invented client names. Outcome claims live behind `CLAIMS_VERIFIED`; the
   verticals say what changes in the flow instead of what it is worth.
   (`tests/content.test.ts`)
2. **Illustrative interfaces say so.** The console is a *sample workspace* and is
   labelled in the UI; the scripted WhatsApp replay is labelled too. Neither is
   presented as a client's live data.
3. **The scorecard says what it scores.** Four single-tap questions, scored in
   the browser from the visitor's own answers — "this is not a scan of your
   website", stated in the modal. 0-100, normalised over the questions answered,
   attached to the WhatsApp message as `Leak score` and `Answers`.

### What was taken from the reference design, and what was refused

The brief was a teardown of `vanguard-ix-v2.html`. Adopted: vertical
self-selection, the one-enquiry-seven-states path, per-layer tooling, an
operating-picture section, and a founder section with a local story. Refused,
each for a specific reason:

| In the reference | Here | Why |
| --- | --- | --- |
| "Scan any website in 60 seconds" that runs five fake progress lines | Four-question scorecard | A static page cannot inspect another site. The reference's report was generated by a seeded PRNG from the domain string — indefensible if a prospect checks it. |
| "Real-time view … for a local business in Kanpur" with named businesses and rupee values | Labelled sample workspace, anonymous cards | That is a fabricated case study, not a demo. |
| `34% more bookings`, `₹15K/month lost`, `↑ 23% vs last week` | Flow-level statements | Numbers an agency cannot defend invite refunds and complaints. |
| `cursor: none` globally, scanlines always on | Native cursor, motion gated by `prefers-reduced-motion` | Hiding the cursor breaks usability for low-vision and motor-impaired visitors, and CSS cannot restore it. |
| three.js r128 from cdnjs, Orbitron/Space Grotesk from Google Fonts | Self-hosted fonts, `OGL` in the hero, no runtime CDN | Third-party requests leak visitor IPs and add a blocking dependency; the site's own fonts are subset and preloaded. |

### Contact details

| Channel | Value | Where it lives |
| --- | --- | --- |
| Email | sameer@kairvenhq.com | `SITE.email` — footer, legal pages, CTA fallbacks |
| Phone | +91 73989 48772 | `SITE.phone` / `SITE.phoneHref` |
| WhatsApp | 917398948772 | `SITE.whatsapp` → `whatsappLink()`, and `KAIRVEN_WHATSAPP_NUMBER` for routing |

`tests/content.test.ts` asserts these are valid and consistent with each other,
and `scripts/smoke.mjs` asserts the footer links actually point at them.

---

## The WhatsApp endpoint

### Why it exists

The number is public; the **routing** is not. Every CTA still posts to this
endpoint and receives a link, which buys four things a `wa.me` constant cannot:

- the destination lives in `KAIRVEN_WHATSAPP_NUMBER`, so changing or rotating it
  is a secret update, not a redeploy;
- the browser never talks to a third party to open a thread — same-origin POST,
  then a navigation;
- origin check, honeypot, per-IP rate limit and an 8 KB body cap apply to every
  message that reaches the business;
- the lead arrives with attribution: which CTA produced it, and (when the visitor
  ran the four-question scorecard) a 0-100 leak score and the answers behind it.

The number is also rendered directly in the hero, footer and closing CTA as a
`tel:` link and a WhatsApp link, because a business that answers its own WhatsApp
should not hide the number it answers on. If you ever reverse that decision,
delete `phone`/`whatsapp` from `SITE` — the endpoint keeps working either way.

### Where the code lives

One implementation, three thin adapters. `server/whatsapp.ts` is runtime-agnostic
Web-standard code; everything else is a shim.

| File | Runtime |
| --- | --- |
| `server/whatsapp.ts` | The only implementation (Request → Response) |
| `src/worker.ts` | **Cloudflare Worker** — the production entry: `/api/route-to-whatsapp` plus the SPA fallback |
| `functions/api/route-to-whatsapp.ts` | Cloudflare Pages adapter (same core) |
| `functions/_middleware.ts` | **Canonical host + SPA fallback** — 301/308 `www` → apex, and the shell for an unknown document path. Calls `next()` first so real assets keep their `_headers`. |
| `scripts/prerender.mjs` | **Ten routes → ten documents.** Renders the app with `renderToString` per route, rewrites the head, writes `dist/<route>/index.html`. Runs as the last step of `npm run build`. |
| `scripts/prerender-ssr.tsx` | The prerender entry point — the app, rendered without a browser. |
| `scripts/prerender-document.mjs` | The pure half: head composition, per-page JSON-LD, and the checks every document must pass. |
| `src/data/pages.ts` | Per-route `<title>` and description (unique, one place) plus the `PAGE_META` headers the components render. |
| `public/_routes.json` | Keeps Pages Functions off `/assets/*`, `/fonts/*` and the icons, so a page view costs one invocation instead of a dozen. |
| `server/www.ts` | The pure redirect logic behind that middleware (unit-tested) |
| `api/route-to-whatsapp.ts` | Vercel / Netlify adapter (portability) |
| `vite.audit-plugin.ts` | Dev + preview middleware |

> **Why there is a Worker entry.** The Cloudflare service this repository is
> connected to (`Workers Builds: kairven`) is a Worker with static assets, not a
> Pages project. A Worker deploy needs `main` and an assets directory; with only
> the Pages-style `pages_build_output_dir` in the config it failed with
> *"Missing entry-point to Worker script or to assets directory"* even though
> `dist/` had built fine. `src/worker.ts` is that entry, and it exists so the
> fallback can be explicit: an unknown `/api/*` path returns JSON 404, never the
> SPA shell — returning HTML where the browser expects JSON is the silent
> lead-loss bug this codebase has now fixed twice.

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
npx wrangler secret put KAIRVEN_WHATSAPP_NUMBER     # Worker (production)
```

**Production is the Pages project, and it has its own copy of these variables.** Functions read
`env.KAIRVEN_WHATSAPP_NUMBER` from the Pages project (`kairven`), not from the Worker — and the
endpoint degrades loudly rather than silently: with the variable unset it logs
`KAIRVEN_WHATSAPP_NUMBER is not configured` and returns `503 {"error":"Routing is not configured yet."}`,
so the visitor's diagnostic stops with a visible error instead of a link to nowhere.

Before deleting the legacy `kairven` Worker (the deployment that serves nothing — no routes, no
custom domain), confirm the Pages copy exists:

```bash
npx wrangler pages secret list --project-name kairven     # must list KAIRVEN_WHATSAPP_NUMBER
```

Set it first if it is missing. Deleting the Worker with the Pages variable unset is how the
diagnostic form becomes a 503 in production while every test stays green — nothing in this
repository can see the difference.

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

- no routing logic in the client — changing the destination is a secret update,
  not a redeploy;
- the published number can be swapped for a tracking number without a rebuild;
- no silent third-party traffic — the browser only ever talks to our own origin;
- abuse controls: origin check, honeypot, per-IP rate limit, 8 KB body cap.

The Origin check is CSRF defence, not authentication — it is trivially spoofed by
`curl`, which is why rate limiting exists alongside it. Counters are held in
module memory, so they are per-isolate and best-effort; if the endpoint ever
attracts real abuse, move the counter to a Durable Object or KV. There is a test
for every one of these paths in `tests/whatsapp.test.ts`.

---

## Deploy (Cloudflare Worker → kairvenhq.com)

The production domain is **kairvenhq.com**, and it already had ten indexed URLs before this
build existed. Every one of them is a real route (`src/data/content.ts` → `PAGE_ROUTES`,
`public/_redirects`, `public/sitemap.xml`), because replacing them with a one-page site
would have turned `/services`, `/pricing` and `/audit` into soft-404s. The full step-by-step,
including preflight DNS checks and rollback, is in
[`docs/domain-cutover.md`](docs/domain-cutover.md).

```bash
npm run deploy        # builds, asserts the release contract, then wrangler deploy
```

That is the whole command, and it is also what the connected Cloudflare build
should run. It reads `wrangler.toml`: entry `src/worker.ts`, assets `./dist`,
binding `ASSETS`. Run it **from the repository root**.

`npm run deploy` first runs `npm run assert:release`, which refuses to publish a
build whose canonical, `og:url`, sitemap and `robots.txt` do not name the domain
it is being served from (`PRODUCTION_URL`) or whose document carries no commit
stamp. That gate exists because a build from a pre-cutover branch is internally
consistent and uploads cleanly — it would simply repoint ten indexed URLs at a
host that does not answer, and nothing in the upload would complain.

If `kairvenhq.com` turns out to sit on a **Pages** project instead, the same
build deploys there with the Pages config:

```bash
npm run deploy:pages   # assert:release && wrangler pages deploy dist --config wrangler.pages.toml
```

### The workflow will not lie to you

`.github/workflows/deploy.yml` makes two guarantees, because the previous version
failed at both:

1. **A skip is a failure.** If `CLOUDFLARE_API_TOKEN` or `CLOUDFLARE_ACCOUNT_ID`
   is missing, the job exits non-zero with the exact `gh secret set` commands.
   Before, it logged a notice, skipped the upload and reported success — which is
   how a merged site sat six days behind `main` without anyone noticing. To build
   without deploying (forks, a secrets-less trial), dispatch it explicitly:

   ```bash
   gh workflow run deploy.yml -f dry_run=true
   ```

2. **The deploy is not done until production agrees.** The last step runs
   `scripts/check-live.mjs`, which fetches the live site and asserts four things:

   | Check | Catches |
   | --- | --- |
   | homepage 200 | the site being down entirely |
   | `<meta name="kairven-build">` equals the short SHA just pushed | an edge cache still serving the previous release |
   | served document's `mailto:` matches the built one | a stale or partially uploaded deploy |
   | `GET /api/route-to-whatsapp` → **405** | the Worker entry not receiving API traffic — the form getting HTML instead of a `wa.me` link, with no error anywhere |
   | every URL in the built sitemap → **200** | a route dropped in the deploy — the seven URLs the domain already ranked for becoming 404s |

### Verifying by hand

```bash
npm run build                      # stamps <meta name="kairven-build" content="dev">
npm run check:live                 # against https://kairvenhq.com
npm run check:live -- https://kairvenhq.com $(git rev-parse --short HEAD) dist/index.html
```

`node scripts/check-live.mjs <url> [sha] [dist/index.html]` exits non-zero on any
failure, so it belongs in a smoke checklist as much as in CI. The logic it uses
is pure and unit-tested in `tests/live-check.test.mjs` — a verifier that passes
when the deploy failed is worse than no verifier.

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
`src/components/Legal.tsx`. The notice describes what this codebase actually
does: three contact fields, a source tag, the four scorecard answers and the
resulting 0–100 score when the visitor runs them, an IP held briefly for rate
limiting, no cookies from the diagnostic endpoint, Google Tag Manager (including
any cookies or usage data set by its configured tags), delivery via WhatsApp,
hosting on Cloudflare, 24-month retention, and an email channel for data requests.

It is written for **four regimes at once**, because the business sells into
India, the UK, the EU, the Gulf, Australia and North America: the DPDP Act 2023
(with the Data Protection Board as the escalation path), UK GDPR and the ICO, EU
GDPR and the member-state authorities, the Privacy Act 1988 and the OAIC, and
CCPA/CPRA rights for California — plus an international-transfers section naming
Meta, Google and Cloudflare. `/terms` keeps a consumer-rights carve-out so the Indian
governing-law clause cannot be read as waiving non-excludable rights elsewhere.

Each of those is asserted in `scripts/smoke.mjs`, so deleting a regime from the
notice fails the build.

**If you add analytics, a CRM sync or an email list, update that file in the same
commit** — the notice is a description of the system, not marketing copy. It is
still marked *draft pending counsel review*, which is accurate: it has not been
reviewed by a lawyer.

---

## SEO / GEO / AEO

- **Structured data is generated, never hand-written.** `vite.schema-plugin.ts`
  builds `ProfessionalService` + `WebSite` + `FAQPage` from `src/data/content.ts`
  and injects it into `index.html` at build time. The FAQ answers and `Offer`
  prices used to be duplicated by hand and drifted silently.
- **Every route is prerendered** — `scripts/prerender.mjs` server-renders the app
  per route and writes the markup into each document, so the pitch, the plans with
  prices and the contact route are in the HTML rather than behind JavaScript. The
  smoke test hydrates all ten documents and fails on any mismatch. The `<noscript>` fallback is gone: it was homepage copy under every
  title, and the rendered markup replaces it. `src/main.tsx` hydrates what is
  already there instead of re-rendering it.
- `sitemap.xml`, `robots.txt`, canonical URL, OG/Twitter cards and a real
  1200×630 `public/og-image.jpg` are all present.
- Fonts are self-hosted latin-subset woff2, preloaded from `<head>` — no
  third-party font round-trip on the critical path.

The prerender pass is the reason `/services` has its own canonical instead of
borrowing the homepage's. What it does *not* do is write better copy — that is a
content job, and `docs/growth-engineering-brief.md` §2 is the brief for it.

## Security headers

`public/_headers` applies one catch-all `/*` block — the earlier version scoped
CSP, HSTS and `nosniff` to `/` and `/index.html` only, so every SPA deep link was
served without them. `_headers` does **not** apply to Function responses; the API
sets its own headers on the `Response`.

`script-src` includes `'unsafe-inline'` because the JSON-LD block and the Google
Tag Manager bootstrap are inline. The GTM loader and Google Analytics endpoints
are allowlisted so the tag is not blocked by CSP; tags added inside the GTM
container may need additional script/connect/img entries. To remove
`'unsafe-inline'`, emit a sha256 hash of the JSON-LD block in place of the
directive (the block is generated by the schema plugin, so its content is known
at build time), and re-test in a browser with CSP reporting on.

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

## Appendix: dependency pins, and the traps behind them

The first build of this site (PR #1, November 2026) hit three install-time traps that
are worth keeping in writing, because a fresh `npm install` without the pins fails with
an `ERESOLVE` that reads like a permissions error.

| Don't | Do | Why |
| --- | --- | --- |
| `@vitejs/plugin-react@latest` | pin `^4.7.0` | when this was built, v6 required `vite@^8`; installing against vite 5 failed with `ERESOLVE` |
| `typescript@latest` | pin `^5.6.3` | the `latest` tag resolved to a 7.x line that the ESLint TS plugin set did not support at the time |
| `tailwindcss` + `postcss` + `autoprefixer` | `tailwindcss@4` + `@tailwindcss/vite` | Tailwind 4 has a first-party Vite plugin; the PostCSS path needs a separate `@tailwindcss/postcss` and is no longer required |

Two libraries were deliberately removed:

- **`framer-motion`** — it pulled a 122 kB chunk to do what GSAP already does on this
  page. One motion system, one registration point (`src/lib/gsap.config.ts`).
- **`react-countup`** — CJS with `exports.default = CountUp`. Under Vite's interop the
  default import resolved to the module namespace, so the hero threw *"Element type is
  invalid"* and the page rendered blank while `tsc` reported success. It is now a ~40-line
  `requestAnimationFrame` counter (`src/components/ui/CountUpValue.tsx`), and the jsdom
  smoke test guards that class of failure — a component that type-checks but does not
  render.

`npm run verify` is the gate for all of the above; nothing here relies on a dev noticing.

---

## Licence

Proprietary. All rights reserved — see [LICENSE](./LICENSE).
