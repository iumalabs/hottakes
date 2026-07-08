import type { Env, HarvestItem } from "../types.ts";
import { aiChat } from "../ai/gateway.ts";
import { EDITORIAL_MODEL } from "../ai/models.ts";
import { generateUser } from "../ai/prompts.ts";
import { getPrompt } from "../lib/prompts.ts";
import { parseIssueTakes } from "./parsers.ts";
import { clusterTopStory } from "./cluster.ts";

/**
 * Cluster today's items, generate all six takes + bilingual headline, and
 * upsert the issue by date (idempotent re-runs keep the issue number).
 */
export async function generateIssue(
  env: Env,
  date: string,
  items: HarvestItem[],
): Promise<void> {
  const { cluster, storyItems } = await clusterTopStory(env, items);

  const takesRaw = await aiChat(env, EDITORIAL_MODEL, [
    { role: "system", content: await getPrompt(env, "generate") },
    { role: "user", content: generateUser(cluster.story_title, storyItems) },
  ], { maxTokens: 3200, temperature: 0.75 });
  const takes = parseIssueTakes(takesRaw);

  const sources = storyItems.map((it) => ({
    source: it.source,
    title: it.title,
    url: it.url,
  }));
  const nextNo =
    ((await env.DB.prepare("SELECT MAX(issue_no) AS n FROM issues").first<
      { n: number | null }
    >())
      ?.n ?? 0) + 1;

  await env.DB.prepare(
    `INSERT INTO issues (issue_no, date, headline_en, headline_ru, sources_json,
       skeptic_en, skeptic_ru, optimist_en, optimist_ru, analyst_en, analyst_ru,
       raw_cluster_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET
       headline_en=excluded.headline_en, headline_ru=excluded.headline_ru,
       sources_json=excluded.sources_json,
       skeptic_en=excluded.skeptic_en, skeptic_ru=excluded.skeptic_ru,
       optimist_en=excluded.optimist_en, optimist_ru=excluded.optimist_ru,
       analyst_en=excluded.analyst_en, analyst_ru=excluded.analyst_ru,
       raw_cluster_json=excluded.raw_cluster_json`,
  ).bind(
    nextNo,
    date,
    takes.headline_en,
    takes.headline_ru,
    JSON.stringify(sources),
    takes.skeptic_en,
    takes.skeptic_ru,
    takes.optimist_en,
    takes.optimist_ru,
    takes.analyst_en,
    takes.analyst_ru,
    JSON.stringify(cluster),
    new Date().toISOString(),
  ).run();
}

/** Regenerate a single persona take for an existing issue (admin tool). */
export async function regenerateTake(
  env: Env,
  date: string,
  persona: "skeptic" | "optimist" | "analyst",
): Promise<void> {
  const issue = await env.DB.prepare(
    "SELECT sources_json, raw_cluster_json FROM issues WHERE date = ?",
  ).bind(date).first<{ sources_json: string; raw_cluster_json: string }>();
  if (!issue) throw new Error(`no issue for ${date}`);
  const sources = JSON.parse(issue.sources_json) as {
    source: string;
    title: string;
    url: string;
  }[];
  const cluster = JSON.parse(issue.raw_cluster_json) as { story_title: string };

  const takesRaw = await aiChat(env, EDITORIAL_MODEL, [
    { role: "system", content: await getPrompt(env, "generate") },
    {
      role: "user",
      content: generateUser(
        cluster.story_title,
        sources.map((s) => ({ ...s, summary: s.title })),
      ),
    },
  ], { maxTokens: 3200, temperature: 0.85 });
  const takes = parseIssueTakes(takesRaw);

  await env.DB.prepare(
    `UPDATE issues SET ${persona}_en = ?, ${persona}_ru = ? WHERE date = ?`,
  ).bind(
    takes[`${persona}_en` as keyof typeof takes],
    takes[`${persona}_ru` as keyof typeof takes],
    date,
  ).run();
}
