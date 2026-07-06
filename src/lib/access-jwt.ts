/**
 * Cloudflare Access JWT verification for /admin.
 * Verifies the RS256 signature against the team's public certs, plus
 * `exp`, `aud` (must include ADMIN_ACCESS_AUD) and `iss` (team domain).
 * Never trusts the mere presence of the Cf-Access-Jwt-Assertion header.
 */

export interface Jwk {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

export type CertsProvider = () => Promise<Jwk[]>;

export interface VerifyOptions {
  aud: string;
  issuer: string; // e.g. https://myteam.cloudflareaccess.com
  now?: number; // unix seconds, injectable for tests
}

function b64urlToBytes(s: string): Uint8Array {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const b64 = s.replaceAll("-", "+").replaceAll("_", "/") + pad;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function decodeJson(part: string): Record<string, unknown> {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(part)));
}

export async function verifyAccessJwt(
  token: string,
  getCerts: CertsProvider,
  opts: VerifyOptions,
): Promise<{ ok: true; email?: string } | { ok: false; reason: string }> {
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "malformed token" };

  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    header = decodeJson(parts[0]);
    payload = decodeJson(parts[1]);
  } catch {
    return { ok: false, reason: "undecodable token" };
  }
  if (header.alg !== "RS256") return { ok: false, reason: "unexpected alg" };

  const certs = await getCerts();
  const jwk = certs.find((k) => k.kid === header.kid);
  if (!jwk) return { ok: false, reason: "unknown kid" };

  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    b64urlToBytes(parts[2]) as unknown as ArrayBuffer,
    data,
  );
  if (!valid) return { ok: false, reason: "bad signature" };

  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  if (exp < now) return { ok: false, reason: "expired" };

  const aud = payload.aud;
  const audList = Array.isArray(aud) ? aud : [aud];
  if (!opts.aud || !audList.includes(opts.aud)) {
    return { ok: false, reason: "aud mismatch" };
  }

  if (typeof payload.iss !== "string" || payload.iss !== opts.issuer) {
    return { ok: false, reason: "iss mismatch" };
  }

  return {
    ok: true,
    email: typeof payload.email === "string" ? payload.email : undefined,
  };
}

/** Fetches the team certs, cached in KV for one hour. */
export function kvCachedCertsProvider(
  kv: {
    get(k: string): Promise<string | null>;
    put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>;
  },
  teamDomain: string,
): CertsProvider {
  return async () => {
    const cacheKey = "access-certs";
    const cached = await kv.get(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached) as Jwk[];
      } catch { /* refetch below */ }
    }
    const res = await fetch(
      `https://${teamDomain}.cloudflareaccess.com/cdn-cgi/access/certs`,
    );
    if (!res.ok) throw new Error(`certs fetch failed: ${res.status}`);
    const data = (await res.json()) as { keys: Jwk[] };
    await kv.put(cacheKey, JSON.stringify(data.keys), { expirationTtl: 3600 });
    return data.keys;
  };
}
