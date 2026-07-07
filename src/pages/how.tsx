import type { Env, Lang } from "../types.ts";
import { getLatestIssue, harvestCountForDate } from "../lib/d1.ts";
import { t } from "../lib/i18n.ts";
import { Layout } from "../components/layout.tsx";
import { Doodle, tickerLine } from "../components/sections.tsx";

const SECTIONS = [
  { key: "issue", persona: "skeptic" },
  { key: "vote", persona: "optimist" },
  { key: "oracle", persona: "oracle" },
  { key: "roast", persona: "skeptic" },
  { key: "follow", persona: "analyst" },
] as const;

export async function HowPage({ env, lang }: { env: Env; lang: Lang }) {
  const latest = await getLatestIssue(env);
  return (
    <Layout
      lang={lang}
      path="/how"
      title={`${t(lang, "how.title")} — Hot Takes`}
      description={t(lang, "how.intro")}
      ticker={tickerLine(
        lang,
        latest,
        latest ? await harvestCountForDate(env, latest.date) : 0,
      )}
    >
      <section class="how">
        <h2 class="section-title">{t(lang, "how.title")}</h2>
        <p class="how-intro">{t(lang, "how.intro")}</p>
        <div class="how-steps">
          {SECTIONS.map((s) => (
            <article
              key={s.key}
              class="card how-step"
              style={`--persona: var(--c-${s.persona})`}
            >
              <header class="take-head">
                <Doodle persona={s.persona} />
                <h3 class="take-name">{t(lang, `how.${s.key}.title`)}</h3>
              </header>
              <p class="how-body">{t(lang, `how.${s.key}.body`)}</p>
            </article>
          ))}
        </div>
        <p class="mono how-disclaimer">{t(lang, "footer.line")}</p>
      </section>
    </Layout>
  );
}
