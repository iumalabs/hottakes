import { assert, assertEquals } from "@std/assert";
import app from "../src/index.ts";

// Routes that never touch bindings can be exercised without an env.
Deno.test("app: unknown path renders 404 page in the right locale", async () => {
  const en = await app.fetch(new Request("http://x/definitely-missing"));
  assertEquals(en.status, 404);
  assert((await en.text()).includes("404"));
  const ru = await app.fetch(new Request("http://x/ru/definitely-missing"));
  assertEquals(ru.status, 404);
  assert((await ru.text()).includes("Скептик"));
});

Deno.test("app: HTML responses carry security headers", async () => {
  const res = await app.fetch(new Request("http://x/nope"));
  assert(
    res.headers.get("Content-Security-Policy")?.includes("default-src 'self'"),
  );
  assertEquals(res.headers.get("X-Content-Type-Options"), "nosniff");
});

Deno.test("app: method matters", async () => {
  const res = await app.fetch(
    new Request("http://x/api/vote", { method: "GET" }),
  );
  assertEquals(res.status, 404);
});
