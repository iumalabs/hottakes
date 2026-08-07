import { assert, assertEquals } from "@std/assert";
import { BASE_URL } from "../support/config.ts";
import { newPage } from "../support/browser.ts";

Deno.test("archive: lists every issue, newest first, and links to its permalink", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/archive");
    const rows = page.locator(".archive-row");
    const count = await rows.count();
    assert(
      count >= 2,
      "expected at least the base seed issue + the e2e fixture issue",
    );

    const dates = await rows.evaluateAll((els) =>
      els.map((el) => el.getAttribute("href"))
    );
    const sorted = [...dates].sort().reverse();
    assertEquals(dates, sorted, "archive rows must be sorted newest-first");

    await rows.first().click();
    await page.waitForURL(/\/issue\//);
    assert(await page.locator(".headline").textContent());
  } finally {
    await context.close();
  }
});

Deno.test("archive: RU locale shows the Russian headline", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/ru/archive");
    const text = await page.textContent(".archive-list");
    assert(
      text?.includes("E2E-фикстура: вчерашний выпуск для проверки архива"),
    );
  } finally {
    await context.close();
  }
});
