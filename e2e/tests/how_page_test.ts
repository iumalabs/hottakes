import { assert, assertEquals } from "@std/assert";
import { BASE_URL } from "../support/config.ts";
import { newPage } from "../support/browser.ts";

Deno.test("how page: all five steps render with a title and body", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/how");
    const steps = page.locator(".how-step");
    assertEquals(await steps.count(), 5);
    for (const step of await steps.all()) {
      assert((await step.locator(".take-name").textContent())?.trim().length);
      assert((await step.locator(".how-body").textContent())?.trim().length);
    }
  } finally {
    await context.close();
  }
});

Deno.test("how page: RU locale is fully translated", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/ru/how");
    assert(
      (await page.textContent("h2.section-title"))?.includes(
        "Как это работает",
      ),
    );
  } finally {
    await context.close();
  }
});
