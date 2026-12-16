# Handoff brief — Kairven site + RevOps engine

**For:** Claude (or any engineer picking this up cold)
**As of:** 2026-12-15 · branch `arena/cfd35c57-kairven` · PR #5 open, CI green
**How to use this:** paste this file into Claude with *"read this, then help me do X"*. It is
self-contained — no prior context needed. Every number below was measured, not estimated.

---

## 1. The business, in facts only

| | |
| --- | --- |
| Trading name | Kairven |
| Operator | Mohammad Sameer Khan, sole proprietorship, Kanpur, Uttar Pradesh 208001, India |
| Registration | MSME **UDYAM-UP-43-0203082** · operating since **October 2021** |
| Live domain | **https://kairvenhq.com** (this is the real one) |
| Contact | sameer@kairvenhq.com · +91 73989 48772 · calendly.com/sameer-kairvenhq |
| Offer | Managed "AI front desk + lead ledger + search visibility" for service businesses |
| Markets sold to | India, Gulf, UK, EU, Australia, North America |
| Pricing | Signal ₹24,000/mo · Autonomous ₹56,000/mo · Compound ₹118,000/mo (+18% GST) |

---

## 2. The problem this session solved: there are two websites

This is the single most important thing to understand before touching anything.

**Live site** — `kairvenhq.com`, a multi-page build (probably Bolt/Lovable/Vercel origin),
ten indexable URLs, global positioning, four service pillars, six linked client builds,
MSME registration, its own privacy notice.

**This repo** — a React 18 + TypeScript + Vite 5 single-page build, originally pointed at
`kairven.com` (a domain that does not resolve). It had three routes.

Deploying the repo as-is would have replaced ten indexed URLs with three and served the other
seven through the SPA fallback — `HTTP 200` with the homepage, a soft-404, the quietest way to
lose rankings. Three of those pages sat at priority 0.9.

PR #5 fixes that: the repo now targets `kairvenhq.com` and renders all ten URLs.

---

## 3. Repository state

