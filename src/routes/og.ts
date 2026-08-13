import { Hono } from "hono";
import type { AppEnv } from "../context.ts";
import type { Env, Issue, Roast } from "../types.ts";
import type { OracleStats } from "../lib/d1.ts";
import { getIssueByDate, getOracleStats, getRoast } from "../lib/d1.ts";
import { isValidIsoDate } from "../lib/i18n.ts";
import { esc } from "../lib/html.ts";

/**
 * OG images rendered in-Worker (workers-og / Satori). PNGs are cached in KV
 * for 7 days under og:{key}. These templates are Satori-flavored HTML strings
 * (Satori consumes HTML, not JSX components), so they stay string-based.
 */

const OG_TTL = 604800;

export const og = new Hono<AppEnv>();

og.get("/issue/:file", async (c) => {
  const date = (c.req.param("file") ?? "").replace(/\.png$/, "");
  if (!isValidIsoDate(date)) return c.notFound();
  const issue = await getIssueByDate(c.env, date);
  if (!issue) return c.notFound();
  return renderOg(c.env, `issue:${date}`, issueOgHtml(issue));
});

og.get("/roast/:file", async (c) => {
  const id = (c.req.param("file") ?? "").replace(/\.png$/, "");
  const roast = await getRoast(c.env, id);
  if (!roast || !roast.visible) return c.notFound();
  return renderOg(c.env, `roast:${id}`, roastOgHtml(roast));
});

og.get("/oracle.png", async (c) => {
  const stats = await getOracleStats(c.env);
  return renderOg(
    c.env,
    `oracle:${stats.hits}-${stats.misses}-${stats.pending}`,
    oracleOgHtml(stats),
  );
});

async function loadFont(
  env: Env,
  family: string,
  weight: number,
): Promise<ArrayBuffer> {
  const kvKey = `font:${family}:${weight}`;
  const cached = await env.KV.get(kvKey, "arrayBuffer");
  if (cached) return cached;
  // Requesting css2 without a browser UA returns TTF urls (Satori needs TTF).
  const cssRes = await fetch(
    `https://fonts.googleapis.com/css2?family=${
      encodeURIComponent(family)
    }:wght@${weight}`,
    { headers: { "User-Agent": "curl/8" } },
  );
  const css = await cssRes.text();
  const m = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/.exec(css);
  if (!m) throw new Error(`no ttf url for ${family}`);
  const font = await (await fetch(m[1])).arrayBuffer();
  await env.KV.put(kvKey, font, { expirationTtl: 2592000 });
  return font;
}

async function renderOg(
  env: Env,
  cacheKey: string,
  html: string,
): Promise<Response> {
  const kvKey = `og:${cacheKey}`;
  const cached = await env.KV.get(kvKey, "arrayBuffer");
  const headers = {
    "Content-Type": "image/png",
    "Cache-Control": "public, max-age=86400",
  };
  if (cached) return new Response(cached, { headers });

  const [sans, sansBold, mono] = await Promise.all([
    loadFont(env, "IBM Plex Sans", 400),
    loadFont(env, "IBM Plex Sans", 600),
    loadFont(env, "JetBrains Mono", 400),
  ]);
  // Lazy import: keeps the wasm out of cold paths and lets Deno run tests
  // that import the app without resolving workers-og's wasm modules.
  const { ImageResponse } = await import("workers-og");
  const img = new ImageResponse(html, {
    width: 1200,
    height: 630,
    fonts: [
      { name: "IBM Plex Sans", data: sans, weight: 400, style: "normal" },
      { name: "IBM Plex Sans", data: sansBold, weight: 600, style: "normal" },
      { name: "JetBrains Mono", data: mono, weight: 400, style: "normal" },
    ],
  });
  const png = await img.arrayBuffer();
  await env.KV.put(kvKey, png, { expirationTtl: OG_TTL });
  return new Response(png, { headers });
}

