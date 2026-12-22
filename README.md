# Hot Takes

> **hottakes.iuma.dev** — _We argue. Wanna bet?_

A fully autonomous AI news-opinion portal on Cloudflare Workers. Every day at
00:00 UTC it harvests Western tech RSS feeds, picks the top story, and publishes
an issue with three AI persona takes (The Skeptic / The Optimist / The Analyst).
Every Monday The Oracle makes one falsifiable prediction; its public track
record is verified automatically a week later. Visitors vote on takes, bet
against the Oracle, and submit anything to the Skeptic for a roast. No humans
involved.

English is the primary locale (`/`), Russian is a translation (`/ru/...`).

## Stack

- **Cloudflare Workers** — single Worker: Hono routing + hono/jsx SSR
  components, API, cron, OG images
- **Workers AI** via **AI Gateway** (`hottakes-gw`) — issue generation + roasts
- **D1** (`hottakes-db`) — issues, predictions, roasts, votes, bets, harvest,
  cron log
- **KV** (`hottakes-kv`) — rate limits, counters, OG/roast/font caches, feed
  config
- **Workers Assets** — CSS, client JS
- **Turnstile** — roast form bot protection
- **Cloudflare Access** — `/admin` (JWT verified in-Worker)
- **Deno** — local toolchain only (wrangler runs via `npm:` specifiers; no
  package.json / node_modules committed)

## Commands

```sh
deno task dev                # wrangler dev with --test-scheduled
deno task build              # install deps + typecheck (used by CI/Workers Builds)
deno task test               # deno test -A test/
deno task lint               # deno lint + deno fmt --check
deno task check              # typecheck the worker entrypoint + client.js
deno task check:ai           # invariant: zero AI imports on user render paths
deno task db:migrate:local   # apply migrations to the local D1
deno task db:migrate:remote  # apply migrations to the remote D1
deno task seed               # insert demo issue/prediction/roast (local)
deno task hooks:install      # enable the git pre-commit hook (gitleaks+lint+fmt+check+test)
deno task deploy:preview     # wrangler versions upload → preview URL (CI/manual)
deno task deploy:production  # wrangler deploy → hottakes.iuma.dev (CI/manual escape hatch)

# The normal path is GitHub → Cloudflare Workers Builds; the deploy tasks
# exist for the Builds dashboard commands and emergencies — see "Deployments".
```

Local quick start:

```sh
deno task hooks:install
deno task db:migrate:local
deno task seed
deno task dev
# trigger the daily pipeline against live feeds:
curl "localhost:8787/__scheduled?cron=0+0+*+*+*"
```

Local secrets go in `.dev.vars` (gitignored):

```ini
TURNSTILE_SECRET=1x0000000000000000000000000000000AA   # Turnstile test secret (always passes)
COOKIE_HMAC_SECRET=local-dev-secret
```

## First-time setup (production)

### 1. Bindings

`wrangler.toml` already references the D1 database (`hottakes-db`) and KV
namespace (`hottakes-kv`). If you recreate them:

```sh
deno run -A npm:wrangler@latest d1 create hottakes-db
deno run -A npm:wrangler@latest kv namespace create hottakes-kv
```

…and update the ids in `wrangler.toml`. Then:

```sh
deno task db:migrate:remote
```

Then push — deployments happen from GitHub (see "Deployments").

### 2. Secrets

Set each with `deno run -A npm:wrangler@latest secret put <NAME>`:

| Secret                | Required   | Purpose                                                   |
| --------------------- | ---------- | --------------------------------------------------------- |
| `TURNSTILE_SECRET`    | yes        | Server-side Turnstile validation for `/api/roast`         |
| `COOKIE_HMAC_SECRET`  | yes        | Signs the anonymous `uid` cookie (any long random string) |
| `ADMIN_ACCESS_AUD`    | for /admin | AUD tag of the Cloudflare Access application              |
| `TELEGRAM_BOT_TOKEN`  | optional   | Enables the Telegram autopost feature flag                |
| `TELEGRAM_CHANNEL_ID` | optional   | Channel id/`@name` for the autopost                       |

Vars in `wrangler.toml`: `TURNSTILE_SITE_KEY` (public), `ACCESS_TEAM_DOMAIN`
(your Zero Trust team slug, e.g. `myteam` for `myteam.cloudflareaccess.com`),
`AI_GATEWAY` (gateway name).

### 3. AI Gateway

Create a gateway named **`hottakes-gw`** (Dashboard → AI → AI Gateway → Create
gateway) and enable caching. All `env.AI.run` calls are routed through it; if
the gateway does not exist the code falls back to direct Workers AI calls, so
this is a soft dependency — but you want it for caching, logs, and rate
visibility.

