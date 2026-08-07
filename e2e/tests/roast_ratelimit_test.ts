import { assert, assertEquals } from "@std/assert";
import { CookieJar, postJson } from "../support/http.ts";

// Business rule: 5 roasts/hour per visitor (src/routes/api.ts PER_VISITOR_HOURLY).
// The rate-limit counter increments before the AI call runs (see api.ts),
// so it counts *attempts*, not just successes — an attempt that 502s from a
// known upstream AI-JSON-parsing flake (filed separately) still consumes one
// of the 5 slots. This test asserts exactly that: whatever mix of 200/502 the
// first 5 attempts land on, none of them may ever be 429, and the 6th must be.
//
// Each request must carry distinct text — identical text short-circuits on
// the roast cache before the rate limiter ever runs, which would make this
// test pass for the wrong reason.
Deno.test({
  name:
    "roast API: the 6th distinct roast in an hour from one visitor is rate-limited",
  fn: async () => {
    const jar = new CookieJar();
    for (let i = 0; i < 5; i++) {
      const res = await postJson<{ error?: string }>("/api/roast", {
        text: `rate limit probe #${i} ${crypto.randomUUID()}`,
        lang: "en",
        turnstileToken: "any-non-empty-token-the-test-secret-accepts",
      }, jar);
      assert(
        res.status === 200 || res.status === 502,
        `request ${i}: expected 200 or a transient 502, got ${res.status} ${
          JSON.stringify(res.data)
        }`,
      );
    }
    const sixth = await postJson<{ error?: string }>("/api/roast", {
      text: `rate limit probe #5 ${crypto.randomUUID()}`,
      lang: "en",
      turnstileToken: "any-non-empty-token-the-test-secret-accepts",
    }, jar);
    assertEquals(sixth.status, 429);
    assertEquals(sixth.data.error, "ratelimited");
  },
  sanitizeOps: false,
  sanitizeResources: false,
});
