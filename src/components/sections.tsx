import { Fragment } from "hono/jsx";
import type { Issue, Lang, Prediction } from "../types.ts";
import { fmtDate, langPath, t } from "../lib/i18n.ts";
import { DOODLES } from "./doodles.ts";
import type { OracleStats } from "../lib/d1.ts";

export const PERSONAS = ["skeptic", "optimist", "analyst"] as const;
export type Persona = (typeof PERSONAS)[number];

/** Split model text into <p> paragraphs (JSX auto-escapes each line). */
export function Paragraphs({ text }: { text: string }) {
  const parts = text.split(/\n{2,}|\n/).filter((p) => p.trim());
  return (
    <>
      {parts.map((p, i) => <p key={i}>{p}</p>)}
    </>
  );
}

/** Inline hand-drawn SVG doodle for a persona (trusted static markup). */
export function Doodle(
  { persona, big }: { persona: Persona | "oracle"; big?: boolean },
) {
  return (
    <span
      class={big ? "doodle doodle-big" : "doodle"}
      dangerouslySetInnerHTML={{ __html: DOODLES[persona] }}
    />
  );
}

export function tickerLine(
  lang: Lang,
  issue: Issue | null,
  sources: number,
): string {
  if (!issue) return t(lang, "ticker.empty");
  return t(lang, "ticker.line", {
    n: issue.issue_no,
    date: fmtDate(lang, issue.date),
    sources: sources || JSON.parse(issue.sources_json || "[]").length,
  });
}

export function IssueSection(
  { lang, issue, votes }: {
    lang: Lang;
    issue: Issue;
    votes: Record<string, number>;
  },
) {
  const headline = lang === "ru" ? issue.headline_ru : issue.headline_en;
  const sources = JSON.parse(issue.sources_json || "[]") as {
    source: string;
    title: string;
    url: string;
  }[];
  const total = PERSONAS.reduce((s, p) => s + (votes[p] ?? 0), 0);

  return (
    <section
      class="issue"
      data-issue-id={issue.id}
      data-i18n-thanks={t(lang, "vote.thanks")}
      data-i18n-already={t(lang, "vote.already")}
      data-i18n-sides={t(lang, "vote.sides")}
      data-name-skeptic={t(lang, "persona.skeptic")}
      data-name-optimist={t(lang, "persona.optimist")}
      data-name-analyst={t(lang, "persona.analyst")}
    >
      <p class="issue-meta mono">
        {t(lang, "issue.of", {
          n: issue.issue_no,
          date: fmtDate(lang, issue.date),
        })}
        {" · "}
        <a href={langPath(lang, `/issue/${issue.date}`)}>#</a>
      </p>
      <h2 class="headline">{headline}</h2>
      <div class="sources mono">
        <span class="sources-label">{t(lang, "issue.sources")}:</span>{" "}
        {sources.map((s, i) => (
          <Fragment key={s.url}>
            {i > 0 && " · "}
            <a href={s.url} rel="noopener nofollow" target="_blank">
              {s.source}
            </a>
          </Fragment>
        ))}
      </div>
      <div class="takes">
        {PERSONAS.map((p) => (
          <article
            key={p}
            class={`card take take-${p}`}
            style={`--persona: var(--c-${p})`}
          >
            <header class="take-head">
              <Doodle persona={p} />
              <div>
                <h3 class="take-name">{t(lang, `persona.${p}`)}</h3>
                <p class="take-note mono">{t(lang, `persona.${p}.note`)}</p>
              </div>
            </header>
            <div class="take-body">
              <Paragraphs text={issue[`${p}_${lang}`] as string} />
            </div>
            <button
              type="button"
              class="vote-btn"
              data-vote={p}
              data-issue-id={issue.id}
            >
              ▲ {t(lang, "vote.cta")}
            </button>
          </article>
        ))}
      </div>
      <div class="votebox card">
        <p class="vote-q">{t(lang, "vote.question")}</p>
        <div class="vote-bar" role="img" aria-label={t(lang, "vote.question")}>
          {PERSONAS.map((p) => {
            const pct = total > 0
              ? Math.round(((votes[p] ?? 0) / total) * 100)
              : 33;
            return (
              <span
                key={p}
                class="bar-seg"
                data-bar={p}
                style={`width:${pct}%; background: var(--c-${p})`}
                title={`${t(lang, `persona.${p}`)} ${pct}%`}
              />
            );
          })}
        </div>
        <p class="vote-status mono" data-vote-status aria-live="polite"></p>
      </div>
    </section>
  );
}

