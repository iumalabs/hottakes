# e2e/

Playwright-driven, business-logic-focused end-to-end tests for Hot Takes, run
under Deno. Everything related to e2e testing lives in this directory, including
its own `deno.json` (imports + the `dom` lib the browser-callback code needs);
the only thing touching the rest of the repo is two convenience tasks in the
root `deno.json` (`test:e2e`, `test:e2e:install`).

## Run it

```sh
deno task test:e2e:install   # once: downloads the Playwright chromium build
deno task test:e2e           # full run: fresh state -> tests -> coverage gate
```

`deno task test:e2e` is a single self-contained command (`e2e/run.ts`). It:

1. Wipes `e2e/.state/` and `e2e/.artifacts/` (previous run's local D1/KV +
   coverage report — never touches your `.wrangler/state` dev database).
2. Applies migrations, `scripts/seed.sql` (same demo data `deno task seed`
   uses), then `e2e/fixtures/seed.sql` (extra e2e-owned fixtures — see below).
3. Starts an isolated `wrangler dev` on port `8799` against that state.
4. Runs every `e2e/tests/*_test.ts` file as one `deno test` process.
5. Tears the server down and writes a route-coverage report.
6. Exits non-zero if any test failed **or** coverage is under 100%.

Takes several minutes end-to-end — most of that is real browser navigations
(Google Fonts, the Turnstile widget) plus a handful of genuine Workers AI calls
(see "AI calls" below), not mocked.

To iterate on a single file while authoring tests, run your own server once and
point `deno test` at just that file:

```sh
deno run -A npm:wrangler@latest d1 migrations apply hottakes-db --local --persist-to e2e/.state
deno run -A npm:wrangler@latest d1 execute hottakes-db --local --persist-to e2e/.state --file=scripts/seed.sql
deno run -A npm:wrangler@latest d1 execute hottakes-db --local --persist-to e2e/.state --file=e2e/fixtures/seed.sql
deno run -A npm:wrangler@latest dev --port 8799 --persist-to e2e/.state \
  --var ADMIN_ACCESS_AUD:e2e-test-aud-000 --var TURNSTILE_SITE_KEY:1x00000000000000000000AA
# in another shell:
deno test -A --config e2e/deno.json e2e/tests/oracle_test.ts
```

## Layout

```
e2e/
  deno.json           own imports (playwright, @std/assert, @std/path) + the
                      `dom` lib the Playwright browser-callback code needs
  run.ts              orchestrator (see above) — `deno task test:e2e` entrypoint
  support/
    config.ts          ports, paths, the two test-only var overrides
    server.ts           spawns wrangler dev, waits for readiness, parses its
                         request log for route-coverage hits, tears down
    seed.ts              migrate + seed helpers
    browser.ts           one shared Playwright chromium instance per test run
    http.ts               direct-fetch helpers (CookieJar, postJson) for API-contract
                         tests that don't need a real browser
    coverage.ts          the route manifest + hit tracking + report
  fixtures/seed.sql   e2e-owned extra data layered on scripts/seed.sql (a second
                      issue, resolved/unverifiable predictions, a hidden roast,
                      an HTML/script-payload roast) — every id/date here is
                      namespaced to avoid colliding with the base seed
  tests/*_test.ts     the suite, one file per business area
```

## What "coverage" means here

The app under test runs inside `wrangler dev` (workerd), a separate process
Deno's V8 coverage instrumentation can't see — so this isn't statement coverage.
Instead, `support/coverage.ts` maintains a manifest of every business-reachable
route (every page, both locales, every API endpoint, every OG image, the 404
fallback) and `support/server.ts` parses wrangler's own request log
(`[wrangler:info] GET /path 200 OK (12ms)`) to record which ones actually got
exercised. `deno task test:e2e` fails if any manifest route was never hit. The
report is written to `e2e/.artifacts/route-hits.json`.

If you add a new route, add it to `MANIFEST` in `support/coverage.ts` and make
sure some test exercises it — otherwise the coverage gate will fail the run.

## Test-only environment overrides

Two things about production config don't work against `localhost`, so
`support/server.ts` overrides them for this isolated `wrangler dev` process only
(never touches `.dev.vars` or `wrangler.toml`):

- **`ADMIN_ACCESS_AUD`** — unset locally, `/admin/*` fails closed with `503`
  (already covered by the unit tests in `test/`). Setting a fake AUD here
  instead exercises the real Access-JWT rejection path (`403` on a missing or
  spoofed token) — the more interesting security property to verify in e2e.
- **`TURNSTILE_SITE_KEY`** — production's sitekey is hostname-locked to
  `hottakes.iuma.dev`/`*.workers.dev` and errors (`110200`) on `localhost`.
  Overridden with Cloudflare's universal always-pass test sitekey
  (`1x00000000000000000000AA`), which pairs with the test secret already in
  `.dev.vars` (`TURNSTILE_SECRET`). This is what makes the real roast happy-path
  test possible without mocking anything.

## AI calls are real, not mocked

`POST /api/roast` hits the real Workers AI binding (local `wrangler dev` always
proxies AI to your Cloudflare account — see docs/architecture.md "Model
selection & cost" section). The suite makes exactly **6** real calls total: 1 in
the roast happy-path test, 5 in the rate-limit test (the 6th request in that
test is expected to be blocked _before_ reaching AI). Negligible against the
free tier, but it's why those two test files are the slow part of the run and
why they're not further parallelized/duplicated.

Both of those tests tolerate — and the rate-limit test explicitly documents — a
known intermittent upstream failure
([#14](https://github.com/iumalabs/hottakes/issues/14)): the roast model
occasionally emits invalid JSON escapes that `extractJson()` couldn't parse,
producing a 502. Caught live while first authoring these tests, filed separately
with repro evidence; a repair-and-retry fix for `extractJson()` has since landed
in `src/pipeline/parsers.ts` (own unit test coverage in `test/parsers_test.ts`),
and re-runs of this suite after that fix show it — all 5 rate-limit-test AI
calls succeeding with no 502s. The tolerance stays in these two tests anyway: it
costs nothing when the bug doesn't fire, and keeps the suite from flaking again
if a different malformed-output shape slips through in the future.

Pull requests of Dependabot run without Workers AI, because GitHub gives them no
repository secrets. There the roast happy-path test is skipped, and the
rate-limit test gets a 502 for every call that reaches AI. All other tests run
as usual.

## Known gap: admin UI isn't click-tested

`/admin` is gated by a real Cloudflare Access JWT, cryptographically verified
against the team's live JWKS certs — there's no way to mint a valid token from a
test without a real Access service-auth credential. `admin_gate_test.ts`
verifies the security boundary itself (missing token → 403, spoofed token → 403,
every admin route is gated, not just `/admin/whoami`), which is the part that
actually matters for an e2e suite. Clicking through the admin dashboard's forms
would need a service-auth token injected via secrets, which is out of scope here
— the existing unit tests + this gate coverage are the safety net for that
surface.
