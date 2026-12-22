import { Hono } from "hono";
import type { AppContext, AppEnv } from "../context.ts";
import type { Lang } from "../types.ts";
import { stripControl } from "../lib/html.ts";
import { getOrCreateUid } from "../lib/cookies.ts";
import { verifyTurnstile } from "../lib/turnstile.ts";
import { getCounter, incrCounter, overLimit, sha256Hex } from "../lib/kv.ts";
import { aiChat } from "../ai/gateway.ts";
import { ROAST_MODEL } from "../ai/models.ts";
import { roastIsSafe } from "../ai/roastSafety.ts";
import { roastUser } from "../ai/prompts.ts";
import { getPrompt } from "../lib/prompts.ts";
import { parseRoast } from "../pipeline/parsers.ts";
import { nanoid } from "../lib/nanoid.ts";
import { t } from "../lib/i18n.ts";
import { getBetCounts, getVoteCounts } from "../lib/d1.ts";
import { PERSONAS } from "../components/sections.tsx";

const GLOBAL_DAILY_CAP = 500;
const PER_VISITOR_HOURLY = 5;

export const api = new Hono<AppEnv>();

/** Returns the verified/minted uid and attaches Set-Cookie when minting. */
async function uidFor(c: AppContext): Promise<string> {
  const { uid, setCookie } = await getOrCreateUid(
    c.req.raw,
    c.env.COOKIE_HMAC_SECRET,
  );
  if (setCookie) c.header("Set-Cookie", setCookie);
  return uid;
}

function percentages(counts: Record<string, number>): Record<string, number> {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(counts)) {
    out[k] = total > 0 ? Math.round((v / total) * 100) : 0;
  }
  return out;
}

api.post("/roast", async (c) => {
  let body: { text?: string; lang?: string; turnstileToken?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "bad json" }, 400);
  }
  const lang: Lang = body.lang === "ru" ? "ru" : "en";
  const text = stripControl(String(body.text ?? "")).trim();
  if (!text) return c.json({ error: "empty" }, 400);
  if (text.length > 500) {
    return c.json(
      { error: "too_long", message: t(lang, "roast.toolong") },
      400,
    );
  }

  // Turnstile (server-side)
  const ip = c.req.header("CF-Connecting-IP");
  const tokenOk = await verifyTurnstile(
    c.env.TURNSTILE_SECRET,
    body.turnstileToken ?? "",
    ip,
  );
  if (!tokenOk) {
    return c.json(
      { error: "turnstile", message: t(lang, "roast.turnstile") },
      403,
    );
  }

  const uid = await uidFor(c);

  // Duplicate submissions cost zero: cache by normalized input hash.
  const hash = await sha256Hex(
    `${lang}:${text.toLowerCase().replace(/\s+/g, " ")}`,
  );
  const cached = await c.env.KV.get(`roastcache:${hash}`);
  if (cached) return c.json({ ...JSON.parse(cached), cached: true });

  // Global daily cap
  const date = new Date().toISOString().slice(0, 10);
  if ((await getCounter(c.env.KV, `roastcount:${date}`)) >= GLOBAL_DAILY_CAP) {
    return c.json({ error: "capped", message: t(lang, "roast.offclock") }, 429);
  }
  // Per-visitor rate limit (uid cookie, IP fallback)
  if (
    await overLimit(
      c.env.KV,
      `roastrl:${uid || ip || "anon"}`,
      PER_VISITOR_HOURLY,
      3600,
    )
  ) {
    return c.json({
      error: "ratelimited",
      message: t(lang, "roast.ratelimited"),
    }, 429);
  }

  // Clef Flash decides first, so an unsafe submission costs no roast. If the
  // check itself fails, the roast model's own "safe" flag still applies.
  let safe = true;
  try {
    safe = await roastIsSafe(c.env, text);
  } catch (e) {
    console.error("roast safety check failed", e);
  }

  let roast: { roast: string; score: number; safe: boolean };
  if (!safe) {
    roast = { roast: "", score: 0, safe: false };
  } else {
    try {
      const raw = await aiChat(c.env, ROAST_MODEL, [
        { role: "system", content: await getPrompt(c.env, "roast") },
        { role: "user", content: roastUser(text, lang) },
      ], { maxTokens: 800, temperature: 0.85 });
      roast = parseRoast(raw);
    } catch (e) {
      console.error("roast generation failed", e);
      return c.json({ error: "ai", message: t(lang, "roast.error") }, 502);
    }
  }

  if (!roast.safe) {
    roast.roast = t(lang, "roast.deflection");
    roast.score = 0;
  }

  const id = nanoid();
  await c.env.DB.prepare(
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
  await incrCounter(c.env.KV, `roastcount:${date}`, 90000);

  const result = { id, roast: roast.roast, score: roast.score };
  if (roast.safe) {
    await c.env.KV.put(`roastcache:${hash}`, JSON.stringify(result), {
      expirationTtl: 604800,
    });
  }
  return c.json(result);
});

