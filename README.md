# Hot Takes

> **hottakes.dev** — _We argue. Wanna bet?_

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
deno task hooks:install      # enable the git pre-commit hook (lint+fmt+check+test)

# There is NO local deploy task on purpose: every deployment goes through
# GitHub — see "Deployments" below.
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
2. Hostnames: `hottakes.dev` plus your `*.workers.dev` host during development.
3. Put the **site key** in `wrangler.toml` (`TURNSTILE_SITE_KEY`) and the
   **secret key** in the `TURNSTILE_SECRET` secret.

The committed site key is the Turnstile _test_ key (always passes) — replace it
for production.

### 5. Cloudflare Access for `/admin`

1. Zero Trust dashboard → Access → Applications → **Add an application** →
   _Self-hosted_.
2. Application domain: `hottakes.dev/admin*` — and add the workers.dev URL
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

**Bonus (documented, not built):** for a private preview of tomorrow's draft
issue, create a second Access application in **service auth** mode (Access →
Service Auth token), scope it to e.g. `hottakes.dev/preview*`, and have the
consumer send `CF-Access-Client-Id`/`CF-Access-Client-Secret`; the Worker would
verify the resulting JWT the same way with that app's AUD.

### 6. Deployments (all through GitHub, no local deploys)

Two pipelines, zero local deploy commands:

1. **Preview — Cloudflare Workers Builds (GitHub integration), non-main
   branches.** Push any branch → Cloudflare builds and deploys the
   `hottakes-preview` Worker (`https://hottakes-preview.<account>.workers.dev`;
   shared D1/KV, cron disabled, `X-Robots-Tag: noindex` on every response).

   Dashboard setup — Workers & Pages → **hottakes-preview** → Settings → Builds
   → Connect repository `maksimyugai/hottakes`:

   | Field          | Value                                                                                                                          |
   | -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
   | Build command  | `deno task build`                                                                                                              |
   | Deploy command | `deno run -A npm:wrangler@latest deploy --env preview`                                                                         |
   | Branches       | build non-production branches; the deploy command always targets the preview env, so this integration never touches production |

   The Workers Builds image ships with Deno preinstalled, so `deno task` works
   as-is; `deno task build` also runs `deno install`, creating the
   `node_modules` that wrangler's bundler needs.

2. **Production — GitHub Actions, `main` only.** Merging a PR to `main` runs
   `.github/workflows/migrate-and-deploy.yml`: tests → remote D1 migrations →
   `wrangler deploy`. Requires the `CLOUDFLARE_API_TOKEN` /
   `CLOUDFLARE_ACCOUNT_ID` repository secrets (see CI/CD below).

**Escape hatch — manual deploy from your machine.** If you really need to
(pipelines down, emergency fix) and you are authenticated with Cloudflare
(`deno run -A npm:wrangler@latest login`, or `CLOUDFLARE_API_TOKEN` +
`CLOUDFLARE_ACCOUNT_ID` in the environment), plain wrangler commands still work:

```sh
deno run -A npm:wrangler@latest deploy --env preview   # preview worker
deno run -A npm:wrangler@latest deploy                 # production (hottakes.dev)
```

This is deliberately not wrapped in a `deno task` so it never happens by muscle
memory.

To lock the preview behind Cloudflare Access: create a self-hosted Access app
for `hottakes-preview.<account>.workers.dev`, then set the secret
`PREVIEW_ACCESS_AUD` (its AUD tag) for the preview env:
`deno run -A npm:wrangler@latest secret put PREVIEW_ACCESS_AUD --env preview`
(requires `ACCESS_TEAM_DOMAIN` var). Until both are set the preview is public
but unindexed. Preview secrets are separate: set `TURNSTILE_SECRET` and
`COOKIE_HMAC_SECRET` with `--env preview` too.

### 7. CI/CD (GitHub Actions)

- **Pull requests to `main`** run `.github/workflows/ci.yml`: formatting, lint,
  typecheck (worker + client), the AI-isolation check, tests, a dry-run bundle,
  plus security checks — gitleaks (secret scanning over full history) and
  semgrep (`p/security-audit`, `p/secrets`, `p/typescript`).
- **Merges to `main`** run `.github/workflows/migrate-and-deploy.yml`: tests →
  remote D1 migrations → production deploy. Production deploys ONLY from `main`
  via CI; non-main branches deploy to the preview Worker via Cloudflare Workers
  Builds (section 6).

Required repository secrets (Settings → Secrets and variables → Actions):

| Secret                  | Value                                                            |
| ----------------------- | ---------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | API token with Workers Scripts: Edit, D1: Edit, Workers KV: Edit |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account id                                       |

### 8. Custom domain (manual, owner step)

Deployment targets the default `workers.dev` subdomain only. To attach
`hottakes.dev`: Dashboard → Workers & Pages → hottakes → Settings → Domains &
Routes → **Add custom domain**. Canonical URLs, OG tags, RSS and sitemap already
emit `https://hottakes.dev` (the `.dev` TLD is HSTS-preloaded, so HTTPS-only
everywhere).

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

| Use                      | Model                                      | Why                                                |
| ------------------------ | ------------------------------------------ | -------------------------------------------------- |
| Editorial (≤5 calls/day) | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | best persona quality per neuron; volume negligible |
| Roasts (user volume)     | `@cf/meta/llama-3.1-8b-instruct-fp8`       | cheap + fast; prompt carries the style             |

> The spec's original `@cf/meta/llama-3.1-8b-instruct` was deprecated by
> Cloudflare on 2026-05-30; the fp8 variant is the drop-in replacement. If roast
> quality disappoints, switch `ROAST_MODEL` to `EDITORIAL_MODEL` in
> `src/ai/models.ts` (one line).

Guardrails: `max_tokens` on every call; AI Gateway caching; KV roast cache by
normalized input hash (duplicates cost zero); global cap 500 roasts/day; 5
roasts/hour per visitor.

**Expected neurons/day** (Workers AI free tier: 10,000/day. Approximate, based
on ~1k-token prompts / ~0.4k-token outputs for roasts and ~4k/3k for editorial
calls):

| Load           | Editorial (70B) | Roasts (8B)        | Total          | Free tier |
| -------------- | --------------- | ------------------ | -------------- | --------- |
| 100 roasts/day | ~4 calls ≈ 500  | ~100 calls ≈ 400   | **~900/day**   | ~9%       |
| 500 roasts/day | ~4 calls ≈ 500  | ~500 calls ≈ 2,000 | **~2,500/day** | ~25%      |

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
```
