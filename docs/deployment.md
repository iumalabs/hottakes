# Deployment

First-time production setup of your own instance. Day-to-day deploys happen from
GitHub through Cloudflare Workers Builds (step 6).

## 1. Bindings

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

Then push — deployments happen from GitHub (step 6).

## 2. Secrets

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

## 3. AI Gateway

Create a gateway named **`hottakes-gw`** (Dashboard → AI → AI Gateway → Create
gateway) and enable caching. All `env.AI.run` calls are routed through it; if
the gateway does not exist the code falls back to direct Workers AI calls, so
this is a soft dependency — but you want it for caching, logs, and rate
visibility.

## 4. Turnstile

1. Dashboard → Turnstile → Add site. Widget mode: **Managed**; the widget is
   rendered with `appearance=interaction-only` (invisible unless challenged).
2. Hostnames: `hottakes.iuma.dev` plus your `*.workers.dev` host during
   development.
3. Put the **site key** in `wrangler.toml` (`TURNSTILE_SITE_KEY`) and the
   **secret key** in the `TURNSTILE_SECRET` secret.

The committed site key is the Turnstile _test_ key (always passes) — replace it
for production.

## 5. Cloudflare Access for `/admin`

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

## 6. Deployments (Cloudflare Workers Builds, single Worker)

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

## 7. Custom domain (manual, owner step)

Deployment targets the default `workers.dev` subdomain only. To attach
`hottakes.iuma.dev`: Dashboard → Workers & Pages → hottakes → Settings → Domains
& Routes → **Add custom domain**. Canonical URLs, OG tags, RSS and sitemap
already emit `https://hottakes.iuma.dev` (the `.dev` TLD is HSTS-preloaded, so
HTTPS-only everywhere).
