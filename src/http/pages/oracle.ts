import type { Env, Lang } from "../../types.ts";
import {
  getBetCounts,
  getLatestIssue,
  getOracleStats,
  harvestCountForDate,
  listPredictions,
} from "../../lib/d1.ts";
import { fmtDate, t } from "../../lib/i18n.ts";
import { esc } from "../../lib/html.ts";
import { layout } from "./layout.ts";
import { paragraphs, tickerLine } from "./components.ts";
import { DOODLES } from "./doodles.ts";
import { CANONICAL_ORIGIN } from "../../lib/i18n.ts";

export async function renderOracle(env: Env, lang: Lang): Promise<string> {
  const [preds, stats, latest] = await Promise.all([
    listPredictions(env),
    getOracleStats(env),
    getLatestIssue(env),
  ]);

  const rows = await Promise.all(preds.map(async (p) => {
    const bets = p.status === "pending" ? await getBetCounts(env, p.id) : null;
    const betNote = bets && (bets.hit + bets.miss) > 0
      ? ` · ${Math.round((bets.hit / (bets.hit + bets.miss)) * 100)}% ${
        esc(t(lang, "oracle.bet.hit"))
      }`
      : "";
    return `
    <tr class="pred-row pred-${p.status}" data-pred-id="${p.id}" data-pred-status="${p.status}">
      <td class="mono">${esc(fmtDate(lang, p.made_at))}</td>
      <td>
        <div class="pred-text">${
      paragraphs(lang === "ru" ? p.text_ru : p.text_en)
    }</div>
        ${
      p.verdict_en
        ? `<div class="pred-verdict mono">${
          esc(lang === "ru" ? p.verdict_ru ?? "" : p.verdict_en)
        }</div>`
        : ""
    }
      </td>
      <td class="mono pred-status">${
      esc(t(lang, `oracle.status.${p.status}`))
    }${betNote}</td>
    </tr>`;
  }));

  const body = `
<section class="oracle-page"
  data-i18n-beat="${esc(t(lang, "oracle.beat"))}"
  data-i18n-lost="${esc(t(lang, "oracle.lost"))}"
  data-i18n-myscore="${esc(t(lang, "oracle.myscore"))}"
  data-i18n-share="${esc(t(lang, "oracle.share"))}"
  data-i18n-copied="${esc(t(lang, "roast.copied"))}">
  <div class="card oracle-hero" style="--persona: var(--c-oracle)">
    <span class="doodle doodle-big">${DOODLES.oracle}</span>
    <div class="oracle-stats">
      <p class="oracle-acc"><span class="acc-number">${stats.accuracy}%</span> <span class="mono">${
    esc(t(lang, "oracle.accuracy"))
  }</span></p>
      <p class="mono">${stats.hits} ${
    esc(t(lang, "oracle.status.hit"))
  } · ${stats.misses} ${
    esc(t(lang, "oracle.status.miss"))
  } · ${stats.unverifiable} ${
    esc(t(lang, "oracle.status.unverifiable"))
  } · ${stats.pending} ${esc(t(lang, "oracle.status.pending"))}</p>
      <p class="oracle-disclaimer mono">${esc(t(lang, "oracle.disclaimer"))}</p>
      <div data-my-score hidden>
        <p class="mono" data-my-score-line></p>
        <button class="share-btn" data-share-score>🎯 <span>${
    esc(t(lang, "oracle.share"))
  }</span></button>
      </div>
    </div>
  </div>
  <h2 class="section-title">${esc(t(lang, "oracle.record"))}</h2>
  ${
    preds.length
      ? `<table class="pred-table"><tbody>${rows.join("")}</tbody></table>`
      : `<p class="card empty-state">${esc(t(lang, "oracle.none"))}</p>`
  }
</section>`;

  return layout({
    lang,
    path: "/oracle",
    title: `${t(lang, "persona.oracle")} — Hot Takes`,
    description: `${t(lang, "oracle.accuracy")}: ${stats.accuracy}%. ${
      t(lang, "oracle.disclaimer")
    }`,
    ogImage: `${CANONICAL_ORIGIN}/og/oracle.png`,
    ticker: tickerLine(
      lang,
      latest,
      latest ? await harvestCountForDate(env, latest.date) : 0,
    ),
    body,
  });
}