| | |
| --- | --- |
| Branch in progress | `arena/cfd35c57-kairven` |
| Commits | `9b577b1` domain + route parity · `1310ca6` legal notice · `d2b5bd8` this brief · the Worker entry + release-contract gate |
| Base | `a819328` (merge of PR #4) |
| Open PR | **#5** "Ship to kairvenhq.com without losing the seven URLs it ranks for" |
| CI on #5 | ✅ `49721962211` — 35s |

| PR | State | Merge commit | What it was |
| --- | --- | --- | --- |
| #1 | **closed** (superseded) | — | First site build, Nov 2026. Contained fabricated testimonials; flagged by its own author |
| #2 | **merged** | `a6a2ca3` | 22-finding remediation: claims policy, legal pages, tests, CI |
| #3 | **merged** | `2f649af` | Revenue-ops rebuild: verticals, ops console, scored diagnostic, real contact identity |
| #4 | **merged** | `a819328` | Release integrity: deploy gate, build stamp, production verifier, HTML tokens |
| #5 | **open** | — | Domain truth `kairvenhq.com` + nine new routes + jurisdiction-wide privacy |

Stack: React 18.3 · TypeScript 5.6 · Vite 5.4 · Tailwind 4 · GSAP + Lenis · OGL (WebGL hero) ·
Cloudflare Pages Functions. 12 runtime deps, 17 dev.

---

## 4. Verification ledger — what passes

Run `npm run verify` for the whole gate. Latest result:

| Gate | Result |
| --- | --- |
| `tsc --noEmit` | ✅ clean |
| `eslint .` | ✅ clean |
| `vitest run` | ✅ **140 tests / 8 files** |
| `vite build` | ✅ 3.8s |
| `scripts/smoke.mjs` (jsdom) | ✅ **70 assertions** |

Test breakdown:

| File | Tests | Covers |
| --- | --- | --- |
| `tests/whatsapp.test.ts` | 49 | routing, sanitising, origin/CSRF, rate limits, Cloud API, scorecard payload |
| `tests/content.test.ts` | 22 | contact identity, leak-score maths, no invented claims, route/sitemap parity |
| `tests/release-contract.test.ts` | 17 | refuses a build that would publish the wrong domain |
| `tests/live-check.test.mjs` | 17 | every production-verification failure mode, incl. route parity |
| `tests/worker.test.ts` | 12 | the Worker entry: API routing, SPA fallback, JSON 404s |
| `tests/html.test.ts` | 12 | token contract, no contact literals, build stamp from three environments |
| `tests/schema.test.ts` | 8 | JSON-LD generation, script-tag escaping, claims gate |
| `tests/ui.test.ts` | 3 | component rendering |

Bundle (gzip-relevant sizes, uncompressed): `index` 311.6 kB · `src` 133.3 kB · `motion` 123.8 kB
· plus lazy chunks (`Pricing` 20.5, `Legal` 7.6, `OpsConsole` 4.5, `Architecture` 4.4,
`WebGLField` 4.6).

Endpoint contract (`server/whatsapp.ts`, identical in dev/preview/production):

`200 {redirect}` · `204` honeypot · `400` bad JSON · `403` cross-origin · `413` >8 KB ·
`422` invalid fields · `429` after 6 req/IP/10 min (with `Retry-After`) · `503` number unset.
Every response carries `x-request-id` + `cache-control: no-store`.

**Proven live, not assumed:**

- Production verifier run against `vite preview` → `exit 0` on the correct build;
  `exit 1 — served 2f649af, expected deadbee` when pointed at a stale one.
- Endpoint probe with a scored lead returning:
  `New audit request / Source: vertical:clinic / Name: Sameer / Business: Meridian Dental /
  Biggest leak: … / Leak score: 75/100 (self-reported) / Answers: after_hours:morning, …`

---

## 5. Failure ledger — what broke, why, and what fixed it

Read this before repeating any of it. Ordered by cost.

| # | Failure | Root cause | Fix |
| --- | --- | --- | --- |
| 1 | **Two merges reported success while uploading nothing.** Site sat behind `main` for days | `deploy.yml` treated missing Cloudflare secrets as a notice, not a failure | Step now `exit 1` with the exact `gh secret set` commands; `dry_run` input is the only escape hatch |
| 2 | A "successful" deploy could still be stale or Functions-less | No verification after upload | Final step fetches production: 200 · build stamp == pushed SHA · served `mailto:` == built file · **405** from `GET /api/route-to-whatsapp` |
| 3 | Repo pointed at `kairven.com`, which does not resolve | 35 scattered literals | `SITE.url` single source + `vite.html-plugin.ts` tokens; tests fail on a stray literal |
| 4 | One-page build vs ten live URLs | Routes were `home \| privacy \| terms` | `src/components/Page.tsx` + `PAGE_ROUTES`; `_redirects` lists each route; sitemap has all ten |
| 5 | Fabricated testimonials and metrics ("Dr. Ananya R. +41%", "7.4×") | First build shipped placeholders | Removed; `CLAIMS_VERIFIED` gate fails the build on unverified claims |
| 6 | Reference design's "scan any website" was a seeded PRNG over the domain string | Copied design, not mechanism | Replaced with a four-question scorecard, scored in-browser, labelled *not a scan* |
| 7 | Reference's "real-time client dashboard" was invented businesses + rupee values | Same | Labelled sample workspace, anonymous cards, no rupee amounts |
| 8 | Privacy notice under-described the form (scorecard answers + score were collected, never disclosed) | Notice written before the scorecard existed | Rewritten for 5 regimes incl. transfers; nine smoke assertions lock it |
| 9 | `cp .env.example .env.local` did nothing; local form returned 503 | Vite config never called `loadEnv` | `configResolved` → `loadEnv(mode, root, '')` |
| 10 | Verifier assumed `<meta name=… content=…>` attribute order | Regex specificity | Tag parser; my own unit test caught it |
| 11 | Modal rendered two `<Dialog.Title>`s | Conditional duplicate | One title per step |
| 12 | `vitest` didn't run the `.mjs` test file | `include: ['tests/**/*.test.ts']` | Glob extended; eslint globals extended |
| 13 | `git push` rejected (non-fast-forward) after the workspace reset to the base commit | Branch ref moved under a persisted working tree | `git reset --soft origin/<branch>` (tree preserved, nothing lost), re-commit, push |
| 14 | `pkill -f "node.*vite"` killed its own shell | Pattern matched the invoking command line | Check ports, kill by PID |
| 15 | Smoke asserted `100 / 100`; DOM renders `100/ 100` | Whitespace in text nodes | Normalise before comparing |
| 16 | Asserted a contiguous `wa.me/<number>` in the bundle; the link is built at runtime | Wrong assumption | Assert digits and `wa.me/` separately |
| 17 | `node_modules` is wiped between sessions | Sandbox snapshot excludes it | `npm ci` first (~9s), every session |
| 18 | `class-variance-authority` installed, zero imports | Dependency drift | Removed |
| 19 | **The connected Cloudflare build failed at the deploy step**: `✘ [ERROR] Missing entry-point to Worker script or to assets directory`, though `npm run build` had succeeded | The service `kairven` is a *Worker* (`Workers Builds: kairven`), but `wrangler.toml` carried only the Pages-only `pages_build_output_dir` field. `wrangler deploy` had no `main` to compile and no assets directory it recognises | `wrangler.toml` now declares `main = "src/worker.ts"` + `[assets] directory = "./dist"`, `binding = "ASSETS"`; `src/worker.ts` routes `/api/*` to the shared handler and owns the SPA fallback. `wrangler deploy --dry-run` reads 28 asset files, 4.03 KiB gzip |
| 20 | Building on Pages stamped the site with `dev`, so production could never be verified | The HTML plugin only read `KAIRVEN_BUILD_SHA`; Pages sets `CF_PAGES_COMMIT_SHA` | `resolveBuildSha()` reads all three environments, unit-tested |
| 21 | The verifier judged a rolling deploy on the *previous* release and failed a deploy that was about to succeed | It stopped retrying at the first 200 with any non-`dev` stamp | `isSettled()` retries until the edge serves *this* commit, 4 unit tests |

---

## 6. Architecture map

```
src/
  App.tsx            route switch (10 paths), section order, lazy boundaries
  components/
    Page.tsx         shell for /services /pricing /work /about /audit /contact /faq
    Hero · Verticals · SignalSystem · OpsConsole · SandboxDemo · Architecture
    Comparison · Pricing · Origin · Faq · FinalCta · Footer · Navbar
    AuditModal.tsx   scorecard → score → contact → POST /api/route-to-whatsapp
    Legal.tsx        privacy (5 regimes) + terms
  data/content.ts    THE source: SITE, PRICING, FAQS, VERTICALS, PIPELINE, SCORECARD,
                     WORK_ITEMS, CONSOLE_*, PAGE_ROUTES, SITE_PATHS, CLAIMS_VERIFIED
src/worker.ts        production entry: /api/* → the handler, plus the SPA fallback
wrangler.toml        Worker: main + [assets] ./dist, binding ASSETS
server/whatsapp.ts   one runtime-agnostic handler (Request → Response)
functions/api/…      Cloudflare Pages adapter (production)
api/…                Vercel/Netlify adapter (portability)
vite.html-plugin.ts  index.html tokens: {{SITE_EMAIL}} {{SITE_PHONE}} {{BUILD_SHA}} …
vite.schema-plugin.ts JSON-LD generator + claims gate
scripts/check-live.mjs + live-assessment.mjs   production verifier (pure, unit-tested)
.github/workflows/   ci.yml · deploy.yml (gate + verify)
docs/                reference-teardown.md · domain-cutover.md · this file
```

Design rules worth keeping: one Lenis instance; one GSAP registration point; `prefers-reduced-motion`
respected; no runtime CDN (fonts self-hosted, subset, preloaded); native cursor; visible focus rings.

---

## 7. Hard rules (do not break these)

1. **No fabricated claims.** No invented client names, testimonials or percentages. Outcome
   figures require written permission + a measurement window; they live behind `CLAIMS_VERIFIED`.
   The build fails otherwise.
2. **Legal by default.** Notice at collection, purpose limitation, retention, grievance channel.
   Current notice covers DPDP (DPB), UK GDPR (ICO), EU GDPR, Privacy Act 1988 (OAIC), CCPA/CPRA.
3. **Revenue first.** The diagnostic must work in production, not just in a preview.
4. **One source.** Copy, prices, contact details, domain: `src/data/content.ts`. `index.html`
   uses tokens.
5. **Don't ask, decide.** The owner prefers a defensible decision over a question.
6. **Never paste credentials into chat.** Tokens go into GitHub secrets / `wrangler secret put`.

---

## 8. What is blocked, and on whom

**There are two ways to deploy, and only one of them may run.**

| Path | Needs | Deploy command |
| --- | --- | --- |
| **Workers Builds** (the connected path — no GitHub secrets) | `KAIRVEN_WHATSAPP_NUMBER` secret + the domain attached to the Worker | `npx wrangler deploy` (default) or `npm run deploy` |
| GitHub Actions (`deploy.yml`) | `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` | built in |
| Cloudflare Pages, if the domain sits there instead | a Pages project | `npm run deploy:pages` |

If Pages builds from Git, set the repository variable `CLOUDFLARE_GIT_INTEGRATION=true` so the
Actions job stops uploading and only verifies — otherwise two uploads of the same commit race
and the loser is whichever finishes first. Either way the run is not green until production
serves that exact commit.

| Blocker | Who | Why it matters |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | owner only | Without them the deploy job fails by design; nothing is published |
| `KAIRVEN_WHATSAPP_NUMBER` as a Pages secret | owner | Without it the form returns 503 in production |
| Which Pages project owns `kairvenhq.com` | owner (`npx wrangler pages project list`) | Deploying to the wrong project succeeds and leaves the domain untouched |
| Counsel review of `/privacy`, `/terms` | owner | Page says "draft pending counsel review" — accurate |

No Cloudflare credential exists in the agent sandbox, and `api.cloudflare.com` is unreachable
from it (`ECONNRESET`), so the upload must run in GitHub Actions or on the owner's machine.

### Launch, in four commands (owner)

```bash
gh secret set CLOUDFLARE_API_TOKEN --repo kairven/Kairven
gh secret set CLOUDFLARE_ACCOUNT_ID  --repo kairven/Kairven
npx wrangler pages secret put KAIRVEN_WHATSAPP_NUMBER --project-name <project>   # 917398948772
gh run rerun <run-id> --repo kairven/Kairven        # after merging #5
```

Green then means the domain is serving that commit — the first time that will be true.

---

## 9. Where the next real value is

Ranked by revenue per unit of effort. Each is buildable on what exists.

1. **Make the public WhatsApp number answer itself.** Point `+91 73989 48772` at an AI
   responder (Meta Cloud API webhook → the same intent logic). The site's central claim stops
   being copy and becomes a thirty-second demo. Highest leverage item on this list.
2. **Supabase as the real ledger.** Tables `leads`, `events`, `messages`, `bookings`, `handoffs`
   (`events` is the spine, `idempotency_key` on WhatsApp `message_id`). Then `/console` renders
   *real* rows behind auth instead of the labelled sample. Everything the site promises becomes
   visible.
3. **Instant audit report.** Scorecard answers → generated one-page report (score, the two
   biggest leaks, a fix roadmap) → emailed via Resend in under 60 seconds, with the *self-reported*
   basis stated on the page. This is the reference design's fake tool, done honestly.
4. **Linear as the sales pipeline.** Every qualified lead becomes an issue (scope, budget band,
   source) with an SLA; the automation that sells RevOps should run on it.
5. **AEO/GEO visibility index.** Weekly query set against ChatGPT/Perplexity/Google AI Overviews,
   results into Supabase, published as a public benchmark. Nobody in Kanpur has this; it is a
   category-defining artefact and it is honest if the methodology is published.
6. **Cost per booked appointment.** Attribution from `source` → booking → fee. One number that
   re-prices every sales conversation.
7. **A public `/status` page** showing the build stamp and the live verifier results. Kills the
   "is it live?" question permanently, and looks like engineering rather than marketing.
8. **Case studies with consent.** One real client, real baseline, written permission. Worth more
   than every item above combined.

---

## 10. Copy-paste prompt for Claude

> You are continuing work on the Kairven site (repo `kairven/Kairven`). Read
> `docs/claude-handoff.md` first — it has the full state, the verification ledger and a failure
> catalogue so you don't repeat known mistakes.
>
> Facts: the live domain is **kairvenhq.com** (ten indexed URLs). The repo is React 18 + TS +
> Vite 5 + Tailwind 4 + Cloudflare Pages Functions. `src/data/content.ts` is the single source
> for copy, prices and contact details; `index.html` uses `{{TOKENS}}` rendered by
> `vite.html-plugin.ts`. `npm run verify` = typecheck · lint · 140 tests · build · 70 smoke
> assertions, and must stay green.
>
> Current state: PR #5 is open on `arena/cfd35c57-kairven`, CI green, not merged. Nothing is
> deployed — the Cloudflare secrets are missing and only the owner can add them.
>
> Rules: no fabricated claims or testimonials (a build gate enforces it); legal by default; the
> diagnostic must work in production; make a defensible decision rather than asking which option
> is preferred; never ask for or store credentials.
>
> Task: help me **[do X]**. Propose the smallest change that proves it works end to end, show me
> the verification command, and flag anything that would touch the ten live URLs.

---

## 11. Resuming in 60 seconds

```bash
npm ci                    # node_modules is wiped between sessions
npm run verify            # 140 tests · 70 smoke assertions · build
npm run dev               # http://localhost:5173  (needs .env.local: KAIRVEN_WHATSAPP_NUMBER=917398948772)
npm run check:live -- https://kairvenhq.com $(git rev-parse --short HEAD) dist/index.html
npx wrangler deploy --dry-run --outdir /tmp/w   # prove the entry compiles, no credentials
```

`.env.local` (git-ignored), one line:

```
KAIRVEN_WHATSAPP_NUMBER=917398948772
```

---

*Kairven · Kanpur, Uttar Pradesh · +91 73989 48772 · sameer@kairvenhq.com*
