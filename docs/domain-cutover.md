# Shipping this build to kairvenhq.com

**Status:** everything the repo can do is done. What remains needs a Cloudflare credential
and a DNS decision, and neither belongs in a chat window.

---

## 1. What I could and could not do

| | |
| --- | --- |
| ✅ Domain truth changed to `https://kairvenhq.com` | one line in `src/data/content.ts` drives canonical, `og:url`, `og:image`, JSON-LD `@id` and the footer label |
| ✅ All ten indexed URLs kept | `/services`, `/pricing`, `/work`, `/about`, `/audit`, `/contact`, `/faq` are real routes now, plus `/`, `/privacy`, `/terms` |
| ✅ Sitemap, robots, `_redirects`, OG card, verifier, workflow | all moved to the new host |
| ✅ Built and tested | 140 unit tests, 70 smoke assertions, including a render of each new page |
| ❌ Deploy | no Cloudflare token in this sandbox, and `api.cloudflare.com` is unreachable from it (`ECONNRESET`) |
| ❌ Attach the custom domain | dashboard/API action on your account |

I will not ask for your API token. A token pasted into a chat is a token that has to be
rotated.

---

## 2. Why the domain change came with seven new pages

`kairvenhq.com/sitemap.xml` lists ten URLs. This build had three. A straight swap would
have replaced them with the SPA fallback — HTTP 200 serving the homepage, which is a
soft-404 and the quietest way to lose rankings:

| URL | Priority on the live sitemap | Before this change | Now |
| --- | --- | --- | --- |
| `/` | 1.0 | ✅ | ✅ |
| `/services` | 0.9 | ❌ soft-404 | ✅ Architecture + Comparison |
| `/pricing` | 0.9 | ❌ soft-404 | ✅ Pricing + FAQ |
| `/audit` | 0.9 | ❌ soft-404 | ✅ Diagnostic page |
| `/contact` | 0.9 | ❌ soft-404 | ✅ Calendly, email, phone, WhatsApp, MSME |
| `/work` | 0.8 | ❌ soft-404 | ✅ Six live builds, every URL reachable |
| `/about` | 0.7 | ❌ soft-404 | ✅ Founder story + evidence policy |
| `/faq` | 0.6 | ❌ soft-404 | ✅ FAQ |
| `/privacy`, `/terms` | 0.2 | ✅ | ✅ |

---

## 3. Preflight — find out who serves the domain today

Run these before touching anything:

```bash
dig +short kairvenhq.com
curl -sI https://kairvenhq.com | grep -iE 'server|cf-ray|via|x-vercel|x-powered'
```

- **`cf-ray` in the response** → the zone is already on Cloudflare. Attaching a Pages custom
  domain is a record change inside your own zone: minutes, no nameserver move.
- **`server: Vercel` / `bolt` / anything else** → the domain is hosted elsewhere. Attaching
  it to Pages means changing DNS; plan for propagation and keep the current host intact
  until the new one answers.
- **Nothing resolves** → the domain is parked; attach it directly.

Then find the Pages project that owns (or will own) the domain:

```bash
npx wrangler pages project list
```

If it is not called `kairven`, set a repository variable so the workflow deploys to the
right place:

```bash
gh variable set CLOUDFLARE_PAGES_PROJECT --repo kairven/Kairven --body <project-name>
gh variable set PRODUCTION_URL --repo kairven/Kairven --body https://kairvenhq.com
```

Deploying to the wrong project succeeds and leaves the domain untouched — that is exactly
the failure the verification step exists to catch.

---

## 4. The cutover, in order

Two variants, depending on who uploads. **Pick one** — running both is how a deploy
silently loses a race against itself.

**A — Cloudflare builds from Git (the connected path, no secrets needed)**

```bash
# 1 — the routing number, on the Worker (runtime secret, not a repo secret)
npx wrangler secret put KAIRVEN_WHATSAPP_NUMBER      # 917398948772

# 2 — the domain, on the Worker
#     Workers & Pages → kairven → Settings → Domains & Routes → add
#     kairvenhq.com  and  www.kairvenhq.com

# 3 — the build gate sees the domain it is publishing to
#     Cloudflare → kairven → Settings → Variables and secrets:
#     PRODUCTION_URL = https://kairvenhq.com

# 4 — merge, and let the connected build run
```

**B — GitHub Actions uploads**

```bash
gh secret set CLOUDFLARE_API_TOKEN --repo kairven/Kairven   # you only; never paste in chat
gh secret set CLOUDFLARE_ACCOUNT_ID  --repo kairven/Kairven
git push origin main                                        # the workflow builds and uploads
```

What happens either way, with no further input:

1. `npm ci` → typecheck, lint, **140 tests** → build with the commit stamped into
   `<meta name="kairven-build">` (from `KAIRVEN_BUILD_SHA`, `CF_PAGES_COMMIT_SHA` or
   `GITHUB_SHA`, whichever the environment provides).
2. `npm run assert:release` refuses a document with unreplaced tokens, no commit stamp, or a
   canonical/sitemap/robots host that is not the domain it is being served from.
3. Wrangler uploads `src/worker.ts` and `dist`: the entry routes `/api/*` to the shared
   handler and serves every document route from `index.html`.
