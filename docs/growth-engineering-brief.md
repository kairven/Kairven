# Growth engineering brief — ranking kairvenhq.com worldwide

**Purpose:** a single, self-contained instruction set you can hand to a coding agent (Claude Code,
Cursor, Codex, anything) so it does the right work in the right order — instead of shipping
another beautiful page that Google and ChatGPT cannot read.

**Hand over:** this whole file. The copy-paste prompt is §2.

**Revision 7 (2026-12-16):** the ten routes are ten prerendered documents (§0.4). Corrected an
error in revision 6: prerendering does not remove the Functions-quota exposure — `public/_routes.json`
cuts it by ~90%, and the remaining document traffic needs the dashboard `www` rule first.

**Revision 6 (2026-12-16):** per-route `_redirects` rules removed and the SPA fallback moved into
`functions/_middleware.ts` (§0.3), with the Functions-quota cost written down. `www` closed.

**Revision 4 (2026-12-16):** the `_redirects` host-level rule I proposed in rev 3 was wrong —
Pages requires a file path as a rule source, so it would have been silently ignored. Replaced with
`functions/_middleware.ts` (`server/www.ts` + 10 unit tests, shipped in this repo), and the 3-for-3
finding moved to the top of §0 with its fix order.

**Revision 3 (2026-12-16):** `www` DNS moved to the Pages project (§0.2 — the 301 is still
outstanding, and there is a code-only route to it). §0.1 now checks each substrate separately,
because `_routes.json` with `"include": ["/*"]` survives deleting every `_redirects` line.
Measured three routes, not two: `/services`, `/pricing` and `/about` all report a final URL of
`/`, so the consolidation is systematic rather than per-page.

---

## 0. Verified state of production — 2026-12-16

> **The thing with a clock on it.** `/services`, `/pricing` and `/about` all report a final URL of
> `/`. A path that cannot exist returns the homepage with a **200** and keeps its own path. Two
> code paths, two different bugs, one cause: nothing generates a document per route.
>
> The 301 half is urgent. Every day it stands, Google is being told those nine URLs are not pages
> — and a 301 consolidation is permanent in the index, unlike a soft-404. Fix order inside phase 1:
> **1.** stop the 301s → **2.** make unknown paths return 404 → **3.** generate one document per
> route. Doing 3 first hides the problem without repairing it.

These are measurements, not opinions. Re-run them before and after every phase.

| # | Test | Result | Consequence |
| --- | --- | --- | --- |
| 1 | Fetch `https://kairvenhq.com/services` | Returns **the homepage document** — same `<title>`, same hero, final URL `/` | Nine of the ten sitemap URLs are duplicates of `/`. Google indexes one, ignores nine. |
| 2 | Fetch `https://kairvenhq.com/pricing` | Same homepage document again | `/pricing` does not exist as a document. Nothing to rank. |
| 3 | Fetch a path that cannot exist: `/zzz-no-such-page-7f3a` | **200 with the homepage**, requested path preserved | Fallback confirmed. Now owned by `functions/_middleware.ts`, which is unit-tested — see §0.3 |
| 4 | Final URL reported for `/services`, `/pricing`, `/about` | `/` in all three; the nonsense path kept its own | Systematic: every published route **redirects** to the homepage, while unknown paths 200 it. A 301 consolidates the nine; Google deindexes them. Two different bugs, one cause |
| 5 | Homepage fetched three times | Hero counters differ every time: `17/7 → 13/7 → 25/7`, `44s → 33s → 64s` | Content is randomised at render time. Not citable, not stable |
| 6 | `https://kairvenhq.com/robots.txt` | Real file, `Sitemap:` line correct, blocks nothing | ✅ Correct. Keep it. |
| 7 | `https://kairvenhq.com/sitemap.xml` | 10 URLs, `lastmod 2026-12-15`, sane priorities | ✅ Correct — but it promises nine pages that are really page one. |
| 8 | `/llms.txt` | No such file in `public/`; a 200 here would be the catch-all serving HTML under a different name | AI crawlers get nothing |
| 9 | `www.kairvenhq.com` | CNAME → `kairven.netlify.app`, **unproxied** | A second host serving a second codebase: duplicate content, split authority |

