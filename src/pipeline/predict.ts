import type { Env } from "../types.ts";
import { aiChat } from "../ai/gateway.ts";
import { EDITORIAL_MODEL } from "../ai/models.ts";
import { predictUser } from "../ai/prompts.ts";
import { getPrompt } from "../lib/prompts.ts";
import { parsePrediction } from "./parsers.ts";

/** Monday (UTC): one new Oracle prediction per week. Returns true if created. */
export async function maybePredict(env: Env, date: string): Promise<boolean> {
  const day = new Date(date + "T00:00:00Z").getUTCDay();
  if (day !== 1) return false;
  const existing = await env.DB.prepare(
    "SELECT id FROM predictions WHERE made_at >= date(?, '-6 days')",
  ).bind(date).first();
  if (existing) return false;

  const week = await env.DB.prepare(
    "SELECT title, summary FROM harvest WHERE date >= date(?, '-7 days') ORDER BY id DESC LIMIT 60",
  ).bind(date).all<{ title: string; summary: string }>();
  if (week.results.length === 0) return false;

  const raw = await aiChat(env, EDITORIAL_MODEL, [
    { role: "system", content: await getPrompt(env, "predict") },
    { role: "user", content: predictUser(week.results) },
  ], { maxTokens: 400, temperature: 0.8 });
  const p = parsePrediction(raw);

  const issue = await env.DB.prepare("SELECT id FROM issues WHERE date = ?")
    .bind(date)
    .first<{ id: number }>();
  const due = new Date(new Date(date + "T00:00:00Z").getTime() + 7 * 86400_000)
    .toISOString().slice(0, 10);
  await env.DB.prepare(
    `INSERT INTO predictions (issue_id, text_en, text_ru, made_at, due_date, status)
     VALUES (?, ?, ?, ?, ?, 'pending')`,
  ).bind(issue?.id ?? null, p.text_en, p.text_ru, date, due).run();
  return true;
}
