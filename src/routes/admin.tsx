import { Hono } from "hono";
import type { AppEnv } from "../context.ts";
import { kvCachedCertsProvider, verifyAccessJwt } from "../lib/access-jwt.ts";
import { runDailyPipeline } from "../pipeline/run.ts";
import { todayUtc } from "../lib/dates.ts";
import { generateIssue, regenerateTake } from "../pipeline/generate.ts";
import { AdminPage } from "../pages/admin.tsx";
import { isPromptKey } from "../lib/prompts.ts";
import type { HarvestItem } from "../types.ts";

type AdminEnv = AppEnv & { Variables: { adminEmail?: string } };

/**
 * /admin — behind Cloudflare Access. The JWT in Cf-Access-Jwt-Assertion is
 * verified cryptographically on every request (middleware); header presence
 * alone is never trusted. Fails closed with 503 when Access is unconfigured.
 * The verified email (if the JWT carries one) is stashed on the context for
 * /admin/whoami, which the public UI uses to decide whether to show the
 * "admin" link at all — that check is a UX nicety, not the security boundary.
 */
export const admin = new Hono<AdminEnv>();

admin.use("*", async (c, next) => {
  const env = c.env;
  if (!env.ADMIN_ACCESS_AUD || !env.ACCESS_TEAM_DOMAIN) {
    return c.json({
      error: "admin not configured (ADMIN_ACCESS_AUD / ACCESS_TEAM_DOMAIN)",
    }, 503);
  }
  const token = c.req.header("Cf-Access-Jwt-Assertion") ?? "";
  if (!token) return c.json({ error: "missing access token" }, 403);
  const result = await verifyAccessJwt(
    token,
    kvCachedCertsProvider(env.KV, env.ACCESS_TEAM_DOMAIN),
    {
      aud: env.ADMIN_ACCESS_AUD,
      issuer: `https://${env.ACCESS_TEAM_DOMAIN}.cloudflareaccess.com`,
    },
  );
  if (!result.ok) {
    return c.json({ error: `access denied: ${result.reason}` }, 403);
  }
  c.set("adminEmail", result.email);
  await next();
});

/**
 * Lightweight "am I an admin" check for the public-page button — see
 * assets/client.js. Only reachable at all once the middleware above has
 * already verified the Access JWT, so a 200 here is trustworthy.
 */
admin.get("/whoami", (c) => c.json({ email: c.get("adminEmail") ?? null }));

admin.get("/", async (c) => c.html(await AdminPage({ env: c.env })));

admin.post("/prompts", async (c) => {
  const form = await c.req.raw.formData();
  const key = String(form.get("key"));
  const text = String(form.get("text") ?? "").trim();
  if (!isPromptKey(key)) return c.json({ error: "unknown prompt key" }, 400);
  if (!text) return c.json({ error: "prompt text cannot be empty" }, 400);
  await c.env.KV.put(`prompt:${key}`, text);
  return c.redirect("/admin", 303);
});

admin.post("/prompts/reset", async (c) => {
  const form = await c.req.raw.formData();
  const key = String(form.get("key"));
  if (!isPromptKey(key)) return c.json({ error: "unknown prompt key" }, 400);
  await c.env.KV.delete(`prompt:${key}`);
  return c.redirect("/admin", 303);
});

admin.post("/rerun", (c) => {
  c.executionCtx.waitUntil(runDailyPipeline(c.env, todayUtc()));
  return c.redirect("/admin", 303);
});

admin.post("/regen", async (c) => {
  const form = await c.req.raw.formData();
  const persona = String(form.get("persona"));
  const date = String(form.get("date"));
  if (!["skeptic", "optimist", "analyst"].includes(persona)) {
    return c.json({ error: "bad persona" }, 400);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return c.json({ error: "bad date" }, 400);
  }
  await regenerateTake(
    c.env,
    date,
    persona as "skeptic" | "optimist" | "analyst",
  );
  return c.redirect("/admin", 303);
});

/**
 * Full issue regen (headline + all three takes) for a past date, reusing
 * that date's already-harvested rows (14-day rolling window). Idempotent —
 * upserts by date, issue_no is preserved. Useful when a published issue
 * needs redoing under updated parser guardrails (e.g. a foreign-script leak
 * that predates a validation fix — the fix only rejects *new* AI output, it
 * doesn't retroactively clean already-stored rows).
 */
admin.post("/regen-issue", async (c) => {
  const form = await c.req.raw.formData();
  const date = String(form.get("date"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return c.json({ error: "bad date" }, 400);
  }
  const harvest = await c.env.DB.prepare(
    "SELECT date, source, title, url, summary FROM harvest WHERE date = ?",
  ).bind(date).all<HarvestItem>();
  if (harvest.results.length === 0) {
    return c.json({ error: `no harvested items for ${date}` }, 400);
  }
  await generateIssue(c.env, date, harvest.results);
  return c.redirect("/admin", 303);
});

admin.post("/feeds", async (c) => {
  const form = await c.req.raw.formData();
  try {
    const list = JSON.parse(String(form.get("feeds")));
    if (
      !Array.isArray(list) ||
      !list.every((f) =>
        typeof f?.source === "string" && typeof f?.url === "string"
      )
    ) throw new Error("bad shape");
    await c.env.KV.put("feeds", JSON.stringify(list));
  } catch (e) {
    return c.json({ error: `invalid feed list: ${e}` }, 400);
  }
  return c.redirect("/admin", 303);
});

admin.post("/roast-visibility", async (c) => {
  const form = await c.req.raw.formData();
  const id = String(form.get("id"));
  const visible = String(form.get("visible")) === "1" ? 1 : 0;
  await c.env.DB.prepare("UPDATE roasts SET visible = ? WHERE id = ?").bind(
    visible,
    id,
  ).run();
  return c.redirect("/admin", 303);
});
