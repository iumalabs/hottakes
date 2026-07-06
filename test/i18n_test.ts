import { assert, assertEquals } from "@std/assert";
import { STRINGS } from "../src/content/i18n.ts";
import { fmtDate, langPath, t } from "../src/lib/i18n.ts";

Deno.test("i18n: every key has non-empty EN and RU", () => {
  for (const [key, value] of Object.entries(STRINGS)) {
    assert(
      typeof value.en === "string" && value.en.trim().length > 0,
      `${key} missing en`,
    );
    assert(
      typeof value.ru === "string" && value.ru.trim().length > 0,
      `${key} missing ru`,
    );
  }
});

Deno.test("i18n: placeholders match between locales", () => {
  const holes = (s: string) =>
    [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const [key, value] of Object.entries(STRINGS)) {
    assertEquals(
      holes(value.en),
      holes(value.ru),
      `placeholder mismatch in ${key}`,
    );
  }
});

Deno.test("t substitutes placeholders", () => {
  const s = t("en", "ticker.line", { n: 5, date: "Jul 6, 2026", sources: 42 });
  assert(s.includes("#5"));
  assert(s.includes("42"));
  assert(!s.includes("{"));
});

Deno.test("langPath prefixes RU", () => {
  assertEquals(langPath("en", "/archive"), "/archive");
  assertEquals(langPath("ru", "/archive"), "/ru/archive");
  assertEquals(langPath("ru", "/"), "/ru/");
});

Deno.test("fmtDate localizes", () => {
  assertEquals(fmtDate("en", "2026-07-06"), "Jul 6, 2026");
  assertEquals(fmtDate("ru", "2026-07-06"), "6 июл 2026");
});
