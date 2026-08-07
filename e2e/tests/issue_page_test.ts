import { assert, assertEquals } from "@std/assert";
import { BASE_URL } from "../support/config.ts";
import { newPage } from "../support/browser.ts";

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}
function yesterdayUtc(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

Deno.test("issue page: home renders today's issue with sources and all three takes", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/");
    assert((await page.textContent(".issue-meta"))?.includes("issue #1"));
    assert(await page.locator(".headline").textContent());

    const sources = page.locator(".sources a");
    assert((await sources.count()) >= 1);
    for (const link of await sources.all()) {
      assertEquals(await link.getAttribute("target"), "_blank");
      assertEquals(await link.getAttribute("rel"), "noopener nofollow");
    }

    for (const persona of ["skeptic", "optimist", "analyst"]) {
      assertEquals(await page.locator(`.take-${persona}`).count(), 1);
      assertEquals(
        await page.locator(`.vote-btn[data-vote="${persona}"]`).count(),
        1,
      );
    }

    // Roast widget only on "/", not on permalinks.
    assertEquals(await page.locator("[data-roast-form]").count(), 1);
  } finally {
    await context.close();
  }
});

Deno.test("issue page: RU home renders the Russian headline and takes", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/ru/");
    assertEquals(await page.getAttribute("html", "lang"), "ru");
    assert((await page.textContent(".headline"))?.trim().length);
    for (const persona of ["skeptic", "optimist", "analyst"]) {
      assertEquals(await page.locator(`.take-${persona}`).count(), 1);
    }
  } finally {
    await context.close();
  }
});

Deno.test("issue page: RU permalink shows the Russian fixture headline", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + `/ru/issue/${yesterdayUtc()}`);
    assert(
      (await page.textContent(".headline"))?.includes(
        "E2E-фикстура: вчерашний выпуск для проверки архива",
      ),
    );
  } finally {
    await context.close();
  }
});

Deno.test("issue page: permalink for a past date shows that date's headline, no roast form", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + `/issue/${yesterdayUtc()}`);
    assert(
      (await page.textContent(".headline"))?.includes(
        "E2E Fixture: Yesterday's Issue For Archive Coverage",
      ),
    );
    assertEquals(await page.locator("[data-roast-form]").count(), 0);
  } finally {
    await context.close();
  }
});

Deno.test("issue page: today's permalink matches the homepage headline", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/");
    const homeHeadline = await page.textContent(".headline");
    await page.goto(BASE_URL + `/issue/${todayUtc()}`);
    assertEquals(await page.textContent(".headline"), homeHeadline);
  } finally {
    await context.close();
  }
});

Deno.test("issue page: malformed date renders 404", async () => {
  const { context, page } = await newPage();
  try {
    const res = await page.goto(BASE_URL + "/issue/not-a-date");
    assertEquals(res?.status(), 404);
    assert((await page.textContent("h2"))?.includes("404"));
  } finally {
    await context.close();
  }
});

Deno.test("issue page: well-formed but unknown date renders 404", async () => {
  const { context, page } = await newPage();
  try {
    const res = await page.goto(BASE_URL + "/issue/2099-01-01");
    assertEquals(res?.status(), 404);
  } finally {
    await context.close();
  }
});
