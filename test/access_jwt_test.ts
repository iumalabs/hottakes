import { assertEquals } from "@std/assert";
import { type Jwk, verifyAccessJwt } from "../src/lib/access-jwt.ts";

const enc = new TextEncoder();

function b64url(data: Uint8Array | string): string {
  const bytes = typeof data === "string" ? enc.encode(data) : data;
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function makeKeyAndSigner() {
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const pubJwk = await crypto.subtle.exportKey(
    "jwk",
    pair.publicKey,
  ) as unknown as Jwk;
  const jwk: Jwk = { kid: "test-kid", kty: "RSA", n: pubJwk.n, e: pubJwk.e };
  const sign = async (payload: Record<string, unknown>): Promise<string> => {
    const header = b64url(JSON.stringify({ alg: "RS256", kid: "test-kid" }));
    const body = b64url(JSON.stringify(payload));
    const sig = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      pair.privateKey,
      enc.encode(`${header}.${body}`),
    );
    return `${header}.${body}.${b64url(new Uint8Array(sig))}`;
  };
  return { jwk, sign };
}

const OPTS = {
  aud: "expected-aud",
  issuer: "https://team.cloudflareaccess.com",
  now: 1000,
};

Deno.test("access jwt: valid token accepted", async () => {
  const { jwk, sign } = await makeKeyAndSigner();
  const token = await sign({
    aud: ["expected-aud"],
    exp: 2000,
    iss: OPTS.issuer,
    email: "a@b.c",
  });
  const r = await verifyAccessJwt(token, () => Promise.resolve([jwk]), OPTS);
  assertEquals(r.ok, true);
});

Deno.test("access jwt: expired token rejected", async () => {
  const { jwk, sign } = await makeKeyAndSigner();
  const token = await sign({
    aud: ["expected-aud"],
    exp: 500,
    iss: OPTS.issuer,
  });
  const r = await verifyAccessJwt(token, () => Promise.resolve([jwk]), OPTS);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "expired");
});

Deno.test("access jwt: wrong aud rejected", async () => {
  const { jwk, sign } = await makeKeyAndSigner();
  const token = await sign({ aud: ["other-app"], exp: 2000, iss: OPTS.issuer });
  const r = await verifyAccessJwt(token, () => Promise.resolve([jwk]), OPTS);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "aud mismatch");
});

Deno.test("access jwt: tampered signature rejected", async () => {
  const { jwk, sign } = await makeKeyAndSigner();
  const token = await sign({
    aud: ["expected-aud"],
    exp: 2000,
    iss: OPTS.issuer,
  });
  const [h] = token.split(".");
  const forgedPayload = b64url(
    JSON.stringify({ aud: ["expected-aud"], exp: 9999, iss: OPTS.issuer }),
  );
  const forged = `${h}.${forgedPayload}.${token.split(".")[2]}`;
  const r = await verifyAccessJwt(forged, () => Promise.resolve([jwk]), OPTS);
  assertEquals(r.ok, false);
});

Deno.test("access jwt: garbage and unknown kid rejected", async () => {
  const { jwk } = await makeKeyAndSigner();
  const provider = () => Promise.resolve([jwk]);
  assertEquals((await verifyAccessJwt("not-a-jwt", provider, OPTS)).ok, false);
  assertEquals((await verifyAccessJwt("a.b.c", provider, OPTS)).ok, false);
  const otherKid = b64url(JSON.stringify({ alg: "RS256", kid: "nope" }));
  const body = b64url(
    JSON.stringify({ aud: ["expected-aud"], exp: 2000, iss: OPTS.issuer }),
  );
  assertEquals(
    (await verifyAccessJwt(`${otherKid}.${body}.AAAA`, provider, OPTS)).ok,
    false,
  );
});
