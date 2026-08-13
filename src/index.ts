import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import type { AppContext, AppEnv } from "./context.ts";
import type {
  Env,
  ExecutionContext,
  Lang,
  ScheduledController,
} from "./types.ts";
import { listIssues, listVisibleRoasts } from "./lib/d1.ts";
import { issuesRss, sitemap } from "./lib/rss.ts";
import { notFound, pages } from "./routes/pages.tsx";
import { api } from "./routes/api.ts";
import { og } from "./routes/og.ts";
import { admin } from "./routes/admin.tsx";
import { runDailyPipeline } from "./pipeline/run.ts";
import { kvCachedCertsProvider, verifyAccessJwt } from "./lib/access-jwt.ts";

const app = new Hono<AppEnv>();

app.use(
  "*",
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["https://fonts.gstatic.com"],
      scriptSrc: ["'self'", "https://challenges.cloudflare.com"],
      frameSrc: ["https://challenges.cloudflare.com"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'", "https://challenges.cloudflare.com"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
    xFrameOptions: "DENY",
    referrerPolicy: "strict-origin-when-cross-origin",
  }),
);

/* ---------- preview gate (version preview URLs on workers.dev) ---------- */

// Production runs on hottakes.iuma.dev; anything served from *.workers.dev is a
// version preview URL. Previews are never indexed, and when Access is
// configured (ACCESS_TEAM_DOMAIN + PREVIEW_ACCESS_AUD secret) they require a
// valid Cloudflare Access JWT.
app.use("*", async (c, next) => {
  const host = new URL(c.req.url).hostname;
  if (!host.endsWith(".workers.dev")) return next();
  if (c.env?.ACCESS_TEAM_DOMAIN && c.env?.PREVIEW_ACCESS_AUD) {
    const token = c.req.header("Cf-Access-Jwt-Assertion") ?? "";
    const result = token
      ? await verifyAccessJwt(
        token,
        kvCachedCertsProvider(c.env.KV, c.env.ACCESS_TEAM_DOMAIN),
        {
          aud: c.env.PREVIEW_ACCESS_AUD,
          issuer: `https://${c.env.ACCESS_TEAM_DOMAIN}.cloudflareaccess.com`,
        },
      )
      : { ok: false as const, reason: "missing access token" };
    if (!result.ok) {
      return c.json({ error: `preview access denied: ${result.reason}` }, 403);
    }
  }
  await next();
  c.header("X-Robots-Tag", "noindex, nofollow");
});

/* ---------- RSS (both locales) & sitemap ---------- */

const rssHandler = (lang: Lang) => async (c: AppContext) =>
  new Response(issuesRss(lang, await listIssues(c.env, 30)), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });

app.get("/rss.xml", rssHandler("en"));
app.get("/ru/rss.xml", rssHandler("ru"));

app.get("/sitemap.xml", async (c) => {
  const [issues, roasts] = await Promise.all([
    listIssues(c.env, 1000),
    listVisibleRoasts(c.env),
  ]);
  return new Response(
    sitemap(issues.map((i) => i.date), roasts.map((r) => r.id)),
    {
      headers: { "Content-Type": "application/xml; charset=utf-8" },
    },
  );
});

/* ---------- feature routers ---------- */

app.route("/api", api);
app.route("/og", og);
app.route("/admin", admin);
app.route("/", pages);

/* ---------- fallbacks ---------- */

app.notFound((c) => notFound(c, c.req.path.startsWith("/ru") ? "ru" : "en"));

app.onError((err, c) => {
  console.error("unhandled error", err);
  return c.json({ error: "internal error" }, 500);
});

export default {
  fetch: app.fetch,

  scheduled(
    _controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext,
  ): void {
    ctx.waitUntil(runDailyPipeline(env));
  },
};
