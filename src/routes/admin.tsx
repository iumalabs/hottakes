import { Hono } from "hono";
import type { AppEnv } from "../context.ts";
import { kvCachedCertsProvider, verifyAccessJwt } from "../lib/access-jwt.ts";
import { runDailyPipeline } from "../pipeline/run.ts";
import { todayUtc } from "../lib/dates.ts";
import { regenerateTake } from "../pipeline/generate.ts";
import { AdminPage } from "../pages/admin.tsx";

/**
 * /admin — behind Cloudflare Access. The JWT in Cf-Access-Jwt-Assertion is
 * verified cryptographically on every request (middleware); header presence
 * alone is never trusted. Fails closed with 503 when Access is unconfigured.
 */
export const admin = new Hono<AppEnv>();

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
  await next();
});

admin.get("/", async (c) => c.html(await AdminPage({ env: c.env })));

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