**The sentence that matters:** the site now renders content into HTML, which is real progress — but
it renders *one* document for *ten* URLs. Everything else in this brief is downstream of fixing
that. AEO, GEO and AI answers all start with "does a distinct, crawlable document exist for the
question being asked?"

### 0.1 Where the redirect actually lives — do not fix the wrong file

The build log says it plainly:

```
Parsed 9 valid redirect rules.
Found invalid redirect lines:
  - #20: /*  /index.html  200
    Infinite loop detected in this rule and has been ignored.
Found Functions directory at /functions. Uploading.
✨ Compiled Worker successfully
```

So `/*  /index.html  200` **never takes effect**, and deleting it changes nothing. The catch-all
that actually serves the homepage lives in one of four places, and an agent that fixes only the
first will report "done" on a site that still serves page one for ten URLs:

| Substrate | What to look for | Why it reproduces the bug on its own |
| --- | --- | --- |
| `public/_redirects` | The nine `/<route>  /index.html  200` rules | They are valid, so they run — and all nine point at **one** document |
| `functions/**` | A wildcard entry (`functions/[[path]].ts`, or any `onRequest` returning `index.html`) | A Functions catch-all answers every path before the asset layer |
| `_routes.json` | `"include": ["/*"]`, hand-written or generated by Pages | Routes all traffic through Functions regardless of assets |
| Pages project settings | SPA fallback / single-page-app behaviour | Same effect, no file to grep |

Decisive commands for the agent — one per substrate, because each fails differently:

```bash
cat _routes.json 2>/dev/null | grep -n '"include"'
#   "/*" here means the asset layer never gets a look in — and this survives
#   deleting every line of _redirects.

grep -rn '\[\[path\]\]\|index\.html\|Response\.redirect\|new URL' functions/ 2>/dev/null
#   any wildcard entry or handler returning one document.

grep -n 'index.html' public/_redirects
#   the nine valid per-route rules, all pointing at a single document.

#   and the Pages project setting: SPA fallback, if enabled (dashboard, no file to grep).
```

And the acceptance test that cannot be faked — a path that exists nowhere must be a 404, not a 200
with the homepage:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://kairvenhq.com/zzz-no-such-page-7f3a   # expect 404
```

Right now it returns `200`. That single number is the phase-1 gate; a code review that says
"catch-all removed" is not evidence.

**Measured, 16 Dec 2026 — three of the four substrates are now eliminated by removal, not argument.**

| Change | Commit | `/zzz-path-probe-991` after |
| --- | --- | --- |
| middleware shell-synthesis branch deleted | `cd13234` | `200` + homepage (preview) |
| `_redirects` catch-all deleted | `e7e00e4` | `200` + homepage (preview) |
| both merged and deployed to production | `daeb6d7` | `200` + homepage, on a path **never requested before** |

The third row is the one that matters: a URL that has never been in any cache still returns the
homepage, so the cause is neither the edge cache nor any file in this repository. It is
**Pages → the `kairven` project → Settings → Build and deployment → Not found handling**, set to
`Single Page App`. Switch it to `None` and the probe returns `404` with no deploy at all — which is
also why no commit can claim to have fixed it.


---

### 0.2 `www` — closed

| Item | State |
| --- | --- |
| `www.kairvenhq.com` CNAME → `kairven.pages.dev`, proxied | ✅ done |
| `www` attached as a custom domain on the Pages project | ⏳ certificate provisioning (`pending`) |
| 301 `www` → apex | ❌ **not yet** — the credential in use lacks `Dynamic URL Redirects` |

Two ways to finish it. Pick one; doing both is harmless but pointless.

**A. Redirect Rule in the dashboard** — Rules → Redirect Rules → *Dynamic*:

- When incoming requests match: `(http.host eq "www.kairvenhq.com")`
- Expression: `concat("https://kairvenhq.com", http.request.uri.path)`
- Status code: `301`, preserve query string: on

Dynamic, never Static. A static destination cannot carry the path, so `www…/services` would land
on the homepage and recreate the consolidation bug under a new name.

**B. In code, no permission needed — `functions/_middleware.ts`.**

A `_redirects` rule cannot do this. Pages requires the *source* of a rule to be a **file path**, so a
host-level source (`https://www.example.com/*`) — valid on Netlify — is invalid on Pages. It lands in
the same "invalid redirect lines" block as the infinite-loop rule and is **silently ignored**, which
is the worst failure mode available: the apex still answers 200, so a naive check passes while `www`
keeps serving.

