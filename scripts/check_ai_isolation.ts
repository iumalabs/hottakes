/**
 * AI-isolation invariant: zero AI on user-facing render paths.
 *
 * Page rendering (src/pages, src/components, src/routes/pages.tsx) and OG
 * image generation (src/routes/og.ts) must never import src/ai/* — directly
 * or transitively. AI calls are allowed only in the cron pipeline
 * (src/pipeline/*) and the sanctioned roast endpoint (src/routes/api.ts).
 *
 * Run: deno task check:ai
 */

import { dirname, fromFileUrl, join, normalize } from "@std/path";

const ROOT = normalize(join(dirname(fromFileUrl(import.meta.url)), ".."));

const RESTRICTED_ROOTS = [
  "src/routes/pages.tsx",
  "src/routes/og.ts",
  ...await listDir("src/pages"),
  ...await listDir("src/components"),
];

const FORBIDDEN_PREFIX = "src/ai/";

async function listDir(dir: string): Promise<string[]> {
  const out: string[] = [];
  try {
    for await (const e of Deno.readDir(join(ROOT, dir))) {
      if (e.isFile && /\.(ts|tsx)$/.test(e.name)) out.push(`${dir}/${e.name}`);
    }
  } catch {
    // directory absent — nothing to check
  }
  return out.sort();
}

/** Extract relative import specifiers from a module's source. */
function importsOf(source: string): string[] {
  const out: string[] = [];
  const re = /(?:import|export)\s[^"']*?["'](\.{1,2}\/[^"']+)["']/g;
  for (const m of source.matchAll(re)) out.push(m[1]);
  return out;
}

function resolveImport(fromFile: string, spec: string): string {
  return normalize(join(dirname(fromFile), spec));
}

const graph = new Map<string, string[]>();

async function edges(file: string): Promise<string[]> {
  const cached = graph.get(file);
  if (cached) return cached;
  let source: string;
  try {
    source = await Deno.readTextFile(join(ROOT, file));
  } catch {
    graph.set(file, []);
    return [];
  }
  const deps = importsOf(source).map((s) => resolveImport(file, s));
  graph.set(file, deps);
  return deps;
}

let failures = 0;

for (const root of RESTRICTED_ROOTS) {
  const queue: { file: string; chain: string[] }[] = [{
    file: root,
    chain: [root],
  }];
  const seen = new Set<string>([root]);
  while (queue.length > 0) {
    const { file, chain } = queue.shift()!;
    for (const dep of await edges(file)) {
      if (dep.startsWith(FORBIDDEN_PREFIX)) {
        failures++;
        console.error(
          `✗ AI leak on a user path:\n    ${[...chain, dep].join("\n    → ")}`,
        );
        continue;
      }
      if (!seen.has(dep)) {
        seen.add(dep);
        queue.push({ file: dep, chain: [...chain, dep] });
      }
    }
  }
}

if (failures > 0) {
  console.error(
    `\ncheck:ai FAILED — ${failures} forbidden import path(s). ` +
      `AI belongs only in src/pipeline/* and src/routes/api.ts.`,
  );
  Deno.exit(1);
}

console.log(
  `check:ai OK — ${RESTRICTED_ROOTS.length} user-path module(s) verified, zero AI imports.`,
);
