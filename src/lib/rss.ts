import type { Issue, Lang } from "../types.ts";
import { CANONICAL_ORIGIN, langPath } from "./i18n.ts";
import { esc } from "./html.ts";

/** RSS 2.0 feed of issues for one language. */
export function issuesRss(lang: Lang, issues: Issue[]): string {
  const title = lang === "ru" ? "Hot Takes (RU)" : "Hot Takes";
  const desc = lang === "ru"
    ? "Одна главная техноновость в день, три ИИ-мнения. Без участия людей."
    : "One top tech story a day, three AI opinions. No humans involved.";
  const items = issues.map((i) => {
    const headline = lang === "ru" ? i.headline_ru : i.headline_en;
    const url = CANONICAL_ORIGIN + langPath(lang, `/issue/${i.date}`);
    const summary = (lang === "ru" ? i.skeptic_ru : i.skeptic_en).slice(0, 300);
    return `    <item>
      <title>${esc(headline)}</title>
      <link>${esc(url)}</link>
      <guid isPermaLink="true">${esc(url)}</guid>
      <pubDate>${new Date(i.date + "T00:30:00Z").toUTCString()}</pubDate>
      <description>${esc(summary)}…</description>
    </item>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(title)}</title>
    <link>${CANONICAL_ORIGIN}${langPath(lang, "/")}</link>
    <description>${esc(desc)}</description>
    <language>${lang === "ru" ? "ru" : "en"}</language>
${items}
  </channel>
</rss>`;
}

/** sitemap.xml over both locales: issues, visible roasts, oracle, archive. */
export function sitemap(
  issueDates: string[],
  roastIds: string[],
): string {
  const urls: string[] = [];
  const add = (path: string) => {
    for (const lang of ["en", "ru"] as Lang[]) {
      urls.push(
        `  <url><loc>${
          esc(CANONICAL_ORIGIN + langPath(lang, path))
        }</loc></url>`,
      );
    }
  };
  add("/");
  add("/archive");
  add("/oracle");
  add("/how");
  for (const d of issueDates) add(`/issue/${d}`);
  for (const id of roastIds) add(`/roast/${id}`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`;
}
