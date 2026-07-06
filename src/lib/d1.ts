import type { Env, Issue, Prediction, Roast } from "../types.ts";

export function getIssueByDate(env: Env, date: string): Promise<Issue | null> {
  return env.DB.prepare("SELECT * FROM issues WHERE date = ?").bind(date).first<
    Issue
  >();
}

export function getLatestIssue(env: Env): Promise<Issue | null> {
  return env.DB.prepare("SELECT * FROM issues ORDER BY date DESC LIMIT 1")
    .first<Issue>();
}

export async function listIssues(env: Env, limit = 100): Promise<Issue[]> {
  const r = await env.DB.prepare(
    "SELECT * FROM issues ORDER BY date DESC LIMIT ?",
  ).bind(limit).all<Issue>();
  return r.results;
}

export async function getVoteCounts(
  env: Env,
  issueId: number,
): Promise<Record<string, number>> {
  const r = await env.DB.prepare(
    "SELECT persona, count FROM votes WHERE issue_id = ?",
  ).bind(issueId).all<{ persona: string; count: number }>();
  const out: Record<string, number> = { skeptic: 0, optimist: 0, analyst: 0 };
  for (const row of r.results) out[row.persona] = row.count;
  return out;
}

export async function getBetCounts(
  env: Env,
  predictionId: number,
): Promise<{ hit: number; miss: number }> {
  const r = await env.DB.prepare(
    "SELECT choice, count FROM bets WHERE prediction_id = ?",
  ).bind(predictionId).all<{ choice: "hit" | "miss"; count: number }>();
  const out = { hit: 0, miss: 0 };
  for (const row of r.results) out[row.choice] = row.count;
  return out;
}

export function getLatestPendingPrediction(
  env: Env,
): Promise<Prediction | null> {
  return env.DB.prepare(
    "SELECT * FROM predictions WHERE status = 'pending' ORDER BY made_at DESC LIMIT 1",
  ).first<Prediction>();
}

export async function listPredictions(
  env: Env,
  limit = 200,
): Promise<Prediction[]> {
  const r = await env.DB.prepare(
    "SELECT * FROM predictions ORDER BY made_at DESC LIMIT ?",
  ).bind(limit).all<Prediction>();
  return r.results;
}

export interface OracleStats {
  hits: number;
  misses: number;
  unverifiable: number;
  pending: number;
  total: number;
  accuracy: number; // 0-100, hits / (hits + misses)
}

export async function getOracleStats(env: Env): Promise<OracleStats> {
  const r = await env.DB.prepare(
    "SELECT status, COUNT(*) AS n FROM predictions GROUP BY status",
  ).all<{ status: string; n: number }>();
  const by: Record<string, number> = {};
  for (const row of r.results) by[row.status] = row.n;
  const hits = by.hit ?? 0;
  const misses = by.miss ?? 0;
  const decided = hits + misses;
  return {
    hits,
    misses,
    unverifiable: by.unverifiable ?? 0,
    pending: by.pending ?? 0,
    total: (by.hit ?? 0) + (by.miss ?? 0) + (by.unverifiable ?? 0) +
      (by.pending ?? 0),
    accuracy: decided > 0 ? Math.round((hits / decided) * 100) : 0,
  };
}

export function getRoast(env: Env, id: string): Promise<Roast | null> {
  return env.DB.prepare("SELECT * FROM roasts WHERE id = ?").bind(id).first<
    Roast
  >();
}

export async function listVisibleRoasts(
  env: Env,
  limit = 500,
): Promise<Roast[]> {
  const r = await env.DB.prepare(
    "SELECT * FROM roasts WHERE visible = 1 ORDER BY created_at DESC LIMIT ?",
  ).bind(limit).all<Roast>();
  return r.results;
}

export async function harvestCountForDate(
  env: Env,
  date: string,
): Promise<number> {
  const r = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM harvest WHERE date = ?",
  ).bind(date).first<{ n: number }>();
  return r?.n ?? 0;
}
