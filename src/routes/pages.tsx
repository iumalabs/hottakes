import { Hono } from "hono";
import { html } from "hono/html";
import type { HtmlEscapedString } from "hono/utils/html";
import type { AppContext, AppEnv } from "../context.ts";
import type { Lang } from "../types.ts";
import { isValidIsoDate } from "../lib/i18n.ts";
import { getIssueByDate, getLatestIssue, getRoast } from "../lib/d1.ts";
import { IssuePage } from "../pages/issue.tsx";
import { ArchivePage } from "../pages/archive.tsx";
import { OraclePage } from "../pages/oracle.tsx";
import { NotFoundPage, RoastPage } from "../pages/roast.tsx";
import { HowPage } from "../pages/how.tsx";

export const pages = new Hono<AppEnv>();

type Node = HtmlEscapedString | Promise<HtmlEscapedString>;

/** Full-document response: doctype + rendered JSX. */
function document(c: AppContext, node: Node, status = 200): Promise<Response> {
  return Promise.resolve(
    c.html(html`<!DOCTYPE html>${node}`, status as 200),
  );
}

export function notFound(c: AppContext, lang: Lang): Promise<Response> {
  return document(c, NotFoundPage({ lang }), 404);
}

type PageHandler = (c: AppContext, lang: Lang) => Promise<Response> | Response;

/** Register a page under both locales: "/x" (EN) and "/ru/x" (RU). */
function bilingual(path: string, handler: PageHandler): void {
  pages.get(path, (c) => handler(c, "en"));
  if (path === "/") {
    pages.get("/ru", (c) => handler(c, "ru"));
    pages.get("/ru/", (c) => handler(c, "ru"));
  } else {
    pages.get(`/ru${path}`, (c) => handler(c, "ru"));
  }
}

bilingual("/", async (c, lang) =>
  document(
    c,
    IssuePage({
      env: c.env,
      lang,
      issue: await getLatestIssue(c.env),
      path: "/",
      withRoast: true,
    }),
  ));

bilingual("/issue/:date", async (c, lang) => {
  const date = c.req.param("date") ?? "";
  if (!isValidIsoDate(date)) return notFound(c, lang);
  const issue = await getIssueByDate(c.env, date);
  if (!issue) return notFound(c, lang);
  return document(
    c,
    IssuePage({
      env: c.env,
      lang,
      issue,
      path: `/issue/${date}`,
      withRoast: false,
    }),
  );
});

bilingual(
  "/archive",
  (c, lang) => document(c, ArchivePage({ env: c.env, lang })),
);
bilingual(
  "/oracle",
  (c, lang) => document(c, OraclePage({ env: c.env, lang })),
);
bilingual("/how", (c, lang) => document(c, HowPage({ env: c.env, lang })));

bilingual("/roast/:id", async (c, lang) => {
  const roast = await getRoast(c.env, c.req.param("id") ?? "");
  if (!roast || !roast.visible) return notFound(c, lang);
  return document(c, RoastPage({ env: c.env, lang, roast }));
});
