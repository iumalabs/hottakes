import { Hono } from "hono";
import type {
  Env,
  ExecutionContext,
  Lang,
  ScheduledController,
} from "./types.ts";
import { htmlResponse, jsonResponse } from "./lib/html.ts";
import { isValidIsoDate } from "./lib/i18n.ts";
import {
  getIssueByDate,
  getLatestIssue,
  getOracleStats,
  getRoast,
  listIssues,
  listVisibleRoasts,
} from "./lib/d1.ts";
import { issuesRss, sitemap } from "./lib/rss.ts";
import { renderIssuePage } from "./http/pages/home.ts";
import { renderArchive } from "./http/pages/archive.ts";
import { renderOracle } from "./http/pages/oracle.ts";
import { renderNotFound, renderRoastPage } from "./http/pages/roast.ts";
import {
  adminAction,
  adminDashboard,
  requireAccess,
} from "./http/pages/admin.ts";
import { handleRoast } from "./http/api/roast.ts";
import { handleBet, handleVote } from "./http/api/vote.ts";
import { handleHealth } from "./http/api/health.ts";
import {
  issueOgHtml,
  oracleOgHtml,
  renderOg,
  roastOgHtml,
} from "./http/og/og.ts";
import { runDailyPipeline } from "./pipeline/run.ts";
import type { AppContext, AppEnv } from "./http/context.ts";

const app = new Hono<AppEnv>();

type PageHandler = (c: AppContext, lang: Lang) => Promise<Response> | Response;

/** Register a page under both locales: "/x" (EN) and "/ru/x" (RU). */
function bilingual(path: string, handler: PageHandler): void {
  app.get(path, (c) => handler(c, "en"));
  if (path === "/") {
    app.get("/ru", (c) => handler(c, "ru"));
    app.get("/ru/", (c) => handler(c, "ru"));
  } else {
    app.get(`/ru${path}`, (c) => handler(c, "ru"));
  }
}

/* ---------- pages ---------- */

bilingual("/", async (c, lang) =>
  htmlResponse(
    await renderIssuePage(c.env, lang, await getLatestIssue(c.env), {
      path: "/",
      withRoast: true,
    }),
  ));

bilingual("/issue/:date", async (c, lang) => {
  const date = c.req.param("date") ?? "";
  if (!isValidIsoDate(date)) return notFound(lang);
  const issue = await getIssueByDate(c.env, date);
  if (!issue) return notFound(lang);
  return htmlResponse(
    await renderIssuePage(c.env, lang, issue, {
      path: `/issue/${date}`,
      withRoast: false,
    }),
  );
});

bilingual(
  "/archive",
  async (c, lang) => htmlResponse(await renderArchive(c.env, lang)),
);
bilingual(
  "/oracle",
  async (c, lang) => htmlResponse(await renderOracle(c.env, lang)),
);

bilingual("/roast/:id", async (c, lang) => {
  const roast = await getRoast(c.env, c.req.param("id") ?? "");
  if (!roast || !roast.visible) return notFound(lang);
  return htmlResponse(await renderRoastPage(c.env, lang, roast));
});

/* ---------- APIs ---------- */

app.post("/api/roast", handleRoast);
app.post("/api/vote", handleVote);
app.post("/api/bet", handleBet);
app.get("/api/health", handleHealth);

/* ---------- feeds & sitemap ---------- */

bilingual(
  "/rss.xml",
  async (c, lang) =>
    new Response(issuesRss(lang, await listIssues(c.env, 30)), {
      headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
    }),
);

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

/* ---------- OG images ---------- */

app.get("/og/issue/:file", async (c) => {
  const date = (c.req.param("file") ?? "").replace(/\.png$/, "");
  if (!isValidIsoDate(date)) return notFound("en");
  const issue = await getIssueByDate(c.env, date);
  if (!issue) return notFound("en");
  return renderOg(c.env, `issue:${date}`, issueOgHtml(issue));
});

app.get("/og/roast/:file", async (c) => {
  const id = (c.req.param("file") ?? "").replace(/\.png$/, "");
  const roast = await getRoast(c.env, id);
  if (!roast || !roast.visible) return notFound("en");
  return renderOg(c.env, `roast:${id}`, roastOgHtml(roast));
});

app.get("/og/oracle.png", async (c) => {
  const stats = await getOracleStats(c.env);
  return renderOg(
    c.env,
    `oracle:${stats.hits}-${stats.misses}-${stats.pending}`,
    oracleOgHtml(stats),
  );
});

/* ---------- admin (Cloudflare Access JWT verified on every request) ---------- */

app.get("/admin", async (c) => (await requireAccess(c)) ?? adminDashboard(c));
app.post(
  "/admin/:action",
  async (c) => (await requireAccess(c)) ?? adminAction(c),
);

/* ---------- fallbacks ---------- */

function notFound(lang: Lang): Response {
  return htmlResponse(renderNotFound(lang), 404);
}

app.notFound((c) => notFound(c.req.path.startsWith("/ru") ? "ru" : "en"));

app.onError((err, _c) => {
  console.error("unhandled error", err);
  return jsonResponse({ error: "internal error" }, 500);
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