The only code-side route is middleware, which runs before every Function and every asset:

```ts
// functions/_middleware.ts  (present in this repo, with server/www.ts behind it)
export const onRequest = async (context) => {
  const redirect = redirectFor(context.request)   // unit-tested in server/www.ts
  if (!redirect) return context.next()            // apex MUST pass through, or the site loops
  return new Response(null, {status: redirect.status, headers: {location: redirect.location}})
}
```

Three properties that break it if missed:

- `context.next()` for the apex **and** for every other host. Redirecting unconditionally loops the
  whole site, assets included.
- **308, not 301, for non-GET.** The form posts to a relative `/api/…`, so a page served on `www`
  posts to `www`; a 301 rewrites the method to GET and discards the body, and the enquiry disappears.
  `server/www.ts` returns 301 for GET/HEAD and 308 otherwise.
- `_headers` are **not** applied to Function responses. Fine for a redirect with no body; do not
  return content from here without adding the headers yourself.

Ranked: (1) dashboard Redirect Rule — fires at the edge before Pages, no deploy; (2) Bulk
Redirects — also edge, also ahead of the project; (3) this middleware — the only one that is a
commit, and the only one testable in CI.


Verify either way:

```bash
curl -sI https://www.kairvenhq.com/services | grep -iE '^(HTTP|location)'
# want: 301  location: https://kairvenhq.com/services   — path preserved, not the bare apex
curl -sI https://kairvenhq.com/ | grep -iE '^(HTTP|location)'
# want: 200, no Location — no loop
```


### 0.3 The routing fix, and its cost

The nine per-route rules are gone and the fallback moved to `functions/_middleware.ts`, which:

1. redirects `www` → apex (301 for GET/HEAD, 308 otherwise);
2. excludes everything under `/api` from the document path, so a missing API route stays a
   JSON 404 rather than becoming HTML;
3. calls `context.next()` **first**, so real assets keep the `_headers` that `_headers` applies
   to asset responses — intercepting `/` in middleware would make every page a Function response
   and strip CSP, HSTS and `X-Content-Type-Options` site-wide with nothing red to show for it;
4. synthesises the shell only for a navigation that genuinely 404s.

**Cost, and where to find it at 23:50 UTC.** A root `_middleware.ts` puts *every* request on the
Functions path, billed against the Workers Free 100,000-requests/day allowance (resets 00:00 UTC).
Production has `fail_open: true`, so on exhaustion static assets keep serving and only the
synthesised shell paths revert to 404 — the nav bug returns quietly, not an outage.

**Correction, made after measuring it.** Earlier revisions of this document said prerendering
removes the quota exposure. It does not. A root `_middleware.ts` runs for **every** request that
matches, including requests for files that exist — the asset layer answering from `context.next()`
still costs a Function invocation. What actually cuts the exposure is `public/_routes.json`, which
tells Pages not to invoke Functions for paths that can never need them (§0.4).

**State it plainly in any PR:** this fixes routing. It does not make a single page indexable. All
ten routes still return the same empty shell until §0.4.

### 0.4 Ten routes, ten documents — and the quota, honestly

Until this landed, all ten URLs returned the same file: the same `<title>`, the same canonical, the
same meta description, and an empty `<div id="root">` that only filled in after JavaScript ran. A
crawler saw a blank page; an answer engine — which almost never executes JavaScript — had nothing to
cite. That, not the routing, was the reason nothing ranked.

