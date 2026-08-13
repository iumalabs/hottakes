/** Applies migrations + base seed + e2e fixtures to the isolated local D1 state. */
import { join } from "@std/path";
import { PERSIST_DIR, ROOT } from "./config.ts";

async function run(args: string[], label: string): Promise<void> {
  const command = new Deno.Command("deno", {
    args: ["run", "-A", "npm:wrangler@latest", ...args],
    cwd: ROOT,
    stdout: "piped",
    stderr: "piped",
  });
  const { code, stdout, stderr } = await command.output();
  if (code !== 0) {
    const out = new TextDecoder().decode(stdout);
    const err = new TextDecoder().decode(stderr);
    throw new Error(`${label} failed (exit ${code}):\n${out}\n${err}`);
  }
}

export async function migrateAndSeed(): Promise<void> {
  await run(
    [
      "d1",
      "migrations",
      "apply",
      "hottakes-db",
      "--local",
      "--persist-to",
      PERSIST_DIR,
    ],
    "d1 migrations apply",
  );
  await run(
    [
      "d1",
      "execute",
      "hottakes-db",
      "--local",
      "--persist-to",
      PERSIST_DIR,
      "--file",
      join(ROOT, "scripts", "seed.sql"),
    ],
    "base seed",
  );
  await run(
    [
      "d1",
      "execute",
      "hottakes-db",
      "--local",
      "--persist-to",
      PERSIST_DIR,
      "--file",
      join(ROOT, "e2e", "fixtures", "seed.sql"),
    ],
    "e2e fixtures seed",
  );
}
