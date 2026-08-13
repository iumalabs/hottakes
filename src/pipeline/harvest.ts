import type { Env, HarvestItem } from "../types.ts";

/** Default feed list; the live list is editable from /admin (KV key "feeds"). */
export const DEFAULT_FEEDS: { source: string; url: string }[] = [
  {
    source: "Ars Technica",
    url: "https://feeds.arstechnica.com/arstechnica/index",
  },
  { source: "The Verge", url: "https://www.theverge.com/rss/index.xml" },
  { source: "Hacker News", url: "https://news.ycombinator.com/rss" },
  { source: "TechCrunch", url: "https://techcrunch.com/feed/" },
  { source: "Wired", url: "https://www.wired.com/feed/rss" },
];

export async function getFeedList(
  env: Env,
): Promise<{ source: string; url: string }[]> {
  try {
    const raw = await env.KV.get("feeds");
    if (raw) {
      const list = JSON.parse(raw);
      if (
        Array.isArray(list) &&
        list.every((f) =>
          typeof f?.source === "string" && typeof f?.url === "string"
        )
      ) {
        return list;
      }
    }
  } catch { /* fall through to defaults */ }
  return DEFAULT_FEEDS;
}

/* ---------- defensive RSS/Atom parsing (no DOM in workerd) ---------- */

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&apos;", "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(
      /&#x([0-9a-fA-F]+);/g,
      (_, n) => String.fromCodePoint(parseInt(n, 16)),
    )
    .replaceAll("&amp;", "&");
}

function stripTags(s: string): string {
  return decodeEntities(decodeEntities(s).replace(/<[^>]*>/g, " ")).replace(
    /\s+/g,
    " ",
  ).trim();
}

function tag(block: string, name: string): string {
  const m = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(block);
  return m ? m[1].trim() : "";
}

/** Extract href from an Atom <link .../> element. */
function atomLink(block: string): string {
  const alternate = /<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i
    .exec(block);
  if (alternate) return alternate[1];
  const any = /<link[^>]*href=["']([^"']+)["']/i.exec(block);
  return any ? any[1] : "";
}

export interface FeedEntry {
  title: string;
  url: string;
  summary: string;
}

/** Parse an RSS 2.0 or Atom document into entries. Never throws. */
export function parseFeed(xml: string, limit = 15): FeedEntry[] {
  const entries: FeedEntry[] = [];
  try {
    const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ??
      xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
    for (const block of blocks.slice(0, limit)) {
      const title = stripTags(tag(block, "title")).slice(0, 300);
      if (!title) continue;
      let url = decodeEntities(tag(block, "link"));
      if (!url || url.startsWith("<")) url = atomLink(block);
      const summaryRaw = tag(block, "description") || tag(block, "summary") ||
        tag(block, "content");
      const summary = stripTags(summaryRaw).slice(0, 500);
      entries.push({ title, url: url.slice(0, 500), summary });
    }
  } catch { /* defensive: a broken feed yields whatever parsed so far */ }
  return entries;
}

async function fetchFeed(url: string, timeoutMs = 15000): Promise<string> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "User-Agent": "hottakes.iuma.dev feed harvester (autonomous, be nice)",
    },
  });
  if (!res.ok) throw new Error(`feed ${url}: HTTP ${res.status}`);
  return await res.text();
}

/**
 * Harvest all configured feeds into the `harvest` table for `date`.
 * Idempotent: re-running for the same date replaces that date's rows.
 * Also prunes rows older than 14 days (rolling evidence window).
 */
export async function harvest(env: Env, date: string): Promise<HarvestItem[]> {
  const feeds = await getFeedList(env);
  const items: HarvestItem[] = [];
  const results = await Promise.allSettled(
    feeds.map(async (f) => ({
      feed: f,
      entries: parseFeed(await fetchFeed(f.url)),
    })),
  );
  const errors: string[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") {
      for (const e of r.value.entries) {
        items.push({ date, source: r.value.feed.source, ...e });
      }
    } else {
      errors.push(String(r.reason).slice(0, 200));
    }
  }
  if (items.length === 0) {
    throw new Error(`all feeds failed: ${errors.join(" | ")}`);
  }

  await env.DB.prepare("DELETE FROM harvest WHERE date = ?").bind(date).run();
  // D1 batch keeps this to a single round trip series.
  const stmt = env.DB.prepare(
    "INSERT INTO harvest (date, source, title, url, summary) VALUES (?, ?, ?, ?, ?)",
  );
  await env.DB.batch(
    items.map((it) =>
      stmt.bind(it.date, it.source, it.title, it.url, it.summary)
    ),
  );
  await env.DB.prepare("DELETE FROM harvest WHERE date < date(?, '-14 days')")
    .bind(date).run();
  return items;
}
