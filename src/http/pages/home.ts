import type { Env, Issue, Lang } from "../../types.ts";
import {
  getBetCounts,
  getLatestPendingPrediction,
  getOracleStats,
  getVoteCounts,
  harvestCountForDate,
} from "../../lib/d1.ts";
import { t } from "../../lib/i18n.ts";
import { esc } from "../../lib/html.ts";
import { layout } from "./layout.ts";
import {
  issueSection,
  oracleSection,
  roastSection,
  tickerLine,
} from "./components.ts";
import { CANONICAL_ORIGIN } from "../../lib/i18n.ts";

/** Renders "/" (today) and "/issue/:date" (permalink). */
export async function renderIssuePage(
  env: Env,
  lang: Lang,
  issue: Issue | null,
  opts: { path: string; withRoast: boolean },
): Promise<string> {
  const [votes, prediction, stats] = await Promise.all([
    issue ? getVoteCounts(env, issue.id) : Promise.resolve({}),
    getLatestPendingPrediction(env),
    getOracleStats(env),
  ]);
  const bets = prediction
    ? await getBetCounts(env, prediction.id)
    : { hit: 0, miss: 0 };
  const sourcesCount = issue ? await harvestCountForDate(env, issue.date) : 0;

  const body = issue
    ? [
      issueSection(lang, issue, votes),
      oracleSection(lang, prediction, bets, stats),
      opts.withRoast ? roastSection(lang, env.TURNSTILE_SITE_KEY) : "",
    ].join("\n")
    : `<section class="card empty-state">
        <h2>${esc(t(lang, "issue.none.title"))}</h2>
        <p>${esc(t(lang, "issue.none.body"))}</p>
      </section>
      ${oracleSection(lang, prediction, bets, stats)}
      ${opts.withRoast ? roastSection(lang, env.TURNSTILE_SITE_KEY) : ""}`;

  const headline = issue
    ? (lang === "ru" ? issue.headline_ru : issue.headline_en)
    : null;
  return layout({
    lang,
    path: opts.path,
    title: headline
      ? `${headline} — Hot Takes`
      : `Hot Takes — ${t(lang, "site.tagline")}`,
    description: t(lang, "site.description"),
    ogImage: issue
      ? `${CANONICAL_ORIGIN}/og/issue/${issue.date}.png`
      : undefined,
    ticker: tickerLine(lang, issue, sourcesCount),
    body,
  });
}
