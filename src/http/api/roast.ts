import type { AppContext } from "../context.ts";
import { jsonResponse, stripControl } from "../../lib/html.ts";
import { getOrCreateUid } from "../../lib/cookies.ts";
import { verifyTurnstile } from "../../lib/turnstile.ts";
import { getCounter, incrCounter, overLimit, sha256Hex } from "../../lib/kv.ts";
import { aiChat } from "../../ai/gateway.ts";
import { ROAST_MODEL } from "../../ai/models.ts";
import { ROAST_SYSTEM, roastUser } from "../../ai/prompts.ts";
import { parseRoast } from "../../pipeline/parsers.ts";
import { nanoid } from "../../lib/nanoid.ts";
import { t } from "../../lib/i18n.ts";
import type { Lang } from "../../types.ts";

const GLOBAL_DAILY_CAP = 500;
const PER_VISITOR_HOURLY = 5;

export async function handleRoast(c: AppContext): Promise<Response> {
  const env = c.env;
  const req = c.req.raw;
  let body: { text?: string; lang?: string; turnstileToken?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "bad json" }, 400);
  }
  const lang: Lang = body.lang === "ru" ? "ru" : "en";
  const text = stripControl(String(body.text ?? "")).trim();
  if (!text) return jsonResponse({ error: "empty" }, 400);
  if (text.length > 500) {
    return jsonResponse({
      error: "too_long",
      message: t(lang, "roast.toolong"),
    }, 400);
  }

  // Turnstile (server-side)
  const ip = req.headers.get("CF-Connecting-IP");
  const tokenOk = await verifyTurnstile(
    env.TURNSTILE_SECRET,
    body.turnstileToken ?? "",
    ip,
  );
  if (!tokenOk) {
    return jsonResponse({
      error: "turnstile",
      message: t(lang, "roast.turnstile"),
    }, 403);
  }

  const { uid, setCookie } = await getOrCreateUid(req, env.COOKIE_HMAC_SECRET);
  const headers: Record<string, string> = {};
  if (setCookie) headers["Set-Cookie"] = setCookie;

  // Duplicate submissions cost zero: cache by normalized input hash.
  const hash = await sha256Hex(
    `${lang}:${text.toLowerCase().replace(/\s+/g, " ")}`,
  );
  const cached = await env.KV.get(`roastcache:${hash}`);
  if (cached) {
    return jsonResponse({ ...JSON.parse(cached), cached: true }, 200, headers);
  }

  // Global daily cap
  const date = new Date().toISOString().slice(0, 10);
  if ((await getCounter(env.KV, `roastcount:${date}`)) >= GLOBAL_DAILY_CAP) {
    return jsonResponse(
      { error: "capped", message: t(lang, "roast.offclock") },
      429,
      headers,
    );
  }
  // Per-visitor rate limit (uid cookie, IP fallback)
  const rlKey = `roastrl:${uid || ip || "anon"}`;
  if (await overLimit(env.KV, rlKey, PER_VISITOR_HOURLY, 3600)) {
    return jsonResponse(
      { error: "ratelimited", message: t(lang, "roast.ratelimited") },
      429,
      headers,
    );
  }

  let roast: { roast: string; score: number; safe: boolean };
  try {
    const raw = await aiChat(env, ROAST_MODEL, [
      { role: "system", content: ROAST_SYSTEM },
      { role: "user", content: roastUser(text, lang) },
    ], { maxTokens: 500, temperature: 0.85 });
    roast = parseRoast(raw);
  } catch (e) {
    console.error("roast generation failed", e);
    return jsonResponse(
      { error: "ai", message: t(lang, "roast.error") },
      502,
      headers,
    );
  }

  if (!roast.safe) {
    roast.roast = t(lang, "roast.deflection");
    roast.score = 0;
  }

  const id = nanoid();
  await env.DB.prepare(
    "INSERT INTO roasts (id, lang, input_text, roast_text, score, created_at, visible) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).bind(
    id,
    lang,
    text,
    roast.roast,
    roast.score,
    new Date().toISOString(),
    roast.safe ? 1 : 0,
  )
    .run();
  await incrCounter(env.KV, `roastcount:${date}`, 90000);

  const result = { id, roast: roast.roast, score: roast.score };
  if (roast.safe) {
    await env.KV.put(`roastcache:${hash}`, JSON.stringify(result), {
      expirationTtl: 604800,
    });
  }
  return jsonResponse(result, 200, headers);
}
