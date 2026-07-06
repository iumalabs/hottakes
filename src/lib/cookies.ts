/**
 * Signed anonymous visitor id ("uid") cookie. Value format: `<random>.<hmac>`.
 * HMAC-SHA256 over the random part with COOKIE_HMAC_SECRET. No PII.
 */

const COOKIE_NAME = "uid";
const DEV_SECRET = "dev-insecure-secret"; // used only when the secret is not configured (local dev)

async function hmac(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0"))
    .join("").slice(
      0,
      32,
    );
}

export function parseCookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  const header = req.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

/**
 * Returns the verified uid from the request cookie, or mints a new one.
 * `setCookie` is non-null when the caller must attach a Set-Cookie header.
 */
export async function getOrCreateUid(
  req: Request,
  secret: string | undefined,
): Promise<{ uid: string; setCookie: string | null }> {
  const s = secret || DEV_SECRET;
  const raw = parseCookies(req)[COOKIE_NAME];
  if (raw) {
    const [id, sig] = raw.split(".");
    if (id && sig && (await hmac(id, s)) === sig) {
      return { uid: id, setCookie: null };
    }
  }
  const id = crypto.randomUUID().replaceAll("-", "");
  const value = `${id}.${await hmac(id, s)}`;
  const setCookie =
    `${COOKIE_NAME}=${value}; Max-Age=31536000; Path=/; HttpOnly; Secure; SameSite=Lax`;
  return { uid: id, setCookie };
}