4. `scripts/check-live.mjs` fetches `https://kairvenhq.com` and requires: homepage 200 ·
   stamp equal to the pushed SHA · served `mailto:` equal to the built one · **405** from
   `GET /api/route-to-whatsapp` · **200 from every URL in the built sitemap**.

Green now means "the domain is serving this commit". It is the first time that has been
true in this repo.

### If the Cloudflare build runs from Git (Workers Builds)

This is the path this repository is actually connected to, and it needs **no GitHub secrets**
— Cloudflare builds with its own credentials. The first attempt failed at the last step:

```
✘ [ERROR] Missing entry-point to Worker script or to assets directory
```

`Workers Builds` runs `npx wrangler deploy`. That is the correct command for the service it
builds (`kairven` is a **Worker** with static assets, not a Pages project), but the repository
only carried the Pages-only `pages_build_output_dir` field, so Wrangler had no entry point to
compile. The build itself was fine — 1756 modules, every lazy chunk present.

The fix is in the repository, not the dashboard: `wrangler.toml` now declares

```toml
name = "kairven"
main = "src/worker.ts"          # the entry: /api/* plus the SPA fallback

[assets]
directory = "./dist"            # what `npm run build` writes
binding = "ASSETS"              # what src/worker.ts serves documents from
not_found_handling = "none"     # the Worker decides, so /api/* can never get HTML
```

`npx wrangler deploy --dry-run` now reports `Read 28 files from the assets directory`, the
`env.ASSETS` binding and a 4.03 KiB gzip bundle.

| Setting | Value | Why |
| --- | --- | --- |
| Build command | `npm run build` | typecheck + build; the test suite is gated by CI |
| Deploy command | `npx wrangler deploy` (default) | reads `wrangler.toml`; `npm run deploy` adds the release gate if you prefer |
| Root directory | `/` | the entry and `./dist` are resolved from the repo root |
| Variable (build) | `PRODUCTION_URL=https://kairvenhq.com` | turns on the "right domain?" gate |
| Secret (runtime) | `KAIRVEN_WHATSAPP_NUMBER=917398948772` | without it the form returns 503 |
| Custom domain | `kairvenhq.com` + `www.kairvenhq.com` under the Worker's **Settings → Domains & Routes** | the build succeeding does not attach a domain |

**The branch is the dangerous setting.** A build from a pre-cutover branch is internally
consistent — canonical, `og:url`, sitemap and `robots.txt` all name the same host — and uploads
cleanly, replacing ten indexed URLs with three and repointing every canonical at a host that
does not answer. Nothing in the upload fails. `PRODUCTION_URL` is what makes it impossible:
`npm run assert:release` refuses to publish a build that does not name the domain it is being
served from.

**Do not run two deploys.** If Workers Builds is connected *and* the GitHub workflow uploads,
they race and the slower one wins silently. Set the repository variable
`CLOUDFLARE_GIT_INTEGRATION=true` and the workflow skips its upload, still verifies production
(waiting up to 4.5 minutes for the Cloudflare build), and stays green only when the domain is
serving that exact commit.

If the domain turns out to sit on a **Pages** project instead, the same build publishes there:
`npm run deploy:pages` (which uses `wrangler.pages.toml` and the `functions/` adapter).

### If the domain is attached to a *different* Pages project

1. In Cloudflare → Workers & Pages → your project → **Custom domains** → add
   `kairvenhq.com` and `www.kairvenhq.com`.
2. Remove the domain from the old project/host so two deployments are not fighting.
3. Re-run step 4 above; the verification is what tells you it worked.

---

## 5. After it is live

- **Search Console**: resubmit `https://kairvenhq.com/sitemap.xml`. Ten URLs should be
  discovered; the seven that were soft-404s are now real pages again.
- **Google may keep the old cached titles for a few days.** Compare
  `https://kairvenhq.com/services` in a private window, not against a logged-in session.
- **Privacy notice scope** — resolved. `/privacy` now covers the DPDP Act 2023 (with the Data
  Protection Board), UK GDPR and the ICO, EU GDPR, the Privacy Act 1988 and the OAIC, and
  CCPA/CPRA, plus an international-transfers section naming Meta and Cloudflare, and a
  disclosure of the four scorecard answers and the 0–100 score. Nine smoke assertions keep
  each regime in place. The remaining open item is the same as everywhere else: counsel has
  not read it, and it says so on the page.
- **`/work`** now links six live deployments. Add new client builds to `WORK_ITEMS` in
  `src/data/content.ts`; they render in the same grid with no layout work.

---

## 6. Rollback

Cloudflare keeps every deployment. If the new build misbehaves:

1. Workers & Pages → `kairven` → **Deployments** → previous version → *Rollback*.
2. Or re-run an older green workflow run: `gh run rerun <older-run-id>`.

Rollback is instant because each deployment is an immutable asset set. Nothing in this repo
holds production state, so there is no data to restore.

---

## 7. What still cannot be verified from here

The sandbox has no egress to `api.cloudflare.com` or to the domain itself, so the deploy
and its verification must run in GitHub Actions — which is where they belong anyway: the
workflow has the credential, and the check is reproducible by anyone with repo access.