export function OracleSection(
  { lang, prediction, bets, stats }: {
    lang: Lang;
    prediction: Prediction | null;
    bets: { hit: number; miss: number };
    stats: OracleStats;
  },
) {
  const totalBets = bets.hit + bets.miss;
  const pct = (c: "hit" | "miss") =>
    totalBets > 0 ? `${Math.round((bets[c] / totalBets) * 100)}%` : "";

  return (
    <section class="oracle card" style="--persona: var(--c-oracle)">
      <header class="take-head">
        <Doodle persona="oracle" />
        <div>
          <h3 class="take-name">{t(lang, "oracle.title")}</h3>
          <p class="take-note mono">
            {t(lang, "oracle.accuracy")}: {stats.accuracy}% ·{" "}
            {stats.hits}/{stats.hits +
              stats.misses}
          </p>
        </div>
      </header>
      {prediction
        ? (
          <>
            <blockquote class="oracle-text">
              <Paragraphs
                text={lang === "ru" ? prediction.text_ru : prediction.text_en}
              />
            </blockquote>
            <p class="mono oracle-due">
              {t(lang, "oracle.due", {
                date: fmtDate(lang, prediction.due_date),
              })}
            </p>
            <div
              class="bet-row"
              data-prediction-id={prediction.id}
              data-i18n-thanks={t(lang, "oracle.bet.thanks")}
              data-i18n-already={t(lang, "oracle.bet.already")}
            >
              <button type="button" class="bet-btn bet-hit" data-bet="hit">
                ✓ {t(lang, "oracle.bet.hit")}{" "}
                <span data-bet-pct="hit">{pct("hit")}</span>
              </button>
              <button type="button" class="bet-btn bet-miss" data-bet="miss">
                ✗ {t(lang, "oracle.bet.miss")}{" "}
                <span data-bet-pct="miss">{pct("miss")}</span>
              </button>
            </div>
            <p class="bet-status mono" data-bet-status aria-live="polite"></p>
          </>
        )
        : <p class="oracle-none">{t(lang, "oracle.none")}</p>}
      <p class="oracle-disclaimer mono">{t(lang, "oracle.disclaimer")}</p>
      <p class="mono">
        <a href={langPath(lang, "/oracle")}>{t(lang, "oracle.record")} →</a>
      </p>
    </section>
  );
}

export function RoastSection(
  { lang, siteKey }: { lang: Lang; siteKey: string },
) {
  return (
    <>
      <section
        class="roast card"
        style="--persona: var(--c-skeptic)"
        data-roast-form
        data-i18n-loading={t(lang, "roast.loading")}
        data-i18n-rated={t(lang, "roast.rated")}
        data-i18n-share={t(lang, "roast.share")}
        data-i18n-copied={t(lang, "roast.copied")}
        data-i18n-error={t(lang, "roast.error")}
      >
        <header class="take-head">
          <Doodle persona="skeptic" />
          <div>
            <h3 class="take-name">{t(lang, "roast.title")}</h3>
            <p class="take-note mono">{t(lang, "roast.subtitle")}</p>
          </div>
        </header>
        <form class="roast-form" action="/api/roast" method="post">
          <label class="visually-hidden" for="roast-input">
            {t(lang, "roast.title")}
          </label>
          <textarea
            id="roast-input"
            name="text"
            maxlength={500}
            rows={3}
            required
            placeholder={t(lang, "roast.placeholder")}
          >
          </textarea>
          <div
            class="cf-turnstile"
            data-sitekey={siteKey}
            data-appearance="interaction-only"
          >
          </div>
          <button type="submit" class="roast-btn">
            🔥 {t(lang, "roast.submit")}
          </button>
        </form>
        <div class="roast-result" data-roast-result hidden>
          <p class="roast-score mono" data-roast-score></p>
          <div class="take-body" data-roast-text></div>
          <div class="share-row" data-share-row hidden>
            <button type="button" class="share-btn" data-share-roast>
              💀 <span data-share-label></span>
            </button>
          </div>
        </div>
      </section>
      <script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        async
        defer
      >
      </script>
    </>
  );
}
