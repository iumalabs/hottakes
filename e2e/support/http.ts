import { BASE_URL } from "./config.ts";

/** Minimal manual cookie jar for tests that talk to the API directly (no browser). */
export class CookieJar {
  private jar = new Map<string, string>();

  apply(headers: Headers): void {
    const setCookie = headers.get("set-cookie");
    if (!setCookie) return;
    const [pair] = setCookie.split(";");
    const i = pair.indexOf("=");
    if (i > 0) this.jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }

  header(): string {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

export interface JsonResult<T> {
  status: number;
  headers: Headers;
  data: T;
}

export async function postJson<T = unknown>(
  path: string,
  body: unknown,
  jar?: CookieJar,
): Promise<JsonResult<T>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (jar) headers["Cookie"] = jar.header();
  const res = await fetch(BASE_URL + path, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (jar) jar.apply(res.headers);
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, headers: res.headers, data };
}
