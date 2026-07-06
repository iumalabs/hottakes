import type { KVNamespace } from "../types.ts";

/**
 * Best-effort KV counter with TTL. KV is not atomic, which is acceptable for
 * abuse throttling (worst case a couple of extra requests slip through).
 * Returns the counter value after incrementing.
 */
export async function incrCounter(
  kv: KVNamespace,
  key: string,
  ttlSeconds: number,
): Promise<number> {
  const current = parseInt((await kv.get(key)) ?? "0", 10) || 0;
  const next = current + 1;
  await kv.put(key, String(next), { expirationTtl: ttlSeconds });
  return next;
}

export async function getCounter(
  kv: KVNamespace,
  key: string,
): Promise<number> {
  return parseInt((await kv.get(key)) ?? "0", 10) || 0;
}

/** Rate limit check: returns true when the caller is over the limit. */
export async function overLimit(
  kv: KVNamespace,
  key: string,
  limit: number,
  ttlSeconds: number,
): Promise<boolean> {
  const n = await incrCounter(kv, key, ttlSeconds);
  return n > limit;
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
