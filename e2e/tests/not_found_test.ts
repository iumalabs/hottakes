import { assert, assertEquals } from "@std/assert";
import { BASE_URL } from "../support/config.ts";
import { newPage } from "../support/browser.ts";

Deno.test("404: unknown path renders the localized not-found page", async () => {
  const { context, page } = await newPage();
  try {
    const en = await page.goto(BASE_URL + "/definitely-missing");
    assertEquals(en?.status(), 404);
    assert((await page.textContent("h2"))?.includes("404"));

    const ru = await page.goto(BASE_URL + "/ru/definitely-missing");
    assertEquals(ru?.status(), 404);
    assert((await page.textContent("h2"))?.includes("404"));
  } finally {
    await context.close();
  }
});