### 4. Turnstile

1. Dashboard → Turnstile → Add site. Widget mode: **Managed**; the widget is
   rendered with `appearance=interaction-only` (invisible unless challenged).
2. Hostnames: `hottakes.iuma.dev` plus your `*.workers.dev` host during
   development.
3. Put the **site key** in `wrangler.toml` (`TURNSTILE_SITE_KEY`) and the
   **secret key** in the `TURNSTILE_SECRET` secret.

The committed site key is the Turnstile _test_ key (always passes) — replace it
for production.

### 5. Cloudflare Access for `/admin`

1. Zero Trust dashboard → Access → Applications → **Add an application** →
   _Self-hosted_.
2. Application domain: `hottakes.iuma.dev/admin*` — and add the workers.dev URL
   (`hottakes.<account>.workers.dev/admin*`) as a second domain while
   developing.
3. Policy: Allow → Include → Emails → your email (one-person policy).
4. After saving, open the application's **Overview** tab and copy the
   **Application Audience (AUD) tag** → store it as the `ADMIN_ACCESS_AUD`
   secret. Set `ACCESS_TEAM_DOMAIN` in `wrangler.toml` to your team slug.

The Worker verifies the `Cf-Access-Jwt-Assertion` JWT on every `/admin` request:
RS256 signature against the team's public certs (cached in KV 1h), `exp`, `aud`
against `ADMIN_ACCESS_AUD`, and `iss` against the team domain. A spoofed header
without a valid signature is rejected with 403; if Access is not configured yet,
`/admin` fails closed with 503.

**Admin nav button.** Every public page probes `GET /admin/whoami` on load
(`assets/client.js`) and shows an "admin" link in the nav only on a JSON `200`
with an `email`. The button carries zero security weight by itself — it's pure
UX, reachable only because the same Access-JWT middleware already guards
`/admin/*`; a spoofed or missing token still gets a real 403/503 from
`/admin/whoami` and the link never renders. `fetch(..., { redirect: "manual" })`
plus a `content-type` check keep an Access login-page redirect from being parsed
as JSON.

**Editable system prompts.** `/admin` lists every AI system prompt
(cluster/generate/predict/verify/roast — see `src/lib/prompts.ts`) in its own
form, prefilled with the live effective text. Saving writes a KV override
(`prompt:{key}`) that the pipeline and roast endpoint pick up on their next call
via `getPrompt()`; "reset to default" deletes the override. The registry
intentionally lives in `src/lib/`, not `src/ai/`, so the admin page (which
`deno task check:ai` forbids from importing `src/ai/*`) can read prompt text and
metadata without pulling in any AI-calling code.

**Bonus (documented, not built):** for a private preview of tomorrow's draft
issue, create a second Access application in **service auth** mode (Access →
Service Auth token), scope it to e.g. `hottakes.iuma.dev/preview*`, and have the
consumer send `CF-Access-Client-Id`/`CF-Access-Client-Secret`; the Worker would
verify the resulting JWT the same way with that app's AUD.

### 6. Deployments (Cloudflare Workers Builds, single Worker)

One Worker (`hottakes`), deployed by Cloudflare's GitHub integration (Workers &
Pages → hottakes → Settings → Builds → Connect `iumalabs/hottakes`):

| Field                                | Value                                 |
| ------------------------------------ | ------------------------------------- |
| Production branch                    | `main`                                |
| Builds for non-production branches   | enabled                               |
| Build command                        | `npx -y deno task build`              |
| Deploy command                       | `npx -y deno task deploy:production`  |
| Non-production branch deploy command | `npx -y deno task deploy:preview`     |
| Root directory                       | `/`                                   |
| API token                            | the auto-created Workers Builds token |

The Workers Builds image has Node but not Deno, so the commands run Deno through
its official npm package (`npx -y deno`). `deno task build` also runs
`deno install`, creating the `node_modules` that wrangler's bundler needs.

- Merge to `main` → `wrangler deploy` → https://hottakes.iuma.dev.
- Push any other branch → `wrangler versions upload` → a per-version **preview
  URL** on `*.workers.dev` (`preview_urls = true` in wrangler.toml; the URL
  appears in the build log and on the Versions tab). Same Worker, same bindings
  — no separate preview Worker.
- The Worker itself recognizes preview traffic by host: every response served
  from `*.workers.dev` gets `X-Robots-Tag: noindex, nofollow`.
