import { assert, assertEquals } from "@std/assert";
import { Router } from "../src/lib/router.ts";

const ok = () => new Response("ok");

Deno.test("router: static and param routes", () => {
  const r = new Router();
  r.get("/", ok);
  r.get("/issue/:date", ok);
  r.post("/api/vote", ok);

  assert(r.match("GET", "/"));
  const m = r.match("GET", "/issue/2026-07-06");
  assertEquals(m?.params.date, "2026-07-06");
  assert(r.match("POST", "/api/vote"));
  assertEquals(r.match("GET", "/api/vote"), null);
  assertEquals(r.match("GET", "/nope"), null);
  assertEquals(r.match("GET", "/issue/2026-07-06/extra"), null);
});

Deno.test("router: /ru prefix sets lang and strips prefix", () => {
  const r = new Router();
  r.get("/", ok);
  r.get("/issue/:date", ok);

  assertEquals(r.match("GET", "/")?.lang, "en");
  assertEquals(r.match("GET", "/ru/")?.lang, "ru");
  assertEquals(r.match("GET", "/ru")?.lang, "ru");
  const m = r.match("GET", "/ru/issue/2026-07-06");
  assertEquals(m?.lang, "ru");
  assertEquals(m?.params.date, "2026-07-06");
  // "/russia" must NOT be treated as an RU-prefixed path
  assertEquals(r.match("GET", "/russia"), null);
});

Deno.test("router: params are URL-decoded", () => {
  const r = new Router();
  r.get("/roast/:id", ok);
  assertEquals(r.match("GET", "/roast/a%20b")?.params.id, "a b");
});
