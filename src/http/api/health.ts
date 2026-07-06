import type { RouteCtx } from "../../lib/router.ts";
import { jsonResponse } from "../../lib/html.ts";

export async function handleHealth(c: RouteCtx): Promise<Response> {
  const { env } = c;
  const [lastIssue, lastCron, pending] = await Promise.all([
    env.DB.prepare("SELECT date FROM issues ORDER BY date DESC LIMIT 1")
      .first<{ date: string }>(),
    env.DB.prepare(
      "SELECT run_at, step, status, detail FROM cron_log ORDER BY id DESC LIMIT 1",
    ).first<{ run_at: string; step: string; status: string; detail: string }>(),
    env.DB.prepare(
      "SELECT COUNT(*) AS n FROM predictions WHERE status = 'pending'",
    )
      .first<{ n: number }>(),
  ]);
  return jsonResponse({
    ok: true,
    last_issue_date: lastIssue?.date ?? null,
    last_cron: lastCron ?? null,
    pending_predictions: pending?.n ?? 0,
  });
}