- D1 migrations are applied by `.github/workflows/migrate.yml` on pushes to
  `main` that touch `migrations/**` (needs the repo secrets below).

To lock the preview behind Cloudflare Access: create a self-hosted Access app
for the workers.dev preview URLs, then store its AUD tag as the
`PREVIEW_ACCESS_AUD` secret on the Worker:
`deno run -A npm:wrangler@latest secret put PREVIEW_ACCESS_AUD` (requires the
`ACCESS_TEAM_DOMAIN` var). Until both are set, previews are public but
unindexed.

### 7. CI/CD (GitHub Actions)

- **Pull requests to `main`** run `.github/workflows/ci.yml`:
  - `static-analysis` — formatting, lint, typecheck (worker + client), the
    AI-isolation check, `test/` unit tests, a dry-run bundle.
  - `e2e` — the Playwright suite in `e2e/` against an isolated local
    `wrangler dev` (real D1/KV emulation, real Workers AI calls). Gates the PR
    on both test pass/fail and 100% business-route coverage — see
    `e2e/README.md`.
  - `sast` (semgrep), `codeql`.
- **Merges to `main`**: Cloudflare Workers Builds deploys production (section
  6); `.github/workflows/migrate.yml` applies D1 migrations when `migrations/**`
  changed.
- **Secret scanning (gitleaks)** runs locally via the pre-commit hook
  (`deno
  task hooks:install`), not in CI — install gitleaks
  (https://github.com/gitleaks/gitleaks#installing) so
  `gitleaks protect
  --staged` gates each commit.

Required repository secrets (Settings → Secrets and variables → Actions):

| Secret                  | Value                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | API token with Workers Scripts: Edit, D1: Edit, Workers KV: Edit, Workers AI: Edit (AI scope is for the `e2e` job's real roast calls) |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account id                                                                                                            |

### 8. Custom domain (manual, owner step)

Deployment targets the default `workers.dev` subdomain only. To attach
`hottakes.iuma.dev`: Dashboard → Workers & Pages → hottakes → Settings → Domains
& Routes → **Add custom domain**. Canonical URLs, OG tags, RSS and sitemap
already emit `https://hottakes.iuma.dev` (the `.dev` TLD is HSTS-preloaded, so
HTTPS-only everywhere).

### 9. Releases (semver via release-please)

[`release-please`](https://github.com/googleapis/release-please) tracks
[Conventional Commits](https://www.conventionalcommits.org/) on `main` and keeps
a release PR open with the next version bump and changelog. Merging that PR tags
the release and updates `deno.json`'s `version`. Config lives in
`release-please-config.json` / `.release-please-manifest.json`; the workflow is
`.github/workflows/release-please.yml`. No secrets required — it uses the
default `GITHUB_TOKEN`.

Commit prefixes that drive the version bump: `fix:` → patch, `feat:` → minor,
`feat!:`/`fix!:` (or a `BREAKING CHANGE:` footer) → major. Everything else
(`chore:`, `docs:`, `test:`, etc.) is changelog-silent and doesn't bump.

## Architecture notes

- **Routing** — [Hono](https://hono.dev) with feature sub-routers
  (`src/routes/`: pages, api, og, admin) mounted in `src/index.ts`; a small
  `bilingual()` helper registers every page under both `/x` (EN) and `/ru/x`
  (RU), so both locales are crawlable, shareable URLs. Security headers via
  `hono/secure-headers`.
- **Rendering** — server-side JSX components (`hono/jsx`, React-compatible API,
  auto-escaping) in `src/components/` and `src/pages/`; no client-side React —
  the browser layer is a thin vanilla `assets/client.js`. OG image templates
  stay as Satori-flavored HTML strings.
- **Daily pipeline** (`src/pipeline/run.ts`), idempotent per date, every step
  logged to `cron_log`:
  1. `harvest` — fetch/parse RSS+Atom defensively; replace today's rows; prune
     > 14 days
  2. `cluster` — 1 AI call picks the top story (strict JSON)
  3. `generate` — 1 AI call writes all six takes + bilingual headline; upsert by
     date
  4. `predict` — Mondays, 1 AI call, one falsifiable 7-day prediction per week
  5. `verify` — 1 AI call per due prediction, evidence = last 7 days of harvest
  6. `telegram` — optional autopost, enabled by `TELEGRAM_BOT_TOKEN` presence
- **AI output parsing** — every model response goes through a strict parser
  (`src/pipeline/parsers.ts`) that validates shape and throws on garbage;
  parsers are unit-tested with canned good/bad outputs.
- **OG images** — `workers-og` (Satori) renders PNGs in-Worker; cached in KV 7
  days (`og:{key}`); fonts fetched from Google Fonts once and cached in KV.
- **Feeds** — default list in `src/pipeline/harvest.ts`; the live list is
  editable from `/admin` (stored in KV under `feeds`).

## Model selection & cost

| Use                                   | Model                       | Why                                                        |
| ------------------------------------- | --------------------------- | ---------------------------------------------------------- |
| Editorial text (≤5 calls/day), roasts | `@cf/openai/gpt-oss-120b`   | best text among the free-allocation models; cheap per call |
| Roast safety, prediction verdicts     | `@cf/cloudflare/clef-flash` | typed decision with probabilities, no label to parse       |

> Chosen on 2026-12-22 by running the issue and roast prompts (and slangbot's
> entry) on the models open to the Workers AI free allocation (not marked
> "Workers Paid"). `qwen3.8-27b` and `glm-4.7-flash` took over 60 s on a full
> issue, and `gemma-4-26b` spent the whole token budget on hidden reasoning.
> `llama-3.3-70b-instruct-fp8-fast` wrote flatter text and cost more per call.
> gpt-oss always reasons: calls set `reasoning_effort: "low"`, and `max_tokens`
> leaves room for it. The 8B Llama the roasts used was removed from Workers AI
> on 2026-11-20.

**Clef Flash decides, the chat model writes.**

- Roasts: Clef Flash scores the submission first. Below 0.5 for "safe" it gets
  the deflection, and no roast is written. If the check fails, the roast model's
  own `safe` flag still applies.
- Verdicts: with no headlines since the prediction the status is `unverifiable`,
  no model asked. Otherwise Clef Flash chooses hit, miss or unverifiable, and
  its ruling counts at 0.5 probability or above. The chat model then writes the
  sentence for that status. Below 0.5, or if Clef Flash fails, the chat model
  decides, as before.

Guardrails: `max_tokens` on every call; AI Gateway caching; KV roast cache by
normalized input hash (duplicates cost zero); global cap 500 roasts/day; 5
roasts/hour per visitor.

**Neurons/day** (Workers AI free allocation: 10,000/day, shared by every project
on the account). Measured on 2026-12-22: picking the story ~100 neurons, a
prediction ~50; an issue is of the same order. A roast is ~400 tokens in and
~120 out, about 20 neurons. Clef Flash costs well under 1 neuron per call.

| Load           | Editorial | Roasts              | Total           | Free allocation |
| -------------- | --------- | ------------------- | --------------- | --------------- |
| 100 roasts/day | ≈ 300     | ~100 calls ≈ 2,000  | **~2,300/day**  | ~23%            |
| 500 roasts/day | ≈ 300     | ~500 calls ≈ 10,000 | **~10,300/day** | ~103%           |

Real-world duplicate submissions + gateway caching push roast cost below these
numbers.

## Security

- Turnstile validated server-side (`siteverify`) on every roast.
- Roast input ≤ 500 chars, control chars stripped, all user text HTML-escaped
  server-side and inserted via `textContent` client-side.
- Unsafe/abusive submissions get a canned deflection and `visible=0`.
- Anonymous visitors: HMAC-signed `uid` cookie
  (`HttpOnly; Secure;
  SameSite=Lax`), no accounts, no PII.
- CSP (self + Google Fonts + Turnstile), `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options` on all HTML responses.
- `/admin` JWT verification as described above — header presence is never
  trusted.

## Project layout

```
deno.json           tasks: dev, deploy, test, db:migrate:*, seed
wrangler.toml       bindings: AI, DB (D1), KV, assets, cron 0 0 * * *
migrations/         D1 schema
scripts/seed.sql    demo data for local dev
src/
  index.ts          Hono app: fetch + scheduled entrypoints, middleware
  routes/           pages, api (roast/vote/bet/health), og, admin sub-routers
  components/       hono/jsx SSR components (layout, sections, doodles)
  pages/            page components (issue, archive, oracle, roast, admin)
  pipeline/         harvest, cluster, generate, predict, verify, run, parsers
  ai/               model ids, prompts, gateway helper
  lib/              d1, kv, cookies, turnstile, access-jwt, i18n, rss, html
  content/i18n.ts   EN/RU UI strings (the only file containing Russian)
assets/             styles.css, client.js (served via Workers Assets)
test/               parsers, access-jwt, router, i18n, rate limiter, feed parser
e2e/                Playwright/Deno e2e suite + 100% business-route coverage
                    gate (`deno task test:e2e`) — see e2e/README.md
```

## License

[GNU Affero General Public License v3.0](LICENSE)
