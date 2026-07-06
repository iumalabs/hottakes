import type { Env, Lang } from "../types.ts";
import { harvestCountForDate, listIssues } from "../lib/d1.ts";
import { fmtDate, langPath, t } from "../lib/i18n.ts";
import { Layout } from "../components/layout.tsx";
import { tickerLine } from "../components/sections.tsx";

export async function ArchivePage({ env, lang }: { env: Env; lang: Lang }) {
  const issues = await listIssues(env, 200);
  const latest = issues[0] ?? null;
  return (
    <Layout
      lang={lang}
      path="/archive"
      title={`${t(lang, "archive.title")} — Hot Takes`}
      description={t(lang, "site.description")}
      ticker={tickerLine(
        lang,
        latest,
        latest ? await harvestCountForDate(env, latest.date) : 0,
      )}
    >
      <section class="archive">
        <h2 class="section-title">{t(lang, "archive.title")}</h2>
        {issues.length
          ? (
            <ul class="archive-list">
              {issues.map((i) => (
                <li key={i.date}>
                  <a
                    class="archive-row"
                    href={langPath(lang, `/issue/${i.date}`)}
                  >
                    <span class="mono archive-no">#{i.issue_no}</span>
                    <span class="mono archive-date">
                      {fmtDate(lang, i.date)}
                    </span>
                    <span class="archive-headline">
                      {lang === "ru" ? i.headline_ru : i.headline_en}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )
          : <p class="card empty-state">{t(lang, "archive.empty")}</p>}
      </section>
    </Layout>
  );
}
