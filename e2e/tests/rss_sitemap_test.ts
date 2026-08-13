import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { BASE_URL } from "../support/config.ts";

Deno.test("rss: /rss.xml is well-formed and lists issues in English", async () => {
  const res = await fetch(BASE_URL + "/rss.xml");
  assertEquals(res.status, 200);
  assertEquals(
    res.headers.get("content-type"),
    "application/rss+xml; charset=utf-8",
  );
  const xml = await res.text();
  assertStringIncludes(xml, '<rss version="2.0">');
  assertStringIncludes(xml, "<language>en</language>");
  const itemCount = xml.split("<item>").length - 1;
  assert(
    itemCount >= 2,
    "expected at least the two seeded issues as RSS items",
  );
  assertStringIncludes(xml, "E2E Fixture: Yesterday");
});

Deno.test("rss: /ru/rss.xml carries the Russian headline and language tag", async () => {
  const res = await fetch(BASE_URL + "/ru/rss.xml");
  assertEquals(res.status, 200);
  const xml = await res.text();
  assertStringIncludes(xml, "<language>ru</language>");
  assertStringIncludes(xml, "E2E-фикстура: вчерашний выпуск");
});

Deno.test("sitemap: includes every static/issue/roast URL in both locales, excludes hidden roasts", async () => {
  const res = await fetch(BASE_URL + "/sitemap.xml");
  assertEquals(res.status, 200);
  assertEquals(
    res.headers.get("content-type"),
    "application/xml; charset=utf-8",
  );
  const xml = await res.text();

  for (const path of ["/archive", "/oracle", "/how"]) {
    assertStringIncludes(xml, `https://hottakes.iuma.dev${path}</loc>`);
    assertStringIncludes(xml, `https://hottakes.iuma.dev/ru${path}</loc>`);
  }
  assertStringIncludes(
    xml,
    "https://hottakes.iuma.dev/roast/demo00000001</loc>",
  );
  assertStringIncludes(
    xml,
    "https://hottakes.iuma.dev/roast/e2exsscheck1</loc>",
  );
  assert(
    !xml.includes("/roast/e2ehidden001<"),
    "a hidden roast must never be listed in the public sitemap",
  );
});