api.post("/vote", async (c) => {
  let body: { issueId?: number; persona?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "bad json" }, 400);
  }
  const issueId = Number(body.issueId);
  const persona = String(body.persona ?? "");
  if (
    !Number.isInteger(issueId) ||
    !(PERSONAS as readonly string[]).includes(persona)
  ) {
    return c.json({ error: "bad input" }, 400);
  }
  const issue = await c.env.DB.prepare("SELECT id FROM issues WHERE id = ?")
    .bind(issueId)
    .first();
  if (!issue) return c.json({ error: "no such issue" }, 404);

  const uid = await uidFor(c);
  const dedupeKey = `vote:${uid}:${issueId}`;
  const already = await c.env.KV.get(dedupeKey);
  if (!already) {
    await c.env.DB.prepare(
      `INSERT INTO votes (issue_id, persona, count) VALUES (?, ?, 1)
       ON CONFLICT(issue_id, persona) DO UPDATE SET count = count + 1`,
    ).bind(issueId, persona).run();
    await c.env.KV.put(dedupeKey, persona, { expirationTtl: 2592000 });
  }
  const counts = await getVoteCounts(c.env, issueId);
  return c.json({ counted: !already, percentages: percentages(counts) });
});

api.post("/bet", async (c) => {
  let body: { predictionId?: number; choice?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "bad json" }, 400);
  }
  const predictionId = Number(body.predictionId);
  const choice = String(body.choice ?? "");
  if (
    !Number.isInteger(predictionId) || (choice !== "hit" && choice !== "miss")
  ) {
    return c.json({ error: "bad input" }, 400);
  }
  const pred = await c.env.DB.prepare(
    "SELECT id, status FROM predictions WHERE id = ?",
  ).bind(predictionId).first<{ id: number; status: string }>();
  if (!pred) return c.json({ error: "no such prediction" }, 404);
  if (pred.status !== "pending") {
    return c.json({ error: "already resolved" }, 409);
  }

  const uid = await uidFor(c);
  const dedupeKey = `bet:${uid}:${predictionId}`;
  const already = await c.env.KV.get(dedupeKey);
  if (!already) {
    await c.env.DB.prepare(
      `INSERT INTO bets (prediction_id, choice, count) VALUES (?, ?, 1)
       ON CONFLICT(prediction_id, choice) DO UPDATE SET count = count + 1`,
    ).bind(predictionId, choice).run();
    await c.env.KV.put(dedupeKey, choice, { expirationTtl: 2592000 });
  }
  const counts = await getBetCounts(c.env, predictionId);
  return c.json({ counted: !already, percentages: percentages(counts) });
});

api.get("/health", async (c) => {
  const [lastIssue, lastCron, pending] = await Promise.all([
    c.env.DB.prepare("SELECT date FROM issues ORDER BY date DESC LIMIT 1")
      .first<{ date: string }>(),
    c.env.DB.prepare(
      "SELECT run_at, step, status, detail FROM cron_log ORDER BY id DESC LIMIT 1",
    ).first<{ run_at: string; step: string; status: string; detail: string }>(),
    c.env.DB.prepare(
      "SELECT COUNT(*) AS n FROM predictions WHERE status = 'pending'",
    )
      .first<{ n: number }>(),
  ]);
  return c.json({
    ok: true,
    last_issue_date: lastIssue?.date ?? null,
    last_cron: lastCron ?? null,
    pending_predictions: pending?.n ?? 0,
  });
});
