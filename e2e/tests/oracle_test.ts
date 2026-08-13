import { assert, assertEquals } from "@std/assert";
import { BASE_URL } from "../support/config.ts";
import { newPage } from "../support/browser.ts";

Deno.test("oracle page: stats and the full status range render (pending/hit/miss/unverifiable)", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/oracle");
    assertEquals(await page.locator(".acc-number").textContent(), "50%");

    const rows = page.locator(".pred-row");
    assertEquals(await rows.count(), 4);
    for (const status of ["pending", "hit", "miss", "unverifiable"]) {
      assertEquals(
        await page.locator(`.pred-${status}`).count(),
        1,
        `missing a ${status} row`,
      );
    }
    // resolved predictions carry a verdict line; pending does not.
    assertEquals(await page.locator(".pred-hit .pred-verdict").count(), 1);
    assertEquals(await page.locator(".pred-pending .pred-verdict").count(), 0);
  } finally {
    await context.close();
  }
});

Deno.test("oracle page: RU locale translates status badges and record table", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/ru/oracle");
    assertEquals(await page.getAttribute("html", "lang"), "ru");
    assert((await page.textContent(".section-title"))?.includes("статистика"));
    assertEquals(await page.locator(".pred-row").count(), 4);
  } finally {
    await context.close();
  }
});

Deno.test("oracle betting: placing a bet updates percentages, duplicates are rejected", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/");
    await page.click('.bet-btn[data-bet="hit"]');
    await page.waitForFunction(
      () =>
        (document.querySelector("[data-bet-status]")?.textContent ?? "")
          .length > 0,
    );
    assert(
      (await page.textContent("[data-bet-status]"))?.includes("Bet placed"),
    );
    const pct = await page.textContent('[data-bet-pct="hit"]');
    assert(pct?.endsWith("%"));

    await page.reload();
    await page.click('.bet-btn[data-bet="miss"]');
    await page.waitForFunction(
      () =>
        (document.querySelector("[data-bet-status]")?.textContent ?? "")
          .length > 0,
    );
    assert(
      (await page.textContent("[data-bet-status]"))?.includes("already bet"),
    );
  } finally {
    await context.close();
  }
});

Deno.test("oracle personal score: wins on resolved predictions render the beat message", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/oracle");
    // Prediction 2 resolved "hit", prediction 3 resolved "miss" — betting
    // correctly on both is two wins and zero losses.
    await page.evaluate(() => {
      localStorage.setItem(
        "hottakes-bets",
        JSON.stringify({ "2": "hit", "3": "miss" }),
      );
    });
    await page.reload();
    const box = page.locator("[data-my-score]");
    assertEquals(await box.isHidden(), false);
    assert(
      (await page.textContent("[data-my-score-line]"))?.includes(
        "You beat the neural network",
      ),
    );
    assert((await page.textContent("[data-my-score-line]"))?.includes("2–0"));
  } finally {
    await context.close();
  }
});

Deno.test("oracle personal score: a wrong bet renders the lost message", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/oracle");
    await page.evaluate(() => {
      localStorage.setItem("hottakes-bets", JSON.stringify({ "2": "miss" })); // 2 resolved "hit" — wrong bet
    });
    await page.reload();
    assert(
      (await page.textContent("[data-my-score-line]"))?.includes(
        "The neural network beat you",
      ),
    );
  } finally {
    await context.close();
  }
});

Deno.test("oracle personal score: bets on unverifiable predictions don't count", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/oracle");
    await page.evaluate(() => {
      localStorage.setItem("hottakes-bets", JSON.stringify({ "4": "hit" })); // prediction 4 is unverifiable
    });
    await page.reload();
    assertEquals(await page.locator("[data-my-score]").isHidden(), true);
  } finally {
    await context.close();
  }
});
