import { assertEquals, assertThrows } from "@std/assert";
import {
  extractJson,
  parseCluster,
  parseIssueTakes,
  parsePrediction,
  parseRoast,
  parseVerdict,
} from "../src/pipeline/parsers.ts";

Deno.test("extractJson recovers fenced JSON", () => {
  const out = extractJson('Sure! Here you go:\n```json\n{"a": 1}\n```');
  assertEquals(out.a, 1);
});

Deno.test("extractJson rejects non-JSON", () => {
  assertThrows(() => extractJson("no json here"));
  assertThrows(() => extractJson("[1,2,3]"));
});

Deno.test("parseCluster: good output", () => {
  const r = parseCluster(
    '{"story_title":"Big story","item_indices":[0,2,2,5],"why":"x"}',
    6,
  );
  assertEquals(r.story_title, "Big story");
  assertEquals(r.item_indices, [0, 2, 5]); // deduped
});

Deno.test("parseCluster: drops out-of-range indices, rejects empty", () => {
  const r = parseCluster('{"story_title":"t","item_indices":[1,99]}', 3);
  assertEquals(r.item_indices, [1]);
  assertThrows(() =>
    parseCluster('{"story_title":"t","item_indices":[99]}', 3)
  );
  assertThrows(() =>
    parseCluster('{"story_title":"t","item_indices":"nope"}', 3)
  );
  assertThrows(() => parseCluster('{"item_indices":[0]}', 3));
});

const GOOD_TAKES = JSON.stringify({
  headline_en: "h",
  headline_ru: "з",
  skeptic_en: "s",
  skeptic_ru: "с",
  optimist_en: "o",
  optimist_ru: "о",
  analyst_en: "a",
  analyst_ru: "а",
});

Deno.test("parseIssueTakes: good output", () => {
  const r = parseIssueTakes("```json\n" + GOOD_TAKES + "\n```");
  assertEquals(r.headline_en, "h");
  assertEquals(r.analyst_ru, "а");
});

Deno.test("parseIssueTakes: missing field throws", () => {
  const bad = JSON.parse(GOOD_TAKES);
  delete bad.optimist_ru;
  assertThrows(() => parseIssueTakes(JSON.stringify(bad)));
  const empty = { ...JSON.parse(GOOD_TAKES), skeptic_en: "  " };
  assertThrows(() => parseIssueTakes(JSON.stringify(empty)));
});

Deno.test("parseIssueTakes: rejects a foreign-script leak in a translated field", () => {
  // Hangul syllable leaking into what should be a pure-Russian field.
  const leaked = {
    ...JSON.parse(GOOD_TAKES),
    headline_ru: "데이터-캄터 Заголовок",
  };
  assertThrows(
    () => parseIssueTakes(JSON.stringify(leaked)),
    Error,
    "unexpected script",
  );
});

Deno.test("parseIssueTakes: accepts legit Latin/Cyrillic mixing (brand names, punctuation)", () => {
  const mixed = {
    ...JSON.parse(GOOD_TAKES),
    headline_en: "OpenAI ships GPT-5, Xbox says — no thanks",
    headline_ru: "OpenAI выпустил GPT-5, Xbox говорит — нет, спасибо",
  };
  const r = parseIssueTakes(JSON.stringify(mixed));
  assertEquals(r.headline_en, mixed.headline_en);
  assertEquals(r.headline_ru, mixed.headline_ru);
});

Deno.test("parsePrediction: good and bad", () => {
  const r = parsePrediction('{"text_en":"X will ship","text_ru":"X выйдет"}');
  assertEquals(r.text_en, "X will ship");
  assertThrows(() => parsePrediction('{"text_en":"only one"}'));
});

Deno.test("parseVerdict: valid statuses only", () => {
  const r = parseVerdict(
    '{"status":"hit","verdict_en":"yes","verdict_ru":"да"}',
  );
  assertEquals(r.status, "hit");
  assertThrows(() =>
    parseVerdict('{"status":"maybe","verdict_en":"?","verdict_ru":"?"}')
  );
  assertThrows(() => parseVerdict('{"status":"hit","verdict_en":"yes"}'));
});

Deno.test("parseRoast: clamps score, tolerates string score", () => {
  assertEquals(parseRoast('{"roast":"meh","score":15,"safe":true}').score, 10);
  assertEquals(parseRoast('{"roast":"meh","score":"-3","safe":true}').score, 0);
  assertEquals(parseRoast('{"roast":"meh","score":7}').safe, true);
  assertEquals(parseRoast('{"roast":"no","score":0,"safe":false}').safe, false);
  assertThrows(() => parseRoast('{"roast":"meh"}'));
  assertThrows(() => parseRoast('{"score":5}'));
});
