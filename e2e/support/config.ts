import { dirname, fromFileUrl, join } from "@std/path";

/** Repo root (this file lives in e2e/support/). */
export const ROOT = dirname(dirname(dirname(fromFileUrl(import.meta.url))));

export const PORT = 8799;
export const BASE_URL = `http://localhost:${PORT}`;

/** Isolated local D1/KV persistence for the e2e run — never touches dev's .wrangler/state. */
export const PERSIST_DIR = join(ROOT, "e2e", ".state");

export const ARTIFACTS_DIR = join(ROOT, "e2e", ".artifacts");
export const COVERAGE_HITS_FILE = join(ARTIFACTS_DIR, "route-hits.json");

/**
 * Cloudflare's universal "always passes, no interaction, any hostname" test
 * sitekey. Production (wrangler.toml TURNSTILE_SITE_KEY) is scoped to
 * hottakes.iuma.dev/*.workers.dev and errors (110200 invalid hostname) on
 * localhost, so the e2e wrangler dev process overrides it — see server.ts.
 * It pairs with the equally-universal test secret already in .dev.vars
 * (TURNSTILE_SECRET), which accepts any non-empty token regardless of sitekey.
 */
export const TURNSTILE_TEST_SITEKEY = "1x00000000000000000000AA";

/**
 * Fake AUD injected only into the isolated e2e wrangler dev process (see
 * server.ts) so /admin/* exercises the real 403 "invalid Access JWT" path
 * instead of the 503 "not configured" fallback. Never a real Access app.
 */
export const ADMIN_ACCESS_AUD = "e2e-test-aud-000";

/**
 * Pull requests of Dependabot get no repository secrets, and without a token
 * wrangler dev stops because it cannot connect the AI binding. Such a run goes
 * without Workers AI. Outside CI wrangler uses its own login.
 */
export const HAS_WORKERS_AI = !Deno.env.get("CI") ||
  Boolean(Deno.env.get("CLOUDFLARE_API_TOKEN"));
