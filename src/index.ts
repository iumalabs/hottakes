import type { Env, ExecutionContext, ScheduledController } from "./types.ts";
import { Router } from "./lib/router.ts";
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

const router = new Router();

// Pages (each also reachable under /ru/... via the router's lang stripping)
router.get("/", async (c) =>
  htmlResponse(
    await renderIssuePage(c.env, c.lang, await getLatestIssue(c.env), {
      path: "/",
      withRoast: true,
    }),
  ));

router.get("/issue/:date", async (c) => {
  const date = c.params.date;
  if (!isValidIsoDate(date)) return notFound(c.lang);
  const issue = await getIssueByDate(c.env, date);
  if (!issue) return notFound(c.lang);
  return htmlResponse(
    await renderIssuePage(c.env, c.lang, issue, {
      path: `/issue/${date}`,
      withRoast: false,
    }),
  );
});

router.get(
  "/archive",
  async (c) => htmlResponse(await renderArchive(c.env, c.lang)),
);
router.get(
  "/oracle",
  async (c) => htmlResponse(await renderOracle(c.env, c.lang)),
);

router.get("/roast/:id", async (c) => {
  const roast = await getRoast(c.env, c.params.id);
  if (!roast || !roast.visible) return notFound(c.lang);
  return htmlResponse(await renderRoastPage(c.env, c.lang, roast));
});

// APIs
router.post("/api/roast", handleRoast);
router.post("/api/vote", handleVote);
router.post("/api/bet", handleBet);
router.get("/api/health", handleHealth);

// Feeds & sitemap
router.get(
  "/rss.xml",
  async (c) =>
    new Response(issuesRss(c.lang, await listIssues(c.env, 30)), {
      headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
    }),
);

router.get("/sitemap.xml", async (c) => {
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

// OG images
router.get("/og/issue/:file", async (c) => {
  const date = c.params.file.replace(/\.png$/, "");
  if (!isValidIsoDate(date)) return notFound(c.lang);
  const issue = await getIssueByDate(c.env, date);
  if (!issue) return notFound(c.lang);
  return renderOg(c.env, `issue:${date}`, issueOgHtml(issue));
});

router.get("/og/roast/:file", async (c) => {
  const id = c.params.file.replace(/\.png$/, "");
  const roast = await getRoast(c.env, id);
  if (!roast || !roast.visible) return notFound(c.lang);
  return renderOg(c.env, `roast:${id}`, roastOgHtml(roast));
});

router.get("/og/oracle.png", async (c) => {
  const stats = await getOracleStats(c.env);
  return renderOg(
    c.env,
    `oracle:${stats.hits}-${stats.misses}-${stats.pending}`,
    oracleOgHtml(stats),
  );
});

// Admin (Cloudflare Access JWT verified on every request)
router.get(
  "/admin",
  async (c) => (await requireAccess(c)) ?? adminDashboard(c),
);
router.post(
  "/admin/:action",
  async (c) => (await requireAccess(c)) ?? adminAction(c),
);

function notFound(lang: "en" | "ru"): Response {
  return htmlResponse(renderNotFound(lang), 404);
}

export default {
  async fetch(
    req: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(req.url);
    try {
      const m = router.match(req.method, url.pathname);
      if (m) {
        return await m.handler({
          req,
          env,
          ctx,
          url,
          params: m.params,
          lang: m.lang,
        });
      }
      // Fall through to static assets (styles.css, client.js, doodles).
      const asset = await env.ASSETS.fetch(req);
      if (asset.status !== 404) return asset;
      return notFound(url.pathname.startsWith("/ru") ? "ru" : "en");
    } catch (e) {
      console.error("unhandled error", e);
      return jsonResponse({ error: "internal error" }, 500);
    }
  },

  async scheduled(
    _controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext,
  ) {
    ctx.waitUntil(runDailyPipeline(env));
  },
};
