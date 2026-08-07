import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { BASE_URL } from "../support/config.ts";

Deno.test("security headers: every HTML response carries CSP + hardening headers", async () => {
  const res = await fetch(BASE_URL + "/");
  const csp = res.headers.get("content-security-policy") ?? "";
  assertStringIncludes(csp, "default-src 'self'");
  assertStringIncludes(csp, "https://challenges.cloudflare.com");
  assertEquals(res.headers.get("x-content-type-options"), "nosniff");
  assertEquals(res.headers.get("x-frame-options"), "DENY");
  assertEquals(
    res.headers.get("referrer-policy"),
    "strict-origin-when-cross-origin",
  );
});

Deno.test("security headers: also present on error/404 responses", async () => {
  const res = await fetch(BASE_URL + "/nope-not-a-route");
  assertEquals(res.status, 404);
  assert(res.headers.get("content-security-policy"));
  assertEquals(res.headers.get("x-content-type-options"), "nosniff");
});
