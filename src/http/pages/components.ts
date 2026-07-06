import type { Issue, Lang, Prediction } from "../../types.ts";
import { esc } from "../../lib/html.ts";
import { fmtDate, langPath, t } from "../../lib/i18n.ts";
import { DOODLES } from "./doodles.ts";
import type { OracleStats } from "../../lib/d1.ts";

export const PERSONAS = ["skeptic", "optimist", "analyst"] as const;
export type Persona = (typeof PERSONAS)[number];

export function paragraphs(text: string): string {
  return text.split(/\n{2,}|\n/).filter((p) => p.trim()).map((p) =>
    `<p>${esc(p)}</p>`
  ).join("");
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

export function issueSection(
  lang: Lang,
  issue: Issue,
  votes: Record<string, number>,
): string {
  const headline = lang === "ru" ? issue.headline_ru : issue.headline_en;
  const sources = JSON.parse(issue.sources_json || "[]") as {
    source: string;
    title: string;
    url: string;
  }[];
  const total = PERSONAS.reduce((s, p) => s + (votes[p] ?? 0), 0);

  const cards = PERSONAS.map((p) => {
    const take = issue[`${p}_${lang}` as keyof Issue] as string;
    return `
    <article class="card take take-${p}" style="--persona: var(--c-${p})">
      <header class="take-head">
        <span class="doodle">${DOODLES[p]}</span>
        <div>
          <h3 class="take-name">${esc(t(lang, `persona.${p}`))}</h3>
          <p class="take-note mono">${esc(t(lang, `persona.${p}.note`))}</p>
        </div>
      </header>
      <div class="take-body">${paragraphs(take)}</div>
      <button class="vote-btn" data-vote="${p}" data-issue-id="${issue.id}">▲ ${
      esc(t(lang, "vote.cta"))
    }</button>
    </article>`;
  }).join("\n");

  const bar = PERSONAS.map((p) => {
    const pct = total > 0 ? Math.round(((votes[p] ?? 0) / total) * 100) : 33;
    return `<span class="bar-seg" data-bar="${p}" style="width:${pct}%; background: var(--c-${p})" title="${
      esc(t(lang, `persona.${p}`))
    } ${pct}%"></span>`;
  }).join("");

  return `
<section class="issue" data-issue-id="${issue.id}"
  data-i18n-thanks="${esc(t(lang, "vote.thanks"))}"
  data-i18n-already="${esc(t(lang, "vote.already"))}"
  data-i18n-sides="${esc(t(lang, "vote.sides"))}"
  data-name-skeptic="${esc(t(lang, "persona.skeptic"))}"
  data-name-optimist="${esc(t(lang, "persona.optimist"))}"
  data-name-analyst="${esc(t(lang, "persona.analyst"))}">
  <p class="issue-meta mono">${
    esc(
      t(lang, "issue.of", {
        n: issue.issue_no,
        date: fmtDate(lang, issue.date),
      }),
    )
  } · <a href="${esc(langPath(lang, `/issue/${issue.date}`))}">#</a></p>
  <h2 class="headline">${esc(headline)}</h2>
  <div class="sources mono">
    <span class="sources-label">${esc(t(lang, "issue.sources"))}:</span>
    ${
    sources.map((s) =>
      `<a href="${esc(s.url)}" rel="noopener nofollow" target="_blank">${
        esc(s.source)
      }</a>`
    ).join(" · ")
  }
  </div>
  <div class="takes">${cards}</div>
  <div class="votebox card">
    <p class="vote-q">${esc(t(lang, "vote.question"))}</p>
    <div class="vote-bar" role="img" aria-label="${
    esc(t(lang, "vote.question"))
  }">${bar}</div>
    <p class="vote-status mono" data-vote-status aria-live="polite"></p>
  </div>
</section>`;
}

export function oracleSection(
  lang: Lang,
  prediction: Prediction | null,
  bets: { hit: number; miss: number },
  stats: OracleStats,
): string {
  const totalBets = bets.hit + bets.miss;
  const pct = (c: "hit" | "miss") =>
    totalBets > 0 ? `${Math.round((bets[c] / totalBets) * 100)}%` : "";
  const inner = prediction
    ? `
    <blockquote class="oracle-text">${
      paragraphs(lang === "ru" ? prediction.text_ru : prediction.text_en)
    }</blockquote>
    <p class="mono oracle-due">${
      esc(t(lang, "oracle.due", { date: fmtDate(lang, prediction.due_date) }))
    }</p>
    <div class="bet-row" data-prediction-id="${prediction.id}"
      data-i18n-thanks="${esc(t(lang, "oracle.bet.thanks"))}"
      data-i18n-already="${esc(t(lang, "oracle.bet.already"))}">
      <button class="bet-btn bet-hit" data-bet="hit">✓ ${
      esc(t(lang, "oracle.bet.hit"))
    } <span data-bet-pct="hit">${pct("hit")}</span></button>
      <button class="bet-btn bet-miss" data-bet="miss">✗ ${
      esc(t(lang, "oracle.bet.miss"))
    } <span data-bet-pct="miss">${pct("miss")}</span></button>
    </div>
    <p class="bet-status mono" data-bet-status aria-live="polite"></p>`
    : `<p class="oracle-none">${esc(t(lang, "oracle.none"))}</p>`;

  return `
<section class="oracle card" style="--persona: var(--c-oracle)">
  <header class="take-head">
    <span class="doodle">${DOODLES.oracle}</span>
    <div>
      <h3 class="take-name">${esc(t(lang, "oracle.title"))}</h3>
      <p class="take-note mono">${
    esc(t(lang, "oracle.accuracy"))
  }: ${stats.accuracy}% · ${stats.hits}/${stats.hits + stats.misses}</p>
    </div>
  </header>
  ${inner}
  <p class="oracle-disclaimer mono">${esc(t(lang, "oracle.disclaimer"))}</p>
  <p class="mono"><a href="${esc(langPath(lang, "/oracle"))}">${
    esc(t(lang, "oracle.record"))
  } →</a></p>
</section>`;
}

export function roastSection(lang: Lang, siteKey: string): string {
  return `
<section class="roast card" style="--persona: var(--c-skeptic)"
  data-roast-form
  data-i18n-loading="${esc(t(lang, "roast.loading"))}"
  data-i18n-rated="${esc(t(lang, "roast.rated"))}"
  data-i18n-share="${esc(t(lang, "roast.share"))}"
  data-i18n-copied="${esc(t(lang, "roast.copied"))}"
  data-i18n-error="${esc(t(lang, "roast.error"))}">
  <header class="take-head">
    <span class="doodle">${DOODLES.skeptic}</span>
    <div>
      <h3 class="take-name">${esc(t(lang, "roast.title"))}</h3>
      <p class="take-note mono">${esc(t(lang, "roast.subtitle"))}</p>
    </div>
  </header>
  <form class="roast-form" action="/api/roast" method="post">
    <label class="visually-hidden" for="roast-input">${
    esc(t(lang, "roast.title"))
  }</label>
    <textarea id="roast-input" name="text" maxlength="500" rows="3" required
      placeholder="${esc(t(lang, "roast.placeholder"))}"></textarea>
    <div class="cf-turnstile" data-sitekey="${
    esc(siteKey)
  }" data-appearance="interaction-only"></div>
    <button type="submit" class="roast-btn">🔥 ${
    esc(t(lang, "roast.submit"))
  }</button>
  </form>
  <div class="roast-result" data-roast-result hidden>
    <p class="roast-score mono" data-roast-score></p>
    <div class="take-body" data-roast-text></div>
    <div class="share-row" data-share-row hidden>
      <button class="share-btn" data-share-roast>💀 <span data-share-label></span></button>
    </div>
  </div>
</section>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`;
}
