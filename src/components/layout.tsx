import type { Child } from "hono/jsx";
import type { Lang } from "../types.ts";
import config from "../../deno.json" with { type: "json" };
import { CANONICAL_ORIGIN, canonicalUrl, langPath, t } from "../lib/i18n.ts";

export interface LayoutProps {
  lang: Lang;
  /** Path without the /ru prefix, e.g. "/issue/2026-07-06". */
  path: string;
  title: string;
  description: string;
  ogImage?: string; // absolute URL
  ticker: string;
  children: Child;
}

const FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Piazzolla:ital,opsz,wght@0,8..30,400;0,8..30,600;0,8..30,700;1,8..30,400&family=IBM+Plex+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700&display=swap";

export function Layout(o: LayoutProps) {
  const { lang } = o;
  const canonical = canonicalUrl(lang, o.path);
  const ogImage = o.ogImage ?? `${CANONICAL_ORIGIN}/og/oracle.png`;
  return (
    <html lang={lang}>
      <head>
        <meta charset="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <title>{o.title}</title>
        <meta name="description" content={o.description} />
        <link rel="canonical" href={canonical} />
        <link rel="alternate" hreflang="en" href={canonicalUrl("en", o.path)} />
        <link rel="alternate" hreflang="ru" href={canonicalUrl("ru", o.path)} />
        <link
          rel="alternate"
          hreflang="x-default"
          href={canonicalUrl("en", o.path)}
        />
        <link
          rel="alternate"
          type="application/rss+xml"
          title="Hot Takes"
          href={`${CANONICAL_ORIGIN}/rss.xml`}
        />
        <link
          rel="alternate"
          type="application/rss+xml"
          title="Hot Takes (RU)"
          href={`${CANONICAL_ORIGIN}/ru/rss.xml`}
        />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Hot Takes" />
        <meta property="og:title" content={o.title} />
        <meta property="og:description" content={o.description} />
        <meta property="og:url" content={canonical} />
        <meta property="og:image" content={ogImage} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={o.title} />
        <meta name="twitter:description" content={o.description} />
        <meta name="twitter:image" content={ogImage} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossorigin=""
        />
        <link rel="stylesheet" href={FONTS_CSS} />
        <link rel="stylesheet" href="/styles.css" />
        <link rel="icon" href="/favicon.ico" sizes="48x48" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <meta name="theme-color" content="#0A101E" />
      </head>
      <body data-lang={lang}>
        <div class="ua-flag" aria-hidden="true"></div>
        <div class="topbar">
          <div class="ticker" aria-hidden="true">
            <div class="ticker-track">
              <span>{o.ticker}</span>
              <span>{o.ticker}</span>
            </div>
          </div>
          <nav class="lang-toggle" aria-label="Language">
            <LangPill lang="en" current={lang} path={o.path} />
            <LangPill lang="ru" current={lang} path={o.path} />
          </nav>
        </div>
        <header class="masthead">
          <h1 class="brand">
            <a href={langPath(lang, "/")}>
              <BrandMark />
              <span>
                Hot <span class="glow">Takes</span>
              </span>
            </a>
          </h1>
          <p class="tagline">{t(lang, "site.tagline")}</p>
          <nav class="mainnav" aria-label="Main">
            <a href={langPath(lang, "/")}>{t(lang, "nav.today")}</a>
            <a href={langPath(lang, "/archive")}>{t(lang, "nav.archive")}</a>
            <a href={langPath(lang, "/oracle")}>{t(lang, "nav.oracle")}</a>
            <a href={langPath(lang, "/how")}>{t(lang, "nav.how")}</a>
            <span id="admin-nav-slot"></span>
          </nav>
        </header>
        <main id="main">{o.children}</main>
        <footer class="footer">
          <p class="mono">{t(lang, "footer.line")}</p>
          <p class="mono">
            <a href={lang === "ru" ? "/ru/rss.xml" : "/rss.xml"}>
              {t(lang, "footer.rss")}
            </a>
            {" · "}
            <a href="https://hottakes.dev">hottakes.dev</a>
          </p>
          <p class="mono footer-copyright">
            © {new Date().getUTCFullYear()} Hot Takes · v{config.version}
          </p>
        </footer>
        <script src="/client.js" defer></script>
      </body>
    </html>
  );
}

/** The brand emblem (same geometry as favicon.svg), inline for the masthead. */
function BrandMark() {
  return (
    <svg
      class="brand-mark"
      viewBox="0 0 512 512"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="bmg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#0E1626" />
          <stop offset="1" stop-color="#1B2B4A" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#bmg)" />
      <path
        class="brand-flame"
        d="M262 84 C 292 148, 352 186, 348 262 C 346 306, 316 336, 276 344 L 236 344 C 196 336, 166 304, 166 258 C 166 196, 226 158, 244 106 C 250 92, 256 86, 262 84 Z"
        fill="#F08A6A"
      />
      <path
        class="brand-flame-inner"
        d="M256 176 C 268 208, 300 226, 298 266 C 296 292, 280 308, 258 312 C 234 310, 216 292, 216 264 C 216 228, 246 208, 256 176 Z"
        fill="#FFC876"
      />
      <circle cx="257" cy="412" r="38" fill="#5B9BFF" />
    </svg>
  );
}

function LangPill(
  { lang, current, path }: { lang: Lang; current: Lang; path: string },
) {
  const active = lang === current;
  return (
    <a
      href={langPath(lang, path)}
      class={`pill${active ? " active" : ""}`}
      aria-current={active ? "true" : undefined}
    >
      {lang.toUpperCase()}
    </a>
  );
}
