/**
 * Route coverage: not V8 statement coverage (the app under test runs inside a
 * separate `wrangler dev`/workerd process that Deno's coverage instrumentation
 * cannot see), but a manifest of every business-reachable route in the app —
 * every one must be exercised at least once by the e2e suite for the run to
 * pass. `server.ts` parses wrangler's own request log to record hits; this
 * module owns the manifest and the pass/fail check.
 */
import { ARTIFACTS_DIR, COVERAGE_HITS_FILE } from "./config.ts";

export interface RouteSpec {
  method: "GET" | "POST";
  /** Human label, e.g. "GET /issue/:date". */
  label: string;
  pattern: RegExp;
}

/** Escapes every regex metacharacter, not just the dots this manifest happens to contain. */
function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function route(method: "GET" | "POST", path: string): RouteSpec {
  const pattern = new RegExp(
    "^" +
      path
        .split("/")
        .map((seg) => seg.startsWith(":") ? "[^/]+" : escapeRegExp(seg))
        .join("/") +
      "$",
  );
  return { method, label: `${method} ${path}`, pattern };
}

/** Every business-reachable route the e2e suite is expected to exercise. */
export const MANIFEST: RouteSpec[] = [
  route("GET", "/"),
  route("GET", "/ru/"),
  route("GET", "/issue/:date"),
  route("GET", "/ru/issue/:date"),
  route("GET", "/archive"),
  route("GET", "/ru/archive"),
  route("GET", "/oracle"),
  route("GET", "/ru/oracle"),
  route("GET", "/how"),
  route("GET", "/ru/how"),
  route("GET", "/roast/:id"),
  route("GET", "/ru/roast/:id"),
  route("GET", "/rss.xml"),
  route("GET", "/ru/rss.xml"),
  route("GET", "/sitemap.xml"),
  route("GET", "/og/issue/:file"),
  route("GET", "/og/roast/:file"),
  route("GET", "/og/oracle.png"),
  route("GET", "/admin/whoami"),
  route("GET", "/admin/"),
  route("POST", "/api/vote"),
  route("POST", "/api/bet"),
  route("POST", "/api/roast"),
  route("GET", "/api/health"),
  route("GET", "/styles.css"),
  route("GET", "/client.js"),
  route("GET", "/definitely-missing"), // 404 fallback, en
  route("GET", "/ru/definitely-missing"), // 404 fallback, ru
];

const hits = new Map<string, { count: number; statuses: Set<number> }>();

export function recordHit(method: string, path: string, status: number): void {
  const clean = path.split("?")[0];
  for (const spec of MANIFEST) {
    if (spec.method !== method) continue;
    if (!spec.pattern.test(clean)) continue;
    const entry = hits.get(spec.label) ?? { count: 0, statuses: new Set() };
    entry.count++;
    entry.statuses.add(status);
    hits.set(spec.label, entry);
  }
}

export interface CoverageReport {
  total: number;
  covered: number;
  percent: number;
  missing: string[];
  hits: Record<string, { count: number; statuses: number[] }>;
}

export function buildReport(): CoverageReport {
  const missing = MANIFEST.filter((r) => !hits.has(r.label)).map((r) =>
    r.label
  );
  const hitsObj: Record<string, { count: number; statuses: number[] }> = {};
  for (const [label, v] of hits) {
    hitsObj[label] = { count: v.count, statuses: [...v.statuses].sort() };
  }
  return {
    total: MANIFEST.length,
    covered: MANIFEST.length - missing.length,
    percent: Math.round(
      ((MANIFEST.length - missing.length) / MANIFEST.length) * 100,
    ),
    missing,
    hits: hitsObj,
  };
}

export async function writeReport(): Promise<CoverageReport> {
  const report = buildReport();
  await Deno.mkdir(ARTIFACTS_DIR, { recursive: true });
  await Deno.writeTextFile(COVERAGE_HITS_FILE, JSON.stringify(report, null, 2));
  return report;
}
