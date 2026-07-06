import type { Env, Lang } from "../types.ts";
import {
  getBetCounts,
  getLatestIssue,
  getOracleStats,
  harvestCountForDate,
  listPredictions,
} from "../lib/d1.ts";
import { CANONICAL_ORIGIN, fmtDate, t } from "../lib/i18n.ts";
import { Layout } from "../components/layout.tsx";
import { Doodle, Paragraphs, tickerLine } from "../components/sections.tsx";

export async function OraclePage({ env, lang }: { env: Env; lang: Lang }) {
  const [preds, stats, latest] = await Promise.all([
    listPredictions(env),
    getOracleStats(env),
    getLatestIssue(env),
  ]);
  const betShares = new Map<number, string>();
  for (const p of preds) {
    if (p.status !== "pending") continue;
    const bets = await getBetCounts(env, p.id);
    const total = bets.hit + bets.miss;
    if (total > 0) {
      betShares.set(
        p.id,
        ` · ${Math.round((bets.hit / total) * 100)}% ${
          t(lang, "oracle.bet.hit")
        }`,
      );
    }
  }

  return (
    <Layout
      lang={lang}
      path="/oracle"
      title={`${t(lang, "persona.oracle")} — Hot Takes`}
      description={`${t(lang, "oracle.accuracy")}: ${stats.accuracy}%. ${
        t(lang, "oracle.disclaimer")
      }`}
      ogImage={`${CANONICAL_ORIGIN}/og/oracle.png`}
      ticker={tickerLine(
        lang,
        latest,
        latest ? await harvestCountForDate(env, latest.date) : 0,
      )}
    >
      <section
        class="oracle-page"
        data-i18n-beat={t(lang, "oracle.beat")}
        data-i18n-lost={t(lang, "oracle.lost")}
        data-i18n-myscore={t(lang, "oracle.myscore")}
        data-i18n-share={t(lang, "oracle.share")}
        data-i18n-copied={t(lang, "roast.copied")}
      >
        <div class="card oracle-hero" style="--persona: var(--c-oracle)">
          <Doodle persona="oracle" big />
          <div class="oracle-stats">
            <p class="oracle-acc">
              <span class="acc-number">{stats.accuracy}%</span>{" "}
              <span class="mono">{t(lang, "oracle.accuracy")}</span>
            </p>
            <p class="mono">
              {stats.hits} {t(lang, "oracle.status.hit")} · {stats.misses}{" "}
              {t(lang, "oracle.status.miss")} · {stats.unverifiable}{" "}
              {t(lang, "oracle.status.unverifiable")} · {stats.pending}{" "}
              {t(lang, "oracle.status.pending")}
            </p>
            <p class="oracle-disclaimer mono">{t(lang, "oracle.disclaimer")}</p>
            <div data-my-score hidden>
              <p class="mono" data-my-score-line></p>
              <button type="button" class="share-btn" data-share-score>
                🎯 <span>{t(lang, "oracle.share")}</span>
              </button>
            </div>
          </div>
        </div>
        <h2 class="section-title">{t(lang, "oracle.record")}</h2>
        {preds.length
          ? (
            <table class="pred-table">
              <tbody>
                {preds.map((p) => (
                  <tr
                    key={p.id}
                    class={`pred-row pred-${p.status}`}
                    data-pred-id={p.id}
                    data-pred-status={p.status}
                  >
                    <td class="mono">{fmtDate(lang, p.made_at)}</td>
                    <td>
                      <div class="pred-text">
                        <Paragraphs
                          text={lang === "ru" ? p.text_ru : p.text_en}
                        />
                      </div>
                      {p.verdict_en && (
                        <div class="pred-verdict mono">
                          {lang === "ru" ? p.verdict_ru ?? "" : p.verdict_en}
                        </div>
                      )}
                    </td>
                    <td class="mono pred-status">
                      {t(lang, `oracle.status.${p.status}`)}
                      {betShares.get(p.id) ?? ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
          : <p class="card empty-state">{t(lang, "oracle.none")}</p>}
      </section>
    </Layout>
  );
}
