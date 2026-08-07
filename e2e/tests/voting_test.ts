import { assert, assertEquals } from "@std/assert";
import { BASE_URL } from "../support/config.ts";
import { newPage } from "../support/browser.ts";
import { CookieJar, postJson } from "../support/http.ts";

Deno.test("voting: clicking a take casts a vote and updates the bar + status", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/");
    const status = page.locator("[data-vote-status]");
    await page.click('.vote-btn[data-vote="skeptic"]');
    await page.waitForFunction(
      () =>
        (document.querySelector("[data-vote-status]")?.textContent ?? "")
          .length > 0,
    );
    assert((await status.textContent())?.includes("Counted"));

    const width = await page.locator('[data-bar="skeptic"]').evaluate((el) =>
      (el as HTMLElement).style.width
    );
    assert(width.endsWith("%"));
  } finally {
    await context.close();
  }
});

Deno.test("voting: a second vote from the same visitor is rejected as a duplicate", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/");
    await page.click('.vote-btn[data-vote="optimist"]');
    await page.waitForFunction(
      () =>
        (document.querySelector("[data-vote-status]")?.textContent ?? "")
          .length > 0,
    );
    await page.reload();
    await page.click('.vote-btn[data-vote="analyst"]');
    await page.waitForFunction(
      () =>
        (document.querySelector("[data-vote-status]")?.textContent ?? "")
          .length > 0,
    );
    const status = await page.textContent("[data-vote-status]");
    assert(status?.includes("already voted"));
  } finally {
    await context.close();
  }
});

Deno.test("voting API: rejects malformed JSON, bad persona, non-integer id, unknown issue", async () => {
  const badJson = await fetch(BASE_URL + "/api/vote", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json",
  });
  assertEquals(badJson.status, 400);

  const badPersona = await postJson<{ error: string }>("/api/vote", {
    issueId: 2,
    persona: "the-ceo",
  });
  assertEquals(badPersona.status, 400);
  assertEquals(badPersona.data.error, "bad input");

  const badId = await postJson<{ error: string }>("/api/vote", {
    issueId: "not-a-number",
    persona: "skeptic",
  });
  assertEquals(badId.status, 400);

  const unknownIssue = await postJson<{ error: string }>("/api/vote", {
    issueId: 999999,
    persona: "skeptic",
  });
  assertEquals(unknownIssue.status, 404);
  assertEquals(unknownIssue.data.error, "no such issue");
});

Deno.test("voting API: duplicate vote from the same uid does not increment counts", async () => {
  const jar = new CookieJar();
  const first = await postJson<
    { counted: boolean; percentages: Record<string, number> }
  >(
    "/api/vote",
    { issueId: 2, persona: "skeptic" },
    jar,
  );
  assertEquals(first.status, 200);
  assertEquals(first.data.counted, true);

  const second = await postJson<
    { counted: boolean; percentages: Record<string, number> }
  >(
    "/api/vote",
    { issueId: 2, persona: "optimist" },
    jar,
  );
  assertEquals(second.status, 200);
  assertEquals(second.data.counted, false);
  assertEquals(second.data.percentages, first.data.percentages);
});