`npm run build` now ends with `scripts/prerender.mjs`, which renders `src/App.tsx` with
`renderToString` once per route — the route is the URL handed to the app, so there is one renderer and
no second code path for GSAP or the router. The head is rewritten from `src/data/pages.ts`.
`src/main.tsx` hydrates when `#root` arrived full and renders when it did not.

What each document now carries, and what a check asserts:

| Property | Before | Now |
| --- | --- | --- |
| `<title>` | one, shared | unique per route, ≤ 75 chars |
| meta description | one, shared | unique per route, 70–175 chars |
| canonical | `https://kairvenhq.com/` on all ten | each document names itself |
| body copy in the markup | none (empty `#root`) | full page, ~10–40 KB |
| JSON-LD | FAQPage + offers on every URL | home only; every other page gets `WebPage` + breadcrumb |
| `<noscript>` fallback | homepage copy under every title | removed — the rendered markup replaces it |

**Four bugs that only the hydration check could find.** The first version of the prerenderer mounted
the built bundle in jsdom and snapshotted `#root`. It produced plausible HTML, and nine of the ten
documents failed hydration in the browser — a snapshot is the DOM *after* effects, hydration compares
against the tree *before* them, and React's answer to a mismatch is to discard the prerendered document.
Each of these shipped silently under a green test suite:

| Symptom | Cause | Fix |
| --- | --- | --- |
| whole root re-rendered | `React.lazy` under `Suspense` cannot hydrate | import sections eagerly; the LCP content is in the HTML now, so splitting buys nothing |
| text mismatch on every numbered label | `0{i + 1}` renders two text nodes; re-parsing merges them | server rendering, which emits React's own `<!-- -->` separators |
| prop mismatch on every page | `transition-timing-function` written as an inline style — CSS custom properties have no canonical serialisation | a `.ease-precision` class |
| "extra attributes from the server" | `data-value` and `tabindex` written by effects | `data-value` rendered; the Radix toggle replaced with two `aria-pressed` buttons |

The smoke test now hydrates **all ten** documents and fails on any captured mismatch. That is the
cheapest guard in the repo: it caught four defects that no amount of reading the HTML would have.

**The quota claim, corrected by arithmetic.** A page view is one document plus ~10 hashed assets.
Before `_routes.json`, every one of those requests was a billed Function invocation. Now
`/assets/*`, `/fonts/*`, the icons and the manifest are excluded, so a page view costs **one**
invocation instead of about twelve. That ratio is **modelled from the request count in the build,
not measured**: Pages Functions invocation metrics come back empty for this account
(`pagesFunctionsInvocationsAdaptiveGroups` returns no rows), so no figure here has been observed.
State it as a request-count estimate or not at all — the earlier "~90% cut" read like a measurement
and was not one.

**Why the documents are not excluded too.** Excluding `/services` and friends would stop the `www` →
apex 301 for those paths, because that redirect lives in the middleware. Ten duplicate www documents
in exchange for quota is a bad trade. The unlock is the dashboard Dynamic Redirect Rule for `www`
(§0.2, your first preference): once the zone redirects before Pages, the ten document paths can be
added to `exclude` and Functions are left carrying only unknown paths and `/api/*`.

**Still true, and the next honest step:** prerendering makes the pages readable. It does not make
them *good*. The copy, the internal links and the answer-shaped structure in §2 are what turn a
readable document into a citation.

## 1. What each acronym actually requires

Most agencies sell these as four products. They are one ladder, climbed in order. Skipping a rung
wastes the budget of the ones above it.

