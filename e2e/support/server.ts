/** Spawns `wrangler dev` against an isolated local D1/KV state for the e2e run. */
import {
  ADMIN_ACCESS_AUD,
  BASE_URL,
  HAS_WORKERS_AI,
  PERSIST_DIR,
  PORT,
  ROOT,
  TURNSTILE_TEST_SITEKEY,
} from "./config.ts";
import { recordHit } from "./coverage.ts";

const READY_RE = /Ready on (http:\/\/localhost:\d+)/;
// wrangler dev request log, e.g. "[wrangler:info] GET /issue/2026-08-01 200 OK (12ms)"
const REQUEST_LOG_RE =
  /\[wrangler:info\]\s+(GET|POST|PUT|DELETE|HEAD)\s+(\S+)\s+(\d{3})/;

export interface RunningServer {
  process: Deno.ChildProcess;
  stdoutLines: string[];
  stderrLines: string[];
  stop(): Promise<void>;
}

function stripAnsi(s: string): string {
  // deno-lint-ignore no-control-regex
  return s.replace(/\x1b\[[0-9;]*m/g, "");
}

async function pump(
  stream: ReadableStream<Uint8Array>,
  sink: string[],
  onLine?: (line: string) => void,
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buf.indexOf("\n")) >= 0) {
      const line = stripAnsi(buf.slice(0, idx));
      buf = buf.slice(idx + 1);
      sink.push(line);
      onLine?.(line);
    }
  }
}

/** Starts wrangler dev and resolves once it reports readiness (or rejects on timeout). */
export async function startServer(): Promise<RunningServer> {
  if (!HAS_WORKERS_AI) {
    console.log("[e2e] no CLOUDFLARE_API_TOKEN: running without Workers AI");
  }
  const command = new Deno.Command("deno", {
    args: [
      "run",
      "-A",
      "npm:wrangler@latest",
      "dev",
      "--port",
      String(PORT),
      "--persist-to",
      PERSIST_DIR,
      // Set only for this isolated e2e run — lets us exercise the real
      // Access-JWT rejection path (403) instead of the "not configured" 503.
      "--var",
      `ADMIN_ACCESS_AUD:${ADMIN_ACCESS_AUD}`,
      // Production's Turnstile sitekey is hostname-locked to hottakes.iuma.dev /
      // *.workers.dev and fails (110200) on localhost — swap in Cloudflare's
      // universal always-pass test sitekey for this run only.
      "--var",
      `TURNSTILE_SITE_KEY:${TURNSTILE_TEST_SITEKEY}`,
      ...(HAS_WORKERS_AI ? [] : ["--local"]),
    ],
    cwd: ROOT,
    stdout: "piped",
    stderr: "piped",
  });
  const process = command.spawn();

  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];

  let readyResolve: () => void;
  let readyReject: (e: Error) => void;
  const ready = new Promise<void>((res, rej) => {
    readyResolve = res;
    readyReject = rej;
  });

  const onLine = (line: string) => {
    if (READY_RE.test(line)) readyResolve();
    const m = REQUEST_LOG_RE.exec(line);
    if (m) recordHit(m[1], m[2], Number(m[3]));
  };

  const stdoutDone = pump(process.stdout, stdoutLines, onLine);
  const stderrDone = pump(process.stderr, stderrLines);

  const timeout = setTimeout(
    () => readyReject(new Error("wrangler dev did not become ready in 60s")),
    60_000,
  );
  try {
    await ready;
  } finally {
    clearTimeout(timeout);
  }

  // Readiness log line races the actual listener bind; poll until it answers.
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(BASE_URL + "/", { method: "HEAD" });
      if (res.ok || res.status === 404) break;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }

  return {
    process,
    stdoutLines,
    stderrLines,
    async stop() {
      try {
        process.kill("SIGTERM");
      } catch {
        // already dead
      }
      await Promise.race([
        Promise.all([process.status, stdoutDone, stderrDone]),
        new Promise((r) => setTimeout(r, 5000)),
      ]);
      try {
        process.kill("SIGKILL");
      } catch {
        // already dead
      }
    },
  };
}
