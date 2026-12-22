import { assertEquals, assertThrows } from "@std/assert";
import { choiceOf, noulOf } from "../src/ai/decide.ts";
import { ROAST_SAFE_THRESHOLD, roastIsSafe } from "../src/ai/roastSafety.ts";
import { decideVerdict } from "../src/pipeline/verdict.ts";
import { verifyUser } from "../src/ai/prompts.ts";
import type { Env } from "../src/types.ts";

/** An Env whose AI binding answers with `result` (or throws) and counts calls. */
function fakeEnv(result: unknown | Error) {
  const calls: { model: string; inputs: Record<string, unknown> }[] = [];
  const env = {
    AI_GATEWAY: "",
    AI: {
      run: (model: string, inputs: Record<string, unknown>) => {
        calls.push({ model, inputs });
        if (result instanceof Error) return Promise.reject(result);
        return Promise.resolve(result);
      },
    },
  } as unknown as Env;
  return { env, calls };
}

const PRED = {
  text_en: "Acme will ship a robot this week.",
  made_at: "2026-12-14",
  due_date: "2026-12-21",
};
const EVIDENCE = [{ title: "Acme ships robot", summary: "It shipped." }];

Deno.test("noulOf: returns the probability, rejects anything else", () => {
  assertEquals(noulOf({ safe: { type: "noul", noul: 0.93 } }, "safe"), 0.93);
  assertThrows(() => noulOf({}, "safe"));
  assertThrows(() => noulOf({ safe: { noul: 1.5 } }, "safe"));
  assertThrows(() => noulOf({ safe: { noul: "0.9" } }, "safe"));
});

Deno.test("choiceOf: accepts only an offered option", () => {
  const ok = choiceOf(
    { s: { choice: "miss", confidence: 0.3 } },
    "s",
    ["hit", "miss"] as const,
  );
  assertEquals(ok, { choice: "miss", confidence: 0.3 });
  assertThrows(() =>
    choiceOf({ s: { choice: "maybe" } }, "s", ["hit", "miss"] as const)
  );
});

Deno.test("roastIsSafe: applies the threshold to Clef Flash's answer", async () => {
  const safe = fakeEnv({ answers: { safe: { type: "noul", noul: 0.9 } } });
  assertEquals(await roastIsSafe(safe.env, "my startup idea"), true);
  assertEquals(safe.calls[0].model, "@cf/cloudflare/clef-flash");
  const unsafe = fakeEnv({
    answers: { safe: { noul: ROAST_SAFE_THRESHOLD - 0.01 } },
  });
  assertEquals(await roastIsSafe(unsafe.env, "hate"), false);
});

Deno.test("roastIsSafe: a failed call throws, so the caller can fall back", async () => {
  const { env } = fakeEnv(new Error("AI down"));
  let threw = false;
  try {
    await roastIsSafe(env, "x");
  } catch {
    threw = true;
  }
  assertEquals(threw, true);
});

Deno.test("decideVerdict: no headlines is unverifiable without a model call", async () => {
  const { env, calls } = fakeEnv(new Error("must not be called"));
  assertEquals(await decideVerdict(env, PRED, []), "unverifiable");
  assertEquals(calls.length, 0);
});

Deno.test("decideVerdict: uses a confident ruling", async () => {
  const { env } = fakeEnv({
    answers: {
      status: {
        choice: "hit",
        probabilities: { hit: 0.76, miss: 0.17, unverifiable: 0.07 },
      },
    },
  });
  assertEquals(await decideVerdict(env, PRED, EVIDENCE), "hit");
});

Deno.test("decideVerdict: an unsure ruling or a failure leaves it to the chat model", async () => {
  const unsure = fakeEnv({
    answers: {
      status: {
        choice: "miss",
        probabilities: { hit: 0.3, miss: 0.45, unverifiable: 0.25 },
      },
    },
  });
  assertEquals(await decideVerdict(unsure.env, PRED, EVIDENCE), null);
  const odd = fakeEnv({ answers: { status: { choice: "maybe" } } });
  assertEquals(await decideVerdict(odd.env, PRED, EVIDENCE), null);
  const down = fakeEnv(new Error("AI down"));
  assertEquals(await decideVerdict(down.env, PRED, EVIDENCE), null);
});

Deno.test("verifyUser: hands the ruling to the chat model", () => {
  const msg = verifyUser(PRED.text_en, EVIDENCE, "miss");
  assertEquals(msg.includes('already ruled: "miss"'), true);
  assertEquals(
    verifyUser(PRED.text_en, EVIDENCE).includes("already ruled"),
    false,
  );
  assertEquals(verifyUser(PRED.text_en, []).includes("(none)"), true);
});
