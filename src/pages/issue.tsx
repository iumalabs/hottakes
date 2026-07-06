import type { Env, Issue, Lang } from "../types.ts";
import {
  getBetCounts,
  getLatestPendingPrediction,
  getOracleStats,
  getVoteCounts,
  harvestCountForDate,
} from "../lib/d1.ts";
import { CANONICAL_ORIGIN, t } from "../lib/i18n.ts";
import { Layout } from "../components/layout.tsx";
import {
  IssueSection,
  OracleSection,
  RoastSection,
  tickerLine,
} from "../components/sections.tsx";

/** "/" (today, with roast widget) and "/issue/:date" (permalink). */
export async function IssuePage(
  { env, lang, issue, path, withRoast }: {
    env: Env;
    lang: Lang;
    issue: Issue | null;
    path: string;
    withRoast: boolean;
  },
) {
  const [votes, prediction, stats] = await Promise.all([
    issue ? getVoteCounts(env, issue.id) : Promise.resolve({}),
    getLatestPendingPrediction(env),
    getOracleStats(env),
  ]);
  const bets = prediction
    ? await getBetCounts(env, prediction.id)
    : { hit: 0, miss: 0 };
  const sourcesCount = issue ? await harvestCountForDate(env, issue.date) : 0;
  const headline = issue
    ? (lang === "ru" ? issue.headline_ru : issue.headline_en)
    : null;

  return (
    <Layout
      lang={lang}
      path={path}
      title={headline
        ? `${headline} — Hot Takes`
        : `Hot Takes — ${t(lang, "site.tagline")}`}
      description={t(lang, "site.description")}
      ogImage={issue
        ? `${CANONICAL_ORIGIN}/og/issue/${issue.date}.png`
        : undefined}
      ticker={tickerLine(lang, issue, sourcesCount)}
    >
      {issue
        ? <IssueSection lang={lang} issue={issue} votes={votes} />
        : (
          <section class="card empty-state">
            <h2>{t(lang, "issue.none.title")}</h2>
            <p>{t(lang, "issue.none.body")}</p>
          </section>
        )}
      <OracleSection
        lang={lang}
        prediction={prediction}
        bets={bets}
        stats={stats}
      />
      {withRoast && (
        <RoastSection lang={lang} siteKey={env.TURNSTILE_SITE_KEY} />
      )}
    </Layout>
  );
}