const FRAME_STYLE =
  `display: flex; flex-direction: column; width: 100%; height: 100%;
  background: linear-gradient(135deg, #0A101E 0%, #16233C 100%);
  padding: 64px; font-family: 'IBM Plex Sans'; color: #E7EEFA; position: relative;`;

function brandBar(right: string): string {
  return `<div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
    <div style="display: flex; font-size: 40px; font-weight: 600;">Hot&nbsp;<span style="color: #5B9BFF;">Takes</span></div>
    <div style="display: flex; font-family: 'JetBrains Mono'; font-size: 22px; color: #8FA3C8;">${right}</div>
  </div>`;
}

export function issueOgHtml(issue: Issue): string {
  const headline = esc(issue.headline_en).slice(0, 160);
  return `<div style="${FRAME_STYLE}">
  ${brandBar(`issue #${issue.issue_no} · ${issue.date}`)}
  <div style="display: flex; flex: 1; align-items: center;">
    <div style="display: flex; font-size: 64px; font-weight: 600; line-height: 1.15;">${headline}</div>
  </div>
  <div style="display: flex; align-items: center; gap: 20px;">
    <div style="display: flex; width: 26px; height: 26px; border-radius: 50%; background: #F08A6A;"></div>
    <div style="display: flex; width: 26px; height: 26px; border-radius: 50%; background: #67D9A3;"></div>
    <div style="display: flex; width: 26px; height: 26px; border-radius: 50%; background: #7FB4F5;"></div>
    <div style="display: flex; font-family: 'JetBrains Mono'; font-size: 24px; color: #8FA3C8; margin-left: 12px;">three takes · no humans involved · hottakes.iuma.dev</div>
  </div>
</div>`;
}

export function roastOgHtml(roast: Roast): string {
  const excerpt = esc(roast.roast_text).slice(0, 120);
  return `<div style="${FRAME_STYLE}">
  ${brandBar("a public roasting")}
  <div style="display: flex; flex: 1; align-items: center; gap: 48px;">
    <div style="display: flex; align-items: baseline;">
      <div style="display: flex; font-size: 200px; font-weight: 600; color: #F08A6A;">${roast.score}</div>
      <div style="display: flex; font-size: 72px; color: #8FA3C8;">/10</div>
    </div>
    <div style="display: flex; flex-direction: column; flex: 1;">
      <div style="display: flex; font-family: 'JetBrains Mono'; font-size: 28px; color: #F08A6A; margin-bottom: 16px;">The Skeptic rated this ${roast.score}/10</div>
      <div style="display: flex; font-size: 34px; line-height: 1.3; color: #C9D6EE;">“${excerpt}…”</div>
    </div>
  </div>
  <div style="display: flex; font-family: 'JetBrains Mono'; font-size: 24px; color: #8FA3C8;">get roasted yourself · hottakes.iuma.dev</div>
</div>`;
}

export function oracleOgHtml(stats: OracleStats): string {
  return `<div style="${FRAME_STYLE}">
  ${brandBar("the oracle · track record")}
  <div style="display: flex; flex: 1; align-items: center; gap: 48px;">
    <div style="display: flex; align-items: baseline;">
      <div style="display: flex; font-size: 190px; font-weight: 600; color: #B39AF2;">${stats.accuracy}%</div>
    </div>
    <div style="display: flex; flex-direction: column;">
      <div style="display: flex; font-size: 44px; font-weight: 600;">oracle accuracy</div>
      <div style="display: flex; font-family: 'JetBrains Mono'; font-size: 30px; color: #8FA3C8; margin-top: 12px;">${stats.hits} hits · ${stats.misses} misses · ${stats.pending} pending</div>
    </div>
  </div>
  <div style="display: flex; font-family: 'JetBrains Mono'; font-size: 24px; color: #8FA3C8;">// the oracle asked us not to publish its record. we publish it. · hottakes.iuma.dev</div>
</div>`;
}
