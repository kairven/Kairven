# Growth engineering brief — ranking kairvenhq.com worldwide

**Purpose:** a single, self-contained instruction set you can hand to a coding agent (Claude Code,
Cursor, Codex, anything) so it does the right work in the right order — instead of shipping
another beautiful page that Google and ChatGPT cannot read.

**Hand over:** this whole file. The copy-paste prompt is §2.

---

## 0. Verified state of production — 2026-12-16

These are measurements, not opinions. Re-run them before and after every phase.

| # | Test | Result | Consequence |
| --- | --- | --- | --- |
| 1 | Fetch `https://kairvenhq.com/services` | Returns **the homepage document** — same `<title>`, same hero, final URL `/` | Nine of the ten sitemap URLs are duplicates of `/`. Google indexes one, ignores nine. |
| 2 | Fetch `https://kairvenhq.com/pricing` | Same homepage document again | `/pricing` does not exist as a document. Nothing to rank. |
| 3 | Homepage fetched twice | Hero counters differ: `17/7` → `13/7`, `44s` → `33s` | Content is randomised at render time. Not citable, not stable, and unstable first paint. |
| 4 | `https://kairvenhq.com/robots.txt` | Real file, `Sitemap:` line correct, blocks nothing | ✅ Correct. Keep it. |
| 5 | `https://kairvenhq.com/sitemap.xml` | 10 URLs, `lastmod 2026-12-15`, sane priorities | ✅ Correct — but it promises nine pages that are really page one. |
| 6 | `/llms.txt` | No such file in `public/`; a 200 here would be the SPA fallback serving HTML | AI crawlers get nothing. |

**The sentence that matters:** the site now renders content into HTML, which is real progress — but
it renders *one* document for *ten* URLs. Everything else in this brief is downstream of fixing
that. AEO, GEO and AI answers all start with "does a distinct, crawlable document exist for the
question being asked?"

---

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
3. Remove the catch-all rewrite that serves index.html for every path. Unknown paths must 404.
4. Add a CI check that fails the build if any two routes share a <title> or a canonical, or if
   any route's HTML body is shorter than 500 characters of text.

PHASE 2 — TECHNICAL BASELINE
1. One host, one scheme: 301 www -> apex (or the reverse), http -> https, trailing-slash policy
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
[ ] Unknown paths return 404, not the homepage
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
# 1. Distinct documents? Run per route; every title must differ.
for p in "" services pricing work about audit contact faq privacy terms; do
  printf '%-10s ' "/$p"; curl -s "https://kairvenhq.com/$p" | grep -o '<title>[^<]*' | head -1
done

# 2. Deterministic? Two fetches must match (ignoring asset hashes).
diff <(curl -s https://kairvenhq.com/ | sed 's/-[A-Za-z0-9_]\{8\}\./-/g') \
     <(curl -s https://kairvenhq.com/ | sed 's/-[A-Za-z0-9_]\{8\}\./-/g') && echo "deterministic"

# 3. Does a crawler see content with JS disabled?
curl -s https://kairvenhq.com/pricing | wc -c        # < 5 KB means "shell only"

# 4. Are the sitemap's promises real?
curl -s https://kairvenhq.com/sitemap.xml | grep -c '<loc>'
```

Pass condition: ten different titles, `deterministic` printed, > 5 KB of HTML per route, and every
sitemap URL returning a *different* document.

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
