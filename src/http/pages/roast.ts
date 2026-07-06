import type { Env, Lang, Roast } from "../../types.ts";
import { getLatestIssue, harvestCountForDate } from "../../lib/d1.ts";
import { langPath, t } from "../../lib/i18n.ts";
import { esc } from "../../lib/html.ts";
import { layout } from "./layout.ts";
import { paragraphs, tickerLine } from "./components.ts";
import { DOODLES } from "./doodles.ts";
import { CANONICAL_ORIGIN } from "../../lib/i18n.ts";

export async function renderRoastPage(
  env: Env,
  lang: Lang,
  roast: Roast,
): Promise<string> {
  const latest = await getLatestIssue(env);
  const body = `
<section class="roast-page card" style="--persona: var(--c-skeptic)"
  data-i18n-share="${esc(t(lang, "roast.share"))}"
  data-i18n-copied="${esc(t(lang, "roast.copied"))}">
  <header class="take-head">
    <span class="doodle doodle-big">${DOODLES.skeptic}</span>
    <div>
      <h2 class="take-name">${esc(t(lang, "roast.permalink.title"))}</h2>
      <p class="take-note mono">${esc(t(lang, "persona.skeptic"))} · ${
    esc(t(lang, "persona.skeptic.note"))
  }</p>
    </div>
  </header>
  <p class="roast-score-big" aria-label="${
    esc(t(lang, "roast.rated", { n: roast.score }))
  }">
    <span class="score-number">${roast.score}</span><span class="score-denominator">/10</span>
  </p>
  <p class="mono roast-rated-line">${
    esc(t(lang, "roast.rated", { n: roast.score }))
  }</p>
  <div class="roast-evidence">
    <p class="mono sources-label">${esc(t(lang, "roast.input.label"))}:</p>
    <blockquote class="roast-input-quote">${
    paragraphs(roast.input_text)
  }</blockquote>
  </div>
  <div class="take-body roast-verdict">${paragraphs(roast.roast_text)}</div>
  <div class="share-row">
    <button class="share-btn" data-share-roast data-roast-id="${
    esc(roast.id)
  }">💀 <span data-share-label>${esc(t(lang, "roast.share"))}</span></button>
    <a class="share-btn" href="${esc(langPath(lang, "/"))}#roast">🔥 ${
    esc(t(lang, "roast.try"))
  }</a>
  </div>
</section>`;

  return layout({
    lang,
    path: `/roast/${roast.id}`,
    title: `${t(lang, "roast.rated", { n: roast.score })} — Hot Takes`,
    description: roast.roast_text.slice(0, 160),
    ogImage: `${CANONICAL_ORIGIN}/og/roast/${roast.id}.png`,
    ticker: tickerLine(
      lang,
      latest,
      latest ? await harvestCountForDate(env, latest.date) : 0,
    ),
    body,
  });
}

export function renderNotFound(lang: Lang): string {
  return layout({
    lang,
    path: "/",
    title: "404 — Hot Takes",
    description: t(lang, "site.description"),
    ticker: t(lang, "ticker.empty"),
    body: `<section class="card empty-state"><h2>${
      esc(t(lang, "notfound"))
    }</h2></section>`,
  });
}
