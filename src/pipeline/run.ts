import type { Env, HarvestItem } from "../types.ts";
import { harvest } from "./harvest.ts";
import { generateIssue } from "./generate.ts";
import { maybePredict } from "./predict.ts";
import { verifyDue } from "./verify.ts";

export function todayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

async function log(
  env: Env,
  step: string,
  status: "ok" | "error",
  detail: string,
) {
  await env.DB.prepare(
    "INSERT INTO cron_log (run_at, step, status, detail) VALUES (?, ?, ?, ?)",
  ).bind(new Date().toISOString(), step, status, detail.slice(0, 800)).run();
}

/**
 * The full daily pipeline. Idempotent per date (issues upsert by date;
 * harvest replaces its date's rows; prediction is once per ISO week).
 * Each step is logged; a failed step does not stop later independent steps.
 */
export async function runDailyPipeline(
  env: Env,
  date = todayUtc(),
): Promise<void> {
  let items: HarvestItem[] = [];

  // 1. Harvest
  try {
    items = await harvest(env, date);
    await log(env, "harvest", "ok", `${items.length} items from feeds`);
  } catch (e) {
    await log(env, "harvest", "error", String(e));
  }

  // 2+3. Cluster & generate the issue
  if (items.length > 0) {
    try {
      await generateIssue(env, date, items);
      await log(env, "generate", "ok", `issue for ${date}`);
    } catch (e) {
      await log(env, "generate", "error", String(e));
    }
  }

  // 4. Monday: new Oracle prediction (skips if this week already has one)
  try {
    const made = await maybePredict(env, date);
    await log(
      env,
      "predict",
      "ok",
      made ? "new prediction" : "skipped (not due)",
    );
  } catch (e) {
    await log(env, "predict", "error", String(e));
  }

  // 5. Verify due predictions
  try {
    const n = await verifyDue(env, date);
    await log(env, "verify", "ok", `${n} prediction(s) resolved`);
  } catch (e) {
    await log(env, "verify", "error", String(e));
  }

  // 6. Optional Telegram autopost (feature-flagged by secret presence)
  try {
    const posted = await maybeTelegram(env, date);
    await log(
      env,
      "telegram",
      "ok",
      posted ? "posted" : "skipped (disabled or no issue)",
    );
  } catch (e) {
    await log(env, "telegram", "error", String(e));
  }
}

/** Telegram autopost, enabled by presence of TELEGRAM_BOT_TOKEN. */
async function maybeTelegram(env: Env, date: string): Promise<boolean> {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHANNEL_ID) return false;
  const already = await env.KV.get(`tg:${date}`);
  if (already) return false;
  const issue = await env.DB.prepare(
    "SELECT headline_en, skeptic_en FROM issues WHERE date = ?",
  ).bind(date).first<{ headline_en: string; skeptic_en: string }>();
  if (!issue) return false;

  const quote = issue.skeptic_en.split(/(?<=[.!?])\s+/)[0]?.slice(0, 200) ?? "";
  const text =
    `🔥 ${issue.headline_en}\n\n🪦 The Skeptic: “${quote}”\n\nhttps://hottakes.dev/issue/${date}`;
  const res = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHANNEL_ID, text }),
    },
  );
  if (!res.ok) throw new Error(`telegram: HTTP ${res.status}`);
  await env.KV.put(`tg:${date}`, "1", { expirationTtl: 172800 });
  return true;
}
