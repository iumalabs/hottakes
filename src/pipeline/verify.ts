import type { Env, Prediction } from "../types.ts";
import { aiChat } from "../ai/gateway.ts";
import { EDITORIAL_MODEL } from "../ai/models.ts";
import { verifyUser } from "../ai/prompts.ts";
import { getPrompt } from "../lib/prompts.ts";
import { parseVerdict } from "./parsers.ts";
import { decideVerdict } from "./verdict.ts";

/**
 * Resolve every pending prediction whose due date has passed, using the
 * harvested headlines since the prediction was made as evidence.
 */
export async function verifyDue(env: Env, date: string): Promise<number> {
  const due = await env.DB.prepare(
    "SELECT * FROM predictions WHERE status = 'pending' AND due_date <= ?",
  ).bind(date).all<Prediction>();
  let resolved = 0;
  for (const pred of due.results) {
    const evidence = await env.DB.prepare(
      "SELECT title, summary FROM harvest WHERE date > ? AND date <= ? ORDER BY id DESC LIMIT 80",
    ).bind(pred.made_at, date).all<{ title: string; summary: string }>();

    // Clef Flash rules first; the chat model then only explains the ruling.
    const decided = await decideVerdict(env, pred, evidence.results);
    const raw = await aiChat(env, EDITORIAL_MODEL, [
      { role: "system", content: await getPrompt(env, "verify") },
      {
        role: "user",
        content: verifyUser(pred.text_en, evidence.results, decided),
      },
    ], { maxTokens: 800, temperature: 0.1 });
    const v = parseVerdict(raw);
    if (decided && v.status !== decided) {
      console.warn(
        `verdict text says ${v.status}, Clef Flash ruled ${decided}`,
      );
      v.status = decided;
    }

    await env.DB.prepare(
      "UPDATE predictions SET status = ?, verdict_en = ?, verdict_ru = ?, checked_at = ? WHERE id = ?",
    ).bind(
      v.status,
      v.verdict_en,
      v.verdict_ru,
      new Date().toISOString(),
      pred.id,
    ).run();
    resolved++;
  }
  return resolved;
}
