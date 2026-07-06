import type { AppContext } from "../context.ts";
import { esc, htmlResponse, jsonResponse } from "../../lib/html.ts";
import {
  kvCachedCertsProvider,
  verifyAccessJwt,
} from "../../lib/access-jwt.ts";
import { runDailyPipeline, todayUtc } from "../../pipeline/run.ts";
import { regenerateTake } from "../../pipeline/generate.ts";
import { DEFAULT_FEEDS, getFeedList } from "../../pipeline/harvest.ts";

/**
 * /admin — behind Cloudflare Access. The JWT in Cf-Access-Jwt-Assertion is
 * verified cryptographically on every request; header presence alone is
 * never trusted.
 */
export async function requireAccess(c: AppContext): Promise<Response | null> {
  const env = c.env;
  const req = c.req.raw;
  if (!env.ADMIN_ACCESS_AUD || !env.ACCESS_TEAM_DOMAIN) {
    return jsonResponse({
      error: "admin not configured (ADMIN_ACCESS_AUD / ACCESS_TEAM_DOMAIN)",
    }, 503);
  }
  const token = req.headers.get("Cf-Access-Jwt-Assertion") ?? "";
  if (!token) return jsonResponse({ error: "missing access token" }, 403);
  const result = await verifyAccessJwt(
    token,
    kvCachedCertsProvider(env.KV, env.ACCESS_TEAM_DOMAIN),
    {
      aud: env.ADMIN_ACCESS_AUD,
      issuer: `https://${env.ACCESS_TEAM_DOMAIN}.cloudflareaccess.com`,
    },
  );
  if (!result.ok) {
    return jsonResponse({ error: `access denied: ${result.reason}` }, 403);
  }
  return null;
}

export async function adminDashboard(c: AppContext): Promise<Response> {
  const env = c.env;
  const logs = await env.DB.prepare(
    "SELECT run_at, step, status, detail FROM cron_log ORDER BY id DESC LIMIT 50",
  ).all<{ run_at: string; step: string; status: string; detail: string }>();
  const feeds = await getFeedList(env);
  const roasts = await env.DB.prepare(
    "SELECT id, score, visible, substr(input_text, 1, 80) AS input_text FROM roasts ORDER BY created_at DESC LIMIT 20",
  ).all<{ id: string; score: number; visible: number; input_text: string }>();

  const body = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hot Takes admin</title>
<style>body{font-family:monospace;background:#0A101E;color:#cdd7ea;padding:2rem;max-width:70rem;margin:auto}
h1,h2{color:#5B9BFF} table{border-collapse:collapse;width:100%} td,th{border:1px solid #2a3a5c;padding:.3rem .5rem;text-align:left;font-size:.85rem}
form{margin:.5rem 0} textarea{width:100%;min-height:8rem;background:#16233C;color:#cdd7ea;border:1px solid #2a3a5c}
button,input{background:#16233C;color:#cdd7ea;border:1px solid #5B9BFF;padding:.3rem .8rem;cursor:pointer}
.err{color:#F08A6A}.ok{color:#67D9A3}</style></head><body>
<h1>hot takes // admin</h1>
<h2>pipeline</h2>
<form method="post" action="/admin/rerun"><button>re-run today's pipeline</button></form>
<form method="post" action="/admin/regen">
  <select name="persona"><option>skeptic</option><option>optimist</option><option>analyst</option></select>
  <input name="date" placeholder="YYYY-MM-DD" value="${esc(todayUtc())}">
  <button>regenerate take</button>
</form>
<h2>feeds (KV)</h2>
<form method="post" action="/admin/feeds">
<textarea name="feeds">${esc(JSON.stringify(feeds, null, 2))}</textarea>
<button>save feed list</button> <span>(JSON array of {source, url}; defaults: ${DEFAULT_FEEDS.length} feeds)</span>
</form>
<h2>recent roasts</h2>
<table>${
    roasts.results.map((r) =>
      `<tr><td>${esc(r.id)}</td><td>${r.score}/10</td><td>${
        esc(r.input_text)
      }</td>
    <td>${r.visible ? "visible" : "hidden"}</td>
    <td><form method="post" action="/admin/roast-visibility">
      <input type="hidden" name="id" value="${
        esc(r.id)
      }"><input type="hidden" name="visible" value="${r.visible ? 0 : 1}">
      <button>${r.visible ? "hide" : "unhide"}</button></form></td></tr>`
    ).join("")
  }</table>
<h2>cron log (last 50)</h2>
<table><tr><th>run_at</th><th>step</th><th>status</th><th>detail</th></tr>${
    logs.results.map((l) =>
      `<tr><td>${esc(l.run_at)}</td><td>${esc(l.step)}</td><td class="${
        l.status === "ok" ? "ok" : "err"
      }">${esc(l.status)}</td><td>${esc(l.detail)}</td></tr>`
    ).join("")
  }</table>
</body></html>`;
  return htmlResponse(body);
}

export async function adminAction(c: AppContext): Promise<Response> {
  const env = c.env;
  const url = new URL(c.req.url);
  const form = await c.req.raw.formData();
  const back = { "Location": "/admin", ...{} };

  if (url.pathname === "/admin/rerun") {
    c.executionCtx.waitUntil(runDailyPipeline(env, todayUtc()));
    return new Response(null, { status: 303, headers: back });
  }
  if (url.pathname === "/admin/regen") {
    const persona = String(form.get("persona"));
    const date = String(form.get("date"));
    if (!["skeptic", "optimist", "analyst"].includes(persona)) {
      return jsonResponse({ error: "bad persona" }, 400);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return jsonResponse({ error: "bad date" }, 400);
    }
    await regenerateTake(
      env,
      date,
      persona as "skeptic" | "optimist" | "analyst",
    );
    return new Response(null, { status: 303, headers: back });
  }
  if (url.pathname === "/admin/feeds") {
    try {
      const list = JSON.parse(String(form.get("feeds")));
      if (
        !Array.isArray(list) ||
        !list.every((f) =>
          typeof f?.source === "string" && typeof f?.url === "string"
        )
      ) throw new Error("bad shape");
      await env.KV.put("feeds", JSON.stringify(list));
    } catch (e) {
      return jsonResponse({ error: `invalid feed list: ${e}` }, 400);
    }
    return new Response(null, { status: 303, headers: back });
  }
  if (url.pathname === "/admin/roast-visibility") {
    const id = String(form.get("id"));
    const visible = String(form.get("visible")) === "1" ? 1 : 0;
    await env.DB.prepare("UPDATE roasts SET visible = ? WHERE id = ?").bind(
      visible,
      id,
    ).run();
    return new Response(null, { status: 303, headers: back });
  }
  return jsonResponse({ error: "unknown admin action" }, 404);
}
