import type { Lang } from "../../types.ts";
import { canonicalUrl, langPath, t } from "../../lib/i18n.ts";
import { esc } from "../../lib/html.ts";
import { CANONICAL_ORIGIN } from "../../lib/i18n.ts";

export interface LayoutOpts {
  lang: Lang;
  /** Path without the /ru prefix, e.g. "/issue/2026-07-06". */
  path: string;
  title: string;
  description: string;
  ogImage?: string; // absolute URL
  ticker: string;
  body: string;
}

const FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Piazzolla:ital,opsz,wght@0,8..30,400;0,8..30,600;0,8..30,700;1,8..30,400&family=IBM+Plex+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700&display=swap";

export function layout(o: LayoutOpts): string {
  const { lang } = o;
  const canonical = canonicalUrl(lang, o.path);
  const ogImage = o.ogImage ?? `${CANONICAL_ORIGIN}/og/oracle.png`;
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.description)}">
<link rel="canonical" href="${esc(canonical)}">
<link rel="alternate" hreflang="en" href="${esc(canonicalUrl("en", o.path))}">
<link rel="alternate" hreflang="ru" href="${esc(canonicalUrl("ru", o.path))}">
<link rel="alternate" hreflang="x-default" href="${
    esc(canonicalUrl("en", o.path))
  }">
<link rel="alternate" type="application/rss+xml" title="Hot Takes" href="${CANONICAL_ORIGIN}/rss.xml">
<link rel="alternate" type="application/rss+xml" title="Hot Takes (RU)" href="${CANONICAL_ORIGIN}/ru/rss.xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Hot Takes">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.title)}">
<meta name="twitter:description" content="${esc(o.description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS_CSS}">
<link rel="stylesheet" href="/styles.css">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%94%A5%3C/text%3E%3C/svg%3E">
</head>
<body data-lang="${lang}">
<div class="topbar">
  <div class="ticker" aria-hidden="true"><div class="ticker-track"><span>${
    esc(o.ticker)
  }</span><span>${esc(o.ticker)}</span></div></div>
  <nav class="lang-toggle" aria-label="Language">
    <a href="${esc(langPath("en", o.path))}" class="pill${
    lang === "en" ? " active" : ""
  }"${lang === "en" ? ' aria-current="true"' : ""}>EN</a>
    <a href="${esc(langPath("ru", o.path))}" class="pill${
    lang === "ru" ? " active" : ""
  }"${lang === "ru" ? ' aria-current="true"' : ""}>RU</a>
  </nav>
</div>
<header class="masthead">
  <h1 class="brand"><a href="${
    esc(langPath(lang, "/"))
  }">Hot <span class="glow">Takes</span></a></h1>
  <p class="tagline">${esc(t(lang, "site.tagline"))}</p>
  <nav class="mainnav" aria-label="Main">
    <a href="${esc(langPath(lang, "/"))}">${esc(t(lang, "nav.today"))}</a>
    <a href="${esc(langPath(lang, "/archive"))}">${
    esc(t(lang, "nav.archive"))
  }</a>
    <a href="${esc(langPath(lang, "/oracle"))}">${
    esc(t(lang, "nav.oracle"))
  }</a>
  </nav>
</header>
<main id="main">
${o.body}
</main>
<footer class="footer">
  <p class="mono">${esc(t(lang, "footer.line"))}</p>
  <p class="mono"><a href="${lang === "ru" ? "/ru/rss.xml" : "/rss.xml"}">${
    esc(t(lang, "footer.rss"))
  }</a> · <a href="https://hottakes.dev">hottakes.dev</a></p>
</footer>
<script src="/client.js" defer></script>
</body>
</html>`;
}