| Layer | What it is | What it needs from the codebase |
| --- | --- | --- |
| **SEO** | Being found and indexed | One crawlable document per URL, unique title/description/canonical, valid sitemap, real HTML links |
| **AEO** | Being *chosen* in an answer box or featured snippet | Question-shaped headings, a 40–60 word direct answer immediately under them, lists and tables |
| **AIO** | Being used by AI assistants (ChatGPT, Copilot, Gemini, Claude) | Clean entity facts, stable machine-readable statements, `llms.txt`, no JS-only content |
| **GEO** | Being *cited* inside a generative answer (Perplexity, AI Overviews) | Citable specificity: numbers, scope, definitions, comparisons, freshness — content that survives being quoted out of context without you |
| **Geography** | Being found in each market you sell into | `hreflang`, `x-default`, local currency/pricing, per-market proof, correct `areaServed` |

A single fact worth internalising: **AI crawlers mostly do not execute JavaScript.** GPTBot,
ClaudeBot, PerplexityBot and CCBot fetch HTML and read it. If the answer is not in the markup, it
does not exist to them. That is why §2 Phase 1 is not optional.

---

## 2. The prompt — copy everything between the lines

```text
ROLE
You are a senior web platform engineer and technical AEO/GEO architect. You own this repository
end to end: rendering architecture, performance, structured data, internationalisation, security,
CI, and maintenance. You do not report a change as done until you have shown the verification
output that proves it. You never invent metrics, reviews, customers, awards, or prices.

BUSINESS FACTS (authoritative — do not embellish, do not round, do not add claims)
- Kairven, sole proprietorship of Mohammad Sameer Khan, Kanpur, Uttar Pradesh 208001, India.
- MSME Udyam UDYAM-UP-43-0203082. Operating since October 2021.
- Sells: a managed "AI front desk + lead ledger + search visibility" system for clinics and
  home-service businesses. Delivered as a deployment, not a subscription to software.
- Markets: India, Gulf (UAE/Saudi), UK, EU, Australia, North America. Sells online, worldwide.
- Contact: sameer@kairvenhq.com, +91 73989 48772, calendly.com/sameer-kairvenhq.
- Domain: kairvenhq.com (Cloudflare DNS, Cloudflare Pages project "kairven", repo kairven/Kairven).

PRODUCTION STATE (verified 2026-12-16 — re-verify, then fix)
1. /services and /pricing both return the homepage document. Nine of ten sitemap URLs are
   duplicates of "/". Fix this first; nothing else compounds until it is fixed.
2. The homepage renders randomised numbers per request (hero counters differ between loads).
   Content must be deterministic in the first byte.
3. robots.txt and sitemap.xml are correct — do not regress them.
4. No /llms.txt exists. A 200 response there is the SPA fallback lying, not a file.

NON-NEGOTIABLES
- Every indexable URL returns a complete, distinct document in the initial HTML response.
  Verify with: curl -s https://kairvenhq.com/<route> | grep -o '<title>[^<]*' — the title must be
  unique per route, and the <h1> must match the route.
- Deterministic HTML: no Math.random(), no Date.now(), no client-only animation state in the
  markup that a crawler sees. Counters animate after hydration from a fixed value.
- A path that does not exist must return 404. A 200 with the homepage is a soft-404, and it is how
  a site with ten pages gets indexed as one.
- A published route must return 200 directly — never a 301 to the homepage.
- No cloaking, ever. Humans and crawlers receive the same document. Never branch content on
  user-agent. This is a policy violation, not an optimisation.
- No fabricated data. JSON-LD must describe exactly what the page visibly shows. Fake
  AggregateRating or Review markup is a manual-action risk.
- TypeScript strict, no `any`, no unvalidated external data.
- Every change ships with its verification command output pasted into the PR.

PHASE 1 — ONE DOCUMENT PER URL (blocking; do this before any content work)
1. Move to per-route prerendering or static generation. Keep the design; change how it is
   delivered. Acceptable approaches, in order of preference for this codebase:
   a. Vite SSG: prerender every route in PAGE_ROUTES at build time to dist/<route>/index.html
      with real head tags and body content, then hydrate. (vite-plugin-ssr/vike, or a build-time
      render pass using react-dom/server.)
   b. Astro with React islands, if a larger refactor is acceptable.
   c. Cloudflare Pages Function SSR (renderToReadableStream) for any route needing live data.
   Do NOT ship client-only pages and call it done.
2. Each generated document must contain, in the HTML itself:
   unique <title>, unique meta description, self-referencing canonical, og:*, twitter:*,
   a server-rendered <h1>, the page's real body copy, and its JSON-LD.
3. Remove every fallback that serves one document for many paths. All four substrates in §0.1
   must be cleared, not just the obvious one:
   - the nine `<route>  /index.html  200` rules in public/_redirects (valid, they run, and they
     all point at a single document);
   - any wildcard Functions entry under functions/ that returns index.html;
   - a _routes.json whose include matches /*;
   - the Pages project's SPA-fallback setting.
   The goal is one prerendered document per route, and a real 404 for everything else.
4. Add a CI check that fails the build if any two routes share a <title> or a canonical, or if
   any route's HTML body is shorter than 500 characters of text.

PHASE 2 — TECHNICAL BASELINE
1. One host, one scheme. `www` currently CNAMEs to `kairven.netlify.app` **unproxied**, so
   Cloudflare never sees that traffic and a redirect rule cannot fire on it. Order matters:
   a. Add `www.kairvenhq.com` as a custom domain on the `kairven` Pages project. Pages provisions
      the certificate and rewrites the record to `kairven.pages.dev`, proxied. Only now is the
      host inside Cloudflare.
   b. Add a zone Redirect Rule (or a Pages rule): `www.kairvenhq.com/*` → `https://kairvenhq.com/$1`,
      status 301. Verify: `curl -sI https://www.kairvenhq.com/ | grep -iE '^(HTTP|location)'`
      must show `301` and `location: https://kairvenhq.com/`, and
      `curl -sI https://kairvenhq.com/` must stay `200` (no loop).
   Do not point `www` at Netlify again, and do not leave both hosts serving the same document:
   that is duplicate content with no canonical winner.
   applied consistently.
2. robots.txt: keep Allow: /, keep the Sitemap line, and make the AI-crawler policy explicit and
   documented in a comment: GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot,
   Google-Extended, Applebot-Extended, CCBot. Allow the ones you want citations from. Do not
   blanket-block. Confirm Cloudflare's "Block AI bots" toggle is OFF for this zone, or every GEO
   effort in Phase 3 is dead.
3. sitemap.xml generated at build time from the route manifest — never hand-maintained. Only
   routes that return 200 and are distinct. Include <lastmod> from the page's real update date.
4. public/llms.txt: real text/plain file listing every page with a one-line description.
5. Semantic HTML: one <h1> per page, ordered headings, <main>/<nav>/<article>/<section>,
   descriptive alt text, real <a href> for navigational links (never onClick-only).
6. Breadcrumbs + BreadcrumbList schema on every non-home page.
7. Security headers in _headers (valid `name: value` pairs only): HSTS, X-Content-Type-Options,
   Referrer-Policy, Permissions-Policy, and CSP (report-only first, then enforce). Hashed assets
   cached immutable for a year; HTML revalidated.

PHASE 3 — AEO / AIO / GEO CONTENT ENGINEERING
1. Answer-first blocks. On every service and diagnostic page, the first paragraph answers the
   page's core question in 40–60 words, before any positioning copy.
2. Entity clarity. Somewhere stable, state plainly: who Kairven is, what it sells, who it is for,
   which markets, what it costs, how to buy. Machines need facts, not slogans.
3. Build the four content shapes AI engines cite most, as real pages:
   - "What is a <service>" (definition + how it works + what it costs)
   - "<service> vs <alternative>" (honest comparison table, including when you are wrong for
     the job)
   - "How much does <service> cost in <market>" (real price bands, in local currency)
   - "How long does <service> take to deploy" (real timelines, what causes delay)
4. Structured data, one graph per page, validated with the Rich Results Test:
   Organization (legal name, url, logo, sameAs to real profiles, contactPoint),
   Service/Product + Offer with priceCurrency and real prices, FAQPage where Q&A is visible,
   BreadcrumbList, WebSite, and Article/BlogPosting with author + datePublished + dateModified
   on anything editorial.
5. Writing rules for citable copy: specific over clever; one idea per paragraph; state the number
   and its basis; define jargon on first use; never write a sentence that is meaningless when
   quoted alone.
6. Freshness: visible "last updated" date on content pages, mirrored in dateModified.
7. Deterministic rendering of every number (see non-negotiables).
8. Add an author/entity page with real credentials and a real photo.

PHASE 4 — INTERNATIONAL
1. Subdirectory i18n (/en, /ar, /de) over subdomains. Never auto-redirect by IP — redirecting
   crawlers by geography hides pages from them. Offer a switcher and honour Accept-Language only
   client-side.
2. Reciprocal hreflang on every localized page plus x-default. Validate with a checker.
3. Localise currency, price display, date/number formats, and units — not just language. Show
   prices in INR, USD, GBP, AED, AUD where you sell.
4. Never ship machine-translated pages without review. Thin translated pages suppress the whole
   site's quality signal.
5. areaServed in schema must match what you actually sell where. Do not claim local presence in
   cities you do not serve from.

PHASE 5 — PERFORMANCE (a ranking input, and a GEO one: slow pages do not get cited)
1. Budgets: LCP < 2.0s on mid-tier mobile, INP < 200ms, CLS < 0.05, JS < 200 KB gzip per route.
2. Route-level code splitting; lazy-load everything below the fold; keep the hero's critical path
   free of animation libraries until after first paint.
3. Preload the LCP asset and the primary font; subset fonts; font-display: swap.
4. Enforce with Lighthouse CI in the pipeline; fail the build on budget breach.

PHASE 6 — TRUST, POLICY, LEGAL (required to sell globally)
1. Required pages, linked in the footer: Privacy, Terms, Refund/Cancellation, Contact (reachable),
   About, and a real pricing page.
2. GDPR/UK GDPR: consent that blocks non-essential scripts until opt-in; documented retention;
   a deletion channel. CCPA/CPRA: a "Do Not Sell/Share" path if applicable to you.
3. India DPDP Act 2023: purpose, notice at collection, grievance officer.
4. Accessibility WCAG 2.2 AA: keyboard reachable, visible focus, 4.5:1 contrast, labelled inputs.
5. Verify these return 404, never 200 with HTML: /.env, /.git/config, /package.json,
   /.well-known/../*, /src/main.tsx, /@fs/*.

PHASE 7 — MEASUREMENT (no dashboard, no business)
1. Google Search Console + Bing Webmaster Tools on the production host; submit the sitemap.
2. Google Business Profile, fully completed, category-correct, with the real Kanpur address —
   this is the single highest-return asset for service queries in India and the Gulf.
3. Cloudflare Web Analytics (cookieless) or equivalent.
4. Track AI referrals separately: referrers from chatgpt.com, perplexity.ai, claude.ai, gemini,
   copilot. One table, one chart.
5. Weekly report: indexed pages, impressions, clicks, average position, CWV field data,
   AI-referral sessions, conversions by landing page. Flag any page that drops from the index.

PHASE 8 — CODE AND MAINTENANCE
1. Structure: src/routes (one file per route), src/components, src/content (typed content modules,
   not JSX strings), src/lib/seo (one builder for meta + JSON-LD). No page hand-writes meta tags.
2. Single source of truth for business facts (name, address, phone, prices, markets). Every page
   and every schema block reads from it. Grep must find zero duplicated literals.
3. Tests: schema builders unit-tested; a prerender test asserting unique titles/canonicals per
   route; a link checker; a curl-based content assertion per route.
4. CI on every PR: typecheck, lint, unit tests, build, prerender assertions, Lighthouse CI,
   schema validation, link check. Merge blocked on failure.
5. Dependency updates weekly (Renovate/Dependabot), Node version pinned, lockfile committed.
6. README must answer: how to add a page, how to add a service, how to add a locale, how to run
   the SEO checks locally, how to deploy and roll back.
7. Cadence: deps weekly; content freshness monthly; full technical audit quarterly; re-run
   Lighthouse and schema validation on every deploy.

WORKING RULES
- One phase per PR, in order. Do not batch. Phase 1 is blocking; refuse to start Phase 3 on top
  of ten duplicate URLs.
- Before each PR: state the change and the verification command.
- After each PR: paste the command output. If a check fails, fix it — never report success on an
  unverified change.
- If a requirement conflicts with the existing design, say so and propose the tradeoff. Do not
  silently drop a requirement.
- When you cannot verify something from your environment (DNS, Search Console, Cloudflare
  dashboard), say exactly that and list what the human must check.

DEFINITION OF DONE
[ ] curl on each of the ten routes returns a unique title, unique canonical, real <h1>, >500 chars
[ ] Unknown paths return 404, not the homepage; published routes return 200 with no redirect
[ ] `www` 301s to the apex; only one host serves the site
[ ] No response differs between a bot user-agent and a browser
[ ] Deterministic markup: two fetches of any page are byte-identical apart from hashes
[ ] sitemap.xml and llms.txt generated at build, both accurate
[ ] JSON-LD valid on every route; Organization + Service + FAQPage present where truthful
[ ] hreflang correct if localised; prices in local currency per market
[ ] Lighthouse mobile: Performance >= 90, SEO 100, Accessibility >= 95, Best Practices >= 95
[ ] Legal pages live and linked; consent blocks non-essential scripts
[ ] Sensitive paths 404; security headers present
[ ] CI gates green, and the PR contains the evidence
```

---

## 3. Acceptance tests you can run yourself (no agent needed)

```bash
# 0. Is the fallback gone? This is the phase-1 gate.
curl -s -o /dev/null -w 'unknown path -> %{http_code}\n' https://kairvenhq.com/zzz-no-such-page-7f3a   # 404

# 1. Does each route answer directly, or bounce to the homepage?
for p in "" services pricing work about audit contact faq privacy terms; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "https://kairvenhq.com/$p")
  loc=$(curl -sI "https://kairvenhq.com/$p" | grep -i '^location:' | tr -d '\r')
  title=$(curl -s "https://kairvenhq.com/$p" | grep -o '<title>[^<]*' | head -1)
  printf '%-10s %s %-28s %s\n' "/$p" "$code" "$loc" "$title"
done
# pass: 200 on every row, no Location header, ten different titles

# 2. Deterministic? Two fetches must match (ignoring asset hashes).
diff <(curl -s https://kairvenhq.com/ | sed 's/-[A-Za-z0-9_]\{8\}\./-/g') \
     <(curl -s https://kairvenhq.com/ | sed 's/-[A-Za-z0-9_]\{8\}\./-/g') && echo "deterministic"

# 3. Does a crawler see content with JS disabled?
curl -s https://kairvenhq.com/pricing | wc -c        # < 5 KB means "shell only"

# 4. Are the sitemap's promises real?
curl -s https://kairvenhq.com/sitemap.xml | grep -c '<loc>'

# 5. Is www consolidating or competing?
curl -sI https://www.kairvenhq.com/ | grep -iE '^(HTTP|location|server)'

```
Pass condition: `unknown path -> 404`, ten rows all `200` with no `Location`, ten different titles, `deterministic` printed, and `www` answering `301` to the apex.

---

## 4. Order of operations, and why

1. **Distinct documents** — without this, ranking is arithmetically impossible.
2. **Deterministic markup** — AI engines cannot cite a number that changes when they re-fetch.
3. **Structure and schema** — makes the facts machine-readable once the facts are stable.
4. **Content shapes** (what/how much/vs) — these are the queries that convert, and the ones AI
   answers cite.
5. **International** — only after the English site has something worth translating.
6. **Authority** — real case studies with written permission, consistent business details across
   Google Business Profile, LinkedIn, and directories. This is what separates page 1 from page 3.

Anything sold as "GEO" that does not start at step 1 is decoration.
