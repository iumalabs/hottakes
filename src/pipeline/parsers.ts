/**
 * Strict parsers for every AI output. Models occasionally wrap JSON in
 * fences or prose; extractJson() recovers the first JSON object, then each
 * parser validates the shape and throws on anything unexpected.
 */

export function extractJson(text: string): Record<string, unknown> {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("no JSON object in model output");
  }
  const parsed = parseJsonLenient(text.slice(start, end + 1));
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("model output is not a JSON object");
  }
  return parsed as Record<string, unknown>;
}

const VALID_JSON_ESCAPE_CHARS = new Set([
  '"',
  "\\",
  "/",
  "b",
  "f",
  "n",
  "r",
  "t",
  "u",
]);

/**
 * Small instruct models writing casual, apostrophe-heavy prose (roast text
 * especially) habitually backslash-escape characters JSON never allows
 * escaping — most often a straight quote, e.g. `it\'s` — which is not valid
 * JSON and makes JSON.parse throw. Repairs those by dropping the stray
 * backslash and keeping the literal character; leaves valid escape pairs
 * (\", \\, \n, \uXXXX, ...) untouched.
 */
function repairInvalidJsonEscapes(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "\\" && i + 1 < raw.length) {
      const next = raw[i + 1];
      out += VALID_JSON_ESCAPE_CHARS.has(next) ? ch + next : next;
      i++; // always consume the character following the backslash
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * JSON.parse with one repair retry on a strict-parse failure. Well-formed
 * input is never rewritten — the repair pass only runs after JSON.parse has
 * already thrown, and if the repaired text still doesn't parse, the
 * *original* error is what surfaces (it's the more meaningful one for
 * genuinely malformed output, not the repair's confusing second failure).
 */
function parseJsonLenient(slice: string): unknown {
  try {
    return JSON.parse(slice);
  } catch (firstError) {
    try {
      return JSON.parse(repairInvalidJsonEscapes(slice));
    } catch {
      throw firstError;
    }
  }
}

/**
 * Scripts with no legitimate use in Hot Takes content (EN original + RU
 * translation only — see src/content/i18n.ts). Models occasionally leak a
 * stray token from another language into an otherwise-correct field (e.g. a
 * Korean word inside a Russian headline); treat that as a malformed response
 * rather than publish garbled text. Deliberately does NOT flag Latin or
 * Cyrillic mixing — that's expected (product names, brands, punctuation).
 *
 * Ranges (all \uXXXX escapes, no literal glyphs, to avoid encoding mishaps):
 *   \u0590-\u05FF Hebrew          \u0600-\u06FF Arabic
 *   \u0900-\u097F Devanagari      \u0E00-\u0E7F Thai
 *   \u3040-\u30FF Hiragana/Katakana
 *   \u3400-\u4DBF CJK Ext-A       \u4E00-\u9FFF CJK Unified
 *   \uAC00-\uD7A3 Hangul syllables \uF900-\uFAFF CJK Compatibility
 *   \uFF00-\uFFEF Halfwidth/Fullwidth Forms
 */
const FOREIGN_SCRIPT_RE =
  /[\u0590-\u05FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7A3\uF900-\uFAFF\uFF00-\uFFEF]/;

function assertNoForeignScript(value: string, field: string): void {
  const match = FOREIGN_SCRIPT_RE.exec(value);
  if (match) {
    const codePoint = match[0].codePointAt(0)!.toString(16).toUpperCase();
    throw new Error(
      `${field} contains an unexpected script (char "${
        match[0]
      }" U+${codePoint}) — likely a foreign-language leak`,
    );
  }
}

function str(obj: Record<string, unknown>, key: string, maxLen = 4000): string {
  const v = obj[key];
  if (typeof v !== "string" || !v.trim()) {
    throw new Error(`missing/empty string field: ${key}`);
  }
  const trimmed = v.trim().slice(0, maxLen);
  assertNoForeignScript(trimmed, key);
  return trimmed;
}

export interface ClusterResult {
  story_title: string;
  item_indices: number[];
}

export function parseCluster(text: string, itemCount: number): ClusterResult {
  const obj = extractJson(text);
  const title = str(obj, "story_title", 300);
  const raw = obj.item_indices;
  if (!Array.isArray(raw)) throw new Error("item_indices is not an array");
  const indices = [
    ...new Set(
      raw.filter((n): n is number =>
        typeof n === "number" && Number.isInteger(n)
      )
        .filter((n) => n >= 0 && n < itemCount),
    ),
  ];
  if (indices.length === 0) {
    throw new Error("item_indices has no valid indices");
  }
  return { story_title: title, item_indices: indices };
}

export interface IssueTakes {
  headline_en: string;
  headline_ru: string;
  skeptic_en: string;
  skeptic_ru: string;
  optimist_en: string;
  optimist_ru: string;
  analyst_en: string;
  analyst_ru: string;
}

const TAKE_FIELDS = [
  "headline_en",
  "headline_ru",
  "skeptic_en",
  "skeptic_ru",
  "optimist_en",
  "optimist_ru",
  "analyst_en",
  "analyst_ru",
] as const;

export function parseIssueTakes(text: string): IssueTakes {
  const obj = extractJson(text);
  const out = {} as Record<string, string>;
  for (const f of TAKE_FIELDS) out[f] = str(obj, f);
  return out as unknown as IssueTakes;
}

export interface PredictionText {
  text_en: string;
  text_ru: string;
}

export function parsePrediction(text: string): PredictionText {
  const obj = extractJson(text);
  return {
    text_en: str(obj, "text_en", 600),
    text_ru: str(obj, "text_ru", 600),
  };
}

export interface Verdict {
  status: "hit" | "miss" | "unverifiable";
  verdict_en: string;
  verdict_ru: string;
}

export function parseVerdict(text: string): Verdict {
  const obj = extractJson(text);
  const status = obj.status;
  if (status !== "hit" && status !== "miss" && status !== "unverifiable") {
    throw new Error(`invalid verdict status: ${String(status)}`);
  }
  return {
    status,
    verdict_en: str(obj, "verdict_en", 600),
    verdict_ru: str(obj, "verdict_ru", 600),
  };
}

export interface RoastResult {
  roast: string;
  score: number;
  safe: boolean;
}

export function parseRoast(text: string): RoastResult {
  const obj = extractJson(text);
  const roast = str(obj, "roast", 1500);
  let score = obj.score;
  if (typeof score === "string") score = parseInt(score, 10);
  if (typeof score !== "number" || isNaN(score)) {
    throw new Error("missing score");
  }
  const safe = obj.safe !== false;
  return { roast, score: Math.max(0, Math.min(10, Math.round(score))), safe };
}
