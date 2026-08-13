import { type StringKey, STRINGS } from "../content/i18n.ts";
import type { Lang } from "../types.ts";

/** Translate a UI string with optional {placeholder} substitution. */
export function t(
  lang: Lang,
  key: StringKey,
  vars?: Record<string, string | number>,
): string {
  let s: string = STRINGS[key][lang];
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      s = s.replaceAll(`{${k}}`, String(v));
    }
  }
  return s;
}

/** Prefix a path for the given language: "/archive" -> "/ru/archive". */
export function langPath(lang: Lang, path: string): string {
  if (lang === "en") return path;
  return path === "/" ? "/ru/" : `/ru${path}`;
}

export const CANONICAL_ORIGIN = "https://hottakes.iuma.dev";

export function canonicalUrl(lang: Lang, path: string): string {
  return CANONICAL_ORIGIN + langPath(lang, path);
}

const MONTHS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTHS_RU = [
  "янв",
  "фев",
  "мар",
  "апр",
  "мая",
  "июн",
  "июл",
  "авг",
  "сен",
  "окт",
  "ноя",
  "дек",
];

/** Format an ISO date (YYYY-MM-DD) for display. */
export function fmtDate(lang: Lang, iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d] = m;
  const months = lang === "ru" ? MONTHS_RU : MONTHS_EN;
  const name = months[parseInt(mo, 10) - 1] ?? mo;
  return lang === "ru"
    ? `${parseInt(d, 10)} ${name} ${y}`
    : `${name} ${parseInt(d, 10)}, ${y}`;
}

export function isValidIsoDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
}
