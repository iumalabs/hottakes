import { assert, assertEquals } from "@std/assert";
import { BASE_URL } from "../support/config.ts";
import { newPage } from "../support/browser.ts";

Deno.test("navigation: masthead nav links reach every top-level page", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/");
    await assertLink(page, "today", "/");
    await assertLink(page, "archive", "/archive");
    await assertLink(page, "the oracle", "/oracle");
    await assertLink(page, "how it works", "/how");
  } finally {
    await context.close();
  }
});

Deno.test("navigation: lang toggle switches locale and preserves the current page", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/archive");
    await page.click(".lang-toggle a:text('RU')");
    await page.waitForURL(BASE_URL + "/ru/archive");
    assertEquals(await page.getAttribute("html", "lang"), "ru");
    assert((await page.textContent("h2.section-title"))?.includes("Архив"));

    await page.click(".lang-toggle a:text('EN')");
    await page.waitForURL(BASE_URL + "/archive");
    assertEquals(await page.getAttribute("html", "lang"), "en");
  } finally {
    await context.close();
  }
});

Deno.test("navigation: no admin link is rendered when Access is not asserted", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/");
    await page.waitForTimeout(500); // client.js probes /admin/whoami on load
    const slot = page.locator("#admin-nav-slot a");
    assertEquals(await slot.count(), 0);
  } finally {
    await context.close();
  }
});

Deno.test("navigation: footer links to the RSS feed", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/");
    const href = await page.getAttribute(".footer a[href$='rss.xml']", "href");
    assertEquals(href, "/rss.xml");
  } finally {
    await context.close();
  }
});

async function assertLink(
  page: import("playwright").Page,
  text: string,
  href: string,
) {
  const link = page.locator(`.mainnav a:text-is('${text}')`);
  assertEquals(await link.getAttribute("href"), href);
}
