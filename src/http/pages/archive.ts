import type { Env, Lang } from "../../types.ts";
import {
  getLatestIssue,
  harvestCountForDate,
  listIssues,
} from "../../lib/d1.ts";
import { fmtDate, langPath, t } from "../../lib/i18n.ts";
import { esc } from "../../lib/html.ts";
import { layout } from "./layout.ts";
import { tickerLine } from "./components.ts";

export async function renderArchive(env: Env, lang: Lang): Promise<string> {
  const issues = await listIssues(env, 200);
  const latest = issues[0] ?? (await getLatestIssue(env));
  const rows = issues.map((i) => `
    <li>
      <a class="archive-row" href="${esc(langPath(lang, `/issue/${i.date}`))}">
        <span class="mono archive-no">#${i.issue_no}</span>
        <span class="mono archive-date">${esc(fmtDate(lang, i.date))}</span>
        <span class="archive-headline">${
    esc(lang === "ru" ? i.headline_ru : i.headline_en)
  }</span>
      </a>
    </li>`).join("");
  const body = `
<section class="archive">
  <h2 class="section-title">${esc(t(lang, "archive.title"))}</h2>
  ${
    issues.length
      ? `<ul class="archive-list">${rows}</ul>`
      : `<p class="card empty-state">${esc(t(lang, "archive.empty"))}</p>`
  }
</section>`;
  return layout({
    lang,
    path: "/archive",
    title: `${t(lang, "archive.title")} — Hot Takes`,
    description: t(lang, "site.description"),
    ticker: tickerLine(
      lang,
      latest,
      latest ? await harvestCountForDate(env, latest.date) : 0,
    ),
    body,
  });
}
