/**
 * e2e orchestrator: fresh local D1/KV state -> migrate+seed -> start wrangler
 * dev -> run the Playwright/Deno.test suite -> check route coverage -> tear
 * down. Exits non-zero if either the suite fails or route coverage < 100%.
 *
 * Usage: deno task test:e2e   (see deno.json)
 */
import { ARTIFACTS_DIR, PERSIST_DIR, ROOT } from "./support/config.ts";
import { migrateAndSeed } from "./support/seed.ts";
import { startServer } from "./support/server.ts";
import { writeReport } from "./support/coverage.ts";

async function rmrf(path: string): Promise<void> {
  try {
    await Deno.remove(path, { recursive: true });
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
}

async function main(): Promise<number> {
  console.log("[e2e] resetting local state...");
  await rmrf(PERSIST_DIR);
  await rmrf(ARTIFACTS_DIR);

  console.log("[e2e] migrating + seeding local D1...");
  await migrateAndSeed();

  console.log("[e2e] starting wrangler dev...");
  const server = await startServer();
  console.log("[e2e] server ready.");

  let testExitCode = 1;
  try {
    const testRun = new Deno.Command("deno", {
      args: ["test", "-A", "--config", "e2e/deno.json", "e2e/tests/"],
      cwd: ROOT,
      stdout: "inherit",
      stderr: "inherit",
    });
    const { code } = await testRun.output();
    testExitCode = code;
  } finally {
    await server.stop();
  }

  const report = await writeReport();
  console.log(
    "\n[e2e] route coverage:",
    `${report.covered}/${report.total} (${report.percent}%)`,
  );
  if (report.missing.length) {
    console.log("[e2e] MISSING routes (never hit by any test):");
    for (const m of report.missing) console.log(`  - ${m}`);
  }

  if (testExitCode !== 0) {
    console.log("[e2e] FAILED: test suite reported failures.");
    return testExitCode;
  }
  if (report.percent < 100) {
    console.log("[e2e] FAILED: route coverage below 100%.");
    return 1;
  }
  console.log("[e2e] PASSED: all tests green, 100% route coverage.");
  return 0;
}

const code = await main();
Deno.exit(code);
