# Development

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
# exist for the Builds dashboard commands and emergencies — see docs/deployment.md.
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

## CI/CD (GitHub Actions)

Jobs run on the self-hosted runners from
[maksimyugai/github-runners](https://github.com/maksimyugai/github-runners): CI
and release-please on the `general` pool, semgrep on `docker` (it uses
`docker run`), D1 migrations on `deploy`. Pull requests from forks fall back to
GitHub-hosted runners, and their runs need approval (Settings → Actions →
General → "Require approval for all external contributors").

- **Pull requests to `main`** run `.github/workflows/ci.yml`:
  - `static-analysis` — formatting, lint, typecheck (worker + client), the
    AI-isolation check, `test/` unit tests, a dry-run bundle.
  - `e2e` — the Playwright suite in `e2e/` against an isolated local
    `wrangler dev` (real D1/KV emulation, real Workers AI calls). Gates the PR
    on both test pass/fail and 100% business-route coverage — see
    [`e2e/README.md`](../e2e/README.md).
  - `sast` (semgrep), `codeql`.
- **Merges to `main`**: Cloudflare Workers Builds deploys production
  ([deployment](deployment.md)); `.github/workflows/migrate.yml` applies D1
  migrations when `migrations/**` changed.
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

## Releases (semver via release-please)

[`release-please`](https://github.com/googleapis/release-please) tracks
[Conventional Commits](https://www.conventionalcommits.org/) on `main` and keeps
a release PR open with the next version bump and changelog. Merging that PR tags
the release and updates `deno.json`'s `version`. Config lives in
`release-please-config.json` / `.release-please-manifest.json`; the workflow is
`.github/workflows/release-please.yml`. No secrets required — it uses the
default `GITHUB_TOKEN`, which needs **Settings → Actions → General → Allow
GitHub Actions to create and approve pull requests** turned on. Without it the
workflow fails with "GitHub Actions is not permitted to create or approve pull
requests".

Commit prefixes that drive the version bump: `fix:` → patch, `feat:` → minor,
`feat!:`/`fix!:` (or a `BREAKING CHANGE:` footer) → major. Everything else
(`chore:`, `docs:`, `test:`, etc.) is changelog-silent and doesn't bump.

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
