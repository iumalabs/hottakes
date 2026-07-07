// 64 URL-safe characters: 256 % 64 === 0, so mapping bytes with a mask
// is uniform (no modulo bias — flagged by CodeQL js/biased-cryptographic-random).
const ALPHABET =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";

/** URL-safe random id (crypto-strong, uniform), default 12 chars. */
export function nanoid(size = 12): string {
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  let out = "";
  for (const b of bytes) out += ALPHABET[b & 63];
  return out;
}
