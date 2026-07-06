import type { Env, Lang, Roast } from "../types.ts";
import { getLatestIssue, harvestCountForDate } from "../lib/d1.ts";
import { CANONICAL_ORIGIN, langPath, t } from "../lib/i18n.ts";
import { Layout } from "../components/layout.tsx";
import { Doodle, Paragraphs, tickerLine } from "../components/sections.tsx";

export async function RoastPage(
  { env, lang, roast }: { env: Env; lang: Lang; roast: Roast },
) {
  const latest = await getLatestIssue(env);
  return (
    <Layout
      lang={lang}
      path={`/roast/${roast.id}`}
      title={`${t(lang, "roast.rated", { n: roast.score })} — Hot Takes`}
      description={roast.roast_text.slice(0, 160)}
      ogImage={`${CANONICAL_ORIGIN}/og/roast/${roast.id}.png`}
      ticker={tickerLine(
        lang,
        latest,
        latest ? await harvestCountForDate(env, latest.date) : 0,
      )}
    >
      <section
        class="roast-page card"
        style="--persona: var(--c-skeptic)"
        data-i18n-share={t(lang, "roast.share")}
        data-i18n-copied={t(lang, "roast.copied")}
      >
        <header class="take-head">
          <Doodle persona="skeptic" big />
          <div>
            <h2 class="take-name">{t(lang, "roast.permalink.title")}</h2>
            <p class="take-note mono">
              {t(lang, "persona.skeptic")} · {t(lang, "persona.skeptic.note")}
            </p>
          </div>
        </header>
        <p
          class="roast-score-big"
          aria-label={t(lang, "roast.rated", { n: roast.score })}
        >
          <span class="score-number">{roast.score}</span>
          <span class="score-denominator">/10</span>
        </p>
        <p class="mono roast-rated-line">
          {t(lang, "roast.rated", { n: roast.score })}
        </p>
        <div class="roast-evidence">
          <p class="mono sources-label">{t(lang, "roast.input.label")}:</p>
          <blockquote class="roast-input-quote">
            <Paragraphs text={roast.input_text} />
          </blockquote>
        </div>
        <div class="take-body roast-verdict">
          <Paragraphs text={roast.roast_text} />
        </div>
        <div class="share-row">
          <button
            type="button"
            class="share-btn"
            data-share-roast
            data-roast-id={roast.id}
          >
            💀 <span data-share-label>{t(lang, "roast.share")}</span>
          </button>
          <a class="share-btn" href={`${langPath(lang, "/")}#roast`}>
            🔥 {t(lang, "roast.try")}
          </a>
        </div>
      </section>
    </Layout>
  );
}

export function NotFoundPage({ lang }: { lang: Lang }) {
  return (
    <Layout
      lang={lang}
      path="/"
      title="404 — Hot Takes"
      description={t(lang, "site.description")}
      ticker={t(lang, "ticker.empty")}
    >
      <section class="card empty-state">
        <h2>{t(lang, "notfound")}</h2>
      </section>
    </Layout>
  );
}
