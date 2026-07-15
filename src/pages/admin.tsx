import type { Env } from "../types.ts";
import { todayUtc } from "../lib/dates.ts";
import { DEFAULT_FEEDS, getFeedList } from "../pipeline/harvest.ts";
import { PROMPT_DEFS } from "../lib/prompts.ts";

const ADMIN_CSS =
  `body{font-family:monospace;background:#0A101E;color:#cdd7ea;padding:2rem;max-width:70rem;margin:auto}
h1,h2{color:#5B9BFF} table{border-collapse:collapse;width:100%} td,th{border:1px solid #2a3a5c;padding:.3rem .5rem;text-align:left;font-size:.85rem}
form{margin:.5rem 0} textarea{width:100%;min-height:8rem;background:#16233C;color:#cdd7ea;border:1px solid #2a3a5c;font-family:monospace;font-size:.82rem}
button,input,select{background:#16233C;color:#cdd7ea;border:1px solid #5B9BFF;padding:.3rem .8rem;cursor:pointer}
.err{color:#F08A6A}.ok{color:#67D9A3}
.prompt-card{border:1px solid #2a3a5c;border-radius:8px;padding:1rem;margin-bottom:1.2rem}
.prompt-head{display:flex;justify-content:space-between;align-items:baseline;gap:1rem;flex-wrap:wrap}
.prompt-desc{color:#8FA3C8;font-size:.82rem;margin:.2rem 0 .6rem}
.prompt-badge{font-size:.72rem;padding:.1rem .5rem;border-radius:999px;border:1px solid #5B9BFF}
.prompt-badge.custom{color:#F08A6A;border-color:#F08A6A}
.prompt-actions{display:flex;gap:.6rem;margin-top:.5rem}`;

export async function AdminPage({ env }: { env: Env }) {
  const logs = await env.DB.prepare(
    "SELECT run_at, step, status, detail FROM cron_log ORDER BY id DESC LIMIT 50",
  ).all<{ run_at: string; step: string; status: string; detail: string }>();
  const feeds = await getFeedList(env);
  const roasts = await env.DB.prepare(
    "SELECT id, score, visible, substr(input_text, 1, 80) AS input_text FROM roasts ORDER BY created_at DESC LIMIT 20",
  ).all<{ id: string; score: number; visible: number; input_text: string }>();
  const prompts = await Promise.all(
    PROMPT_DEFS.map(async (def) => ({
      def,
      override: await env.KV.get(`prompt:${def.key}`),
    })),
  );

  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Hot Takes admin</title>
        <style dangerouslySetInnerHTML={{ __html: ADMIN_CSS }} />
      </head>
      <body>
        <h1>hot takes // admin</h1>
        <h2>pipeline</h2>
        <form method="post" action="/admin/rerun">
          <button type="submit">re-run today's pipeline</button>
        </form>
        <form method="post" action="/admin/regen">
          <select name="persona">
            <option>skeptic</option>
            <option>optimist</option>
            <option>analyst</option>
          </select>
          <input name="date" placeholder="YYYY-MM-DD" value={todayUtc()} />
          <button type="submit">regenerate take</button>
        </form>
        <form method="post" action="/admin/regen-issue">
          <input name="date" placeholder="YYYY-MM-DD" value={todayUtc()} />
          <button type="submit">
            regenerate whole issue (headline + all takes)
          </button>
          <span>
            {" "}reuses that date's harvested items; upserts, keeps issue_no
          </span>
        </form>
        <h2>system prompts</h2>
        {prompts.map(({ def, override }) => (
          <div class="prompt-card" key={def.key}>
            <div class="prompt-head">
              <strong>{def.label}</strong>
              <span class={`prompt-badge${override ? " custom" : ""}`}>
                {override ? "custom" : "default"}
              </span>
            </div>
            <p class="prompt-desc">{def.description}</p>
            <form method="post" action="/admin/prompts">
              <input type="hidden" name="key" value={def.key} />
              <textarea name="text" rows={12}>
                {override ?? def.default}
              </textarea>
              <div class="prompt-actions">
                <button type="submit">save</button>
              </div>
            </form>
            {override && (
              <form method="post" action="/admin/prompts/reset">
                <input type="hidden" name="key" value={def.key} />
                <button type="submit">reset to default</button>
              </form>
            )}
          </div>
        ))}
        <h2>feeds (KV)</h2>
        <form method="post" action="/admin/feeds">
          <textarea name="feeds">{JSON.stringify(feeds, null, 2)}</textarea>
          <button type="submit">save feed list</button>{" "}
          <span>
            (JSON array of {"{source, url}"}; defaults: {DEFAULT_FEEDS.length}
            {" "}
            feeds)
          </span>
        </form>
        <h2>recent roasts</h2>
        <table>
          <tbody>
            {roasts.results.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>{r.score}/10</td>
                <td>{r.input_text}</td>
                <td>{r.visible ? "visible" : "hidden"}</td>
                <td>
                  <form method="post" action="/admin/roast-visibility">
                    <input type="hidden" name="id" value={r.id} />
                    <input
                      type="hidden"
                      name="visible"
                      value={r.visible ? "0" : "1"}
                    />
                    <button type="submit">
                      {r.visible ? "hide" : "unhide"}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2>cron log (last 50)</h2>
        <table>
          <tbody>
            <tr>
              <th>run_at</th>
              <th>step</th>
              <th>status</th>
              <th>detail</th>
            </tr>
            {logs.results.map((l, i) => (
              <tr key={i}>
                <td>{l.run_at}</td>
                <td>{l.step}</td>
                <td class={l.status === "ok" ? "ok" : "err"}>{l.status}</td>
                <td>{l.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </body>
    </html>
  );
}
