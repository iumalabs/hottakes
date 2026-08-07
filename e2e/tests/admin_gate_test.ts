import { assertEquals } from "@std/assert";
import { BASE_URL } from "../support/config.ts";

// The e2e wrangler dev process sets a fake ADMIN_ACCESS_AUD (see support/server.ts)
// so these exercise the real Access-JWT rejection path (403), not the
// "not configured" 503 fallback that's already covered by the unit tests.

Deno.test("admin gate: /admin/whoami without a Cf-Access-Jwt-Assertion header is 403", async () => {
  const res = await fetch(BASE_URL + "/admin/whoami");
  assertEquals(res.status, 403);
  const body = await res.json();
  assertEquals(body.error, "missing access token");
});

Deno.test("admin gate: a spoofed/garbage Access JWT is rejected with 403, never trusted", async () => {
  const res = await fetch(BASE_URL + "/admin/whoami", {
    headers: { "Cf-Access-Jwt-Assertion": "not.a.valid.jwt" },
  });
  assertEquals(res.status, 403);
  const body = await res.json();
  assertEquals(typeof body.error, "string");
});

Deno.test("admin gate: /admin/ itself is gated, not just the API", async () => {
  const res = await fetch(BASE_URL + "/admin/");
  assertEquals(res.status, 403);
});

Deno.test("admin gate: mutating admin endpoints are gated too", async () => {
  const res = await fetch(BASE_URL + "/admin/rerun", { method: "POST" });
  assertEquals(res.status, 403);
});

Deno.test("admin gate: an unauthenticated visitor never sees the admin nav link", async () => {
  // Covered end-to-end in navigation_test.ts; this is the direct API contract
  // that the client-side probe in assets/client.js relies on.
  const res = await fetch(BASE_URL + "/admin/whoami", { redirect: "manual" });
  assertEquals(res.ok, false);
});
