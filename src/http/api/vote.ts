import type { AppContext } from "../context.ts";
import { jsonResponse } from "../../lib/html.ts";
import { getOrCreateUid } from "../../lib/cookies.ts";
import { getBetCounts, getVoteCounts } from "../../lib/d1.ts";
import { PERSONAS } from "../pages/components.ts";

function percentages(counts: Record<string, number>): Record<string, number> {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(counts)) {
    out[k] = total > 0 ? Math.round((v / total) * 100) : 0;
  }
  return out;
}

export async function handleVote(c: AppContext): Promise<Response> {
  const env = c.env;
  const req = c.req.raw;
  let body: { issueId?: number; persona?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "bad json" }, 400);
  }
  const issueId = Number(body.issueId);
  const persona = String(body.persona ?? "");
  if (
    !Number.isInteger(issueId) ||
    !(PERSONAS as readonly string[]).includes(persona)
  ) {
    return jsonResponse({ error: "bad input" }, 400);
  }
  const issue = await env.DB.prepare("SELECT id FROM issues WHERE id = ?").bind(
    issueId,
  ).first();
  if (!issue) return jsonResponse({ error: "no such issue" }, 404);

  const { uid, setCookie } = await getOrCreateUid(req, env.COOKIE_HMAC_SECRET);
  const headers: Record<string, string> = {};
  if (setCookie) headers["Set-Cookie"] = setCookie;

  const dedupeKey = `vote:${uid}:${issueId}`;
  const already = await env.KV.get(dedupeKey);
  if (!already) {
    await env.DB.prepare(
      `INSERT INTO votes (issue_id, persona, count) VALUES (?, ?, 1)
       ON CONFLICT(issue_id, persona) DO UPDATE SET count = count + 1`,
    ).bind(issueId, persona).run();
    await env.KV.put(dedupeKey, persona, { expirationTtl: 2592000 });
  }
  const counts = await getVoteCounts(env, issueId);
  return jsonResponse(
    { counted: !already, percentages: percentages(counts) },
    200,
    headers,
  );
}

export async function handleBet(c: AppContext): Promise<Response> {
  const env = c.env;
  const req = c.req.raw;
  let body: { predictionId?: number; choice?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "bad json" }, 400);
  }
  const predictionId = Number(body.predictionId);
  const choice = String(body.choice ?? "");
  if (
    !Number.isInteger(predictionId) || (choice !== "hit" && choice !== "miss")
  ) {
    return jsonResponse({ error: "bad input" }, 400);
  }
  const pred = await env.DB.prepare(
    "SELECT id, status FROM predictions WHERE id = ?",
  ).bind(predictionId).first<{ id: number; status: string }>();
  if (!pred) return jsonResponse({ error: "no such prediction" }, 404);
  if (pred.status !== "pending") {
    return jsonResponse({ error: "already resolved" }, 409);
  }

  const { uid, setCookie } = await getOrCreateUid(req, env.COOKIE_HMAC_SECRET);
  const headers: Record<string, string> = {};
  if (setCookie) headers["Set-Cookie"] = setCookie;

  const dedupeKey = `bet:${uid}:${predictionId}`;
  const already = await env.KV.get(dedupeKey);
  if (!already) {
    await env.DB.prepare(
      `INSERT INTO bets (prediction_id, choice, count) VALUES (?, ?, 1)
       ON CONFLICT(prediction_id, choice) DO UPDATE SET count = count + 1`,
    ).bind(predictionId, choice).run();
    await env.KV.put(dedupeKey, choice, { expirationTtl: 2592000 });
  }
  const counts = await getBetCounts(env, predictionId);
  return jsonResponse(
    { counted: !already, percentages: percentages(counts) },
    200,
    headers,
  );
}
