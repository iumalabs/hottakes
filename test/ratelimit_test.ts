import { assertEquals } from "@std/assert";
import { getCounter, incrCounter, overLimit } from "../src/lib/kv.ts";
import type { KVNamespace } from "../src/types.ts";

/** In-memory KV double (ignores TTL — fine for logic tests). */
function fakeKv(): KVNamespace {
  const store = new Map<string, string>();
  return {
    // deno-lint-ignore require-await
    get: async (key: string) => store.get(key) ?? null,
    // deno-lint-ignore require-await
    put: async (key: string, value: string | ArrayBuffer) => {
      store.set(key, String(value));
    },
    // deno-lint-ignore require-await
    delete: async (key: string) => {
      store.delete(key);
    },
  } as unknown as KVNamespace;
}

Deno.test("incrCounter counts up", async () => {
  const kv = fakeKv();
  assertEquals(await incrCounter(kv, "k", 60), 1);
  assertEquals(await incrCounter(kv, "k", 60), 2);
  assertEquals(await getCounter(kv, "k"), 2);
  assertEquals(await getCounter(kv, "other"), 0);
});

Deno.test("overLimit allows exactly `limit` calls", async () => {
  const kv = fakeKv();
  for (let i = 0; i < 5; i++) {
    assertEquals(
      await overLimit(kv, "rl", 5, 3600),
      false,
      `call ${i + 1} should pass`,
    );
  }
  assertEquals(
    await overLimit(kv, "rl", 5, 3600),
    true,
    "6th call should be blocked",
  );
});
