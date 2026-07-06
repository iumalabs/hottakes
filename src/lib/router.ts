import type { Env, ExecutionContext } from "../types.ts";

export interface RouteCtx {
  req: Request;
  env: Env;
  ctx: ExecutionContext;
  url: URL;
  params: Record<string, string>;
  /** Language derived from the /ru prefix (stripped before matching). */
  lang: "en" | "ru";
}

type Handler = (c: RouteCtx) => Promise<Response> | Response;

interface Route {
  method: string;
  segments: string[];
  handler: Handler;
}

/**
 * Tiny typed router. Patterns are slash-separated segments; ":name" captures
 * one segment. The /ru path prefix is stripped before matching and exposed
 * as ctx.lang, so every page route is automatically bilingual.
 */
export class Router {
  #routes: Route[] = [];

  on(method: string, pattern: string, handler: Handler): this {
    this.#routes.push({ method, segments: split(pattern), handler });
    return this;
  }

  get(pattern: string, handler: Handler): this {
    return this.on("GET", pattern, handler);
  }

  post(pattern: string, handler: Handler): this {
    return this.on("POST", pattern, handler);
  }

  match(
    method: string,
    pathname: string,
  ):
    | { handler: Handler; params: Record<string, string>; lang: "en" | "ru" }
    | null {
    let lang: "en" | "ru" = "en";
    let path = pathname;
    if (path === "/ru" || path.startsWith("/ru/")) {
      lang = "ru";
      path = path.slice(3) || "/";
    }
    const parts = split(path);
    for (const r of this.#routes) {
      if (r.method !== method) continue;
      const params = matchSegments(r.segments, parts);
      if (params) return { handler: r.handler, params, lang };
    }
    return null;
  }
}

function split(path: string): string[] {
  return path.split("/").filter((s) => s.length > 0);
}

function matchSegments(
  pattern: string[],
  parts: string[],
): Record<string, string> | null {
  if (pattern.length !== parts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < pattern.length; i++) {
    const p = pattern[i];
    if (p.startsWith(":")) {
      params[p.slice(1)] = decodeURIComponent(parts[i]);
    } else if (p !== parts[i]) {
      return null;
    }
  }
  return params;
}
