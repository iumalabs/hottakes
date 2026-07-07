// Minimal hand-rolled typings for the workerd runtime bindings we use.
// (Deno is only the local toolchain; the Worker itself runs on workerd.)

export interface D1Result<T = unknown> {
  results: T[];
  success: boolean;
  meta?: Record<string, unknown>;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(colName?: string): Promise<T | null>;
  run<T = unknown>(): Promise<D1Result<T>>;
  all<T = unknown>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
  exec(query: string): Promise<unknown>;
}

export interface KVNamespace {
  get(key: string, type?: "text"): Promise<string | null>;
  get(key: string, type: "arrayBuffer"): Promise<ArrayBuffer | null>;
  get(key: string, type: "json"): Promise<unknown | null>;
  put(
    key: string,
    value: string | ArrayBuffer,
    options?: { expirationTtl?: number },
  ): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Ai {
  run(
    model: string,
    inputs: Record<string, unknown>,
    options?: {
      gateway?: { id: string; skipCache?: boolean; cacheTtl?: number };
    },
  ): Promise<unknown>;
}

export interface Fetcher {
  fetch(req: Request | string): Promise<Response>;
}

export interface ScheduledController {
  scheduledTime: number;
  cron: string;
}

export interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export interface Env {
  AI: Ai;
  DB: D1Database;
  KV: KVNamespace;
  ASSETS: Fetcher;
  TURNSTILE_SITE_KEY: string;
  ACCESS_TEAM_DOMAIN: string;
  AI_GATEWAY: string;
  PREVIEW?: string;
  // Secrets
  TURNSTILE_SECRET?: string;
  COOKIE_HMAC_SECRET?: string;
  ADMIN_ACCESS_AUD?: string;
  PREVIEW_ACCESS_AUD?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHANNEL_ID?: string;
}

export type Lang = "en" | "ru";

export interface Issue {
  id: number;
  issue_no: number;
  date: string;
  headline_en: string;
  headline_ru: string;
  sources_json: string;
  skeptic_en: string;
  skeptic_ru: string;
  optimist_en: string;
  optimist_ru: string;
  analyst_en: string;
  analyst_ru: string;
  raw_cluster_json: string;
  created_at: string;
}

export interface Prediction {
  id: number;
  issue_id: number | null;
  text_en: string;
  text_ru: string;
  made_at: string;
  due_date: string;
  status: "pending" | "hit" | "miss" | "unverifiable";
  verdict_en: string | null;
  verdict_ru: string | null;
  checked_at: string | null;
}

export interface Roast {
  id: string;
  lang: string;
  input_text: string;
  roast_text: string;
  score: number;
  created_at: string;
  visible: number;
}

export interface HarvestItem {
  id?: number;
  date: string;
  source: string;
  title: string;
  url: string;
  summary: string;
}
