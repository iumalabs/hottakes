import { assert, assertEquals } from "@std/assert";
import { BASE_URL, HAS_WORKERS_AI } from "../support/config.ts";
import { newPage } from "../support/browser.ts";
import { postJson } from "../support/http.ts";

Deno.test("roast form: textarea enforces the 500-char limit client-side", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/");
    assertEquals(await page.getAttribute("#roast-input", "maxlength"), "500");
    assertEquals(await page.getAttribute("#roast-input", "required"), "");
  } finally {
    await context.close();
  }
});

Deno.test("roast form: empty submission is blocked by native validation, no request fires", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/");
    let fired = false;
    page.on("request", (r) => {
      if (r.url().includes("/api/roast")) fired = true;
    });
    await page.click(".roast-btn");
    await page.waitForTimeout(300);
    assertEquals(fired, false);
    const valid = await page.locator("#roast-input").evaluate((el) =>
      (el as HTMLTextAreaElement).checkValidity()
    );
    assertEquals(valid, false);
  } finally {
    await context.close();
  }
});

Deno.test("roast API: empty text is rejected before any Turnstile/AI call", async () => {
  const res = await postJson<{ error: string }>("/api/roast", {
    text: "   ",
    lang: "en",
  });
  assertEquals(res.status, 400);
  assertEquals(res.data.error, "empty");
});

Deno.test("roast API: text over 500 chars is rejected with the localized message", async () => {
  const res = await postJson<{ error: string; message: string }>("/api/roast", {
    text: "x".repeat(501),
    lang: "en",
  });
  assertEquals(res.status, 400);
  assertEquals(res.data.error, "too_long");
  assert(res.data.message.includes("500 characters"));
});

Deno.test("roast API: missing/empty Turnstile token is rejected with 403", async () => {
  const res = await postJson<{ error: string }>("/api/roast", {
    text: "a perfectly fine roast prompt",
    lang: "en",
    turnstileToken: "",
  });
  assertEquals(res.status, 403);
  assertEquals(res.data.error, "turnstile");
});

Deno.test("roast permalink: stored HTML/script-like content renders as escaped text, not markup", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/roast/e2exsscheck1");
    assertEquals(await page.locator(".roast-input-quote script").count(), 0);
    assertEquals(await page.locator(".roast-input-quote img").count(), 0);
    assertEquals(await page.locator(".roast-verdict script").count(), 0);
    const quote = await page.textContent(".roast-input-quote");
    assert(quote?.includes("<img src=x onerror=alert(1)>"));
    const verdict = await page.textContent(".roast-verdict");
    assert(verdict?.includes("<script>alert(document.cookie)</script>"));
  } finally {
    await context.close();
  }
});

Deno.test("roast permalink: RU locale renders the same roast under /ru/roast/:id", async () => {
  const { context, page } = await newPage();
  try {
    await page.goto(BASE_URL + "/ru/roast/demo00000001");
    assertEquals(await page.getAttribute("html", "lang"), "ru");
    assert(
      (await page.textContent(".take-name"))?.includes("Публичная прожарка"),
    );
    assert(
      (await page.textContent(".roast-input-quote"))?.includes("houseplants"),
    );
  } finally {
    await context.close();
  }
});

Deno.test("roast permalink: hidden roasts 404 for the public", async () => {
  const { context, page } = await newPage();
  try {
    const res = await page.goto(BASE_URL + "/roast/e2ehidden001");
    assertEquals(res?.status(), 404);
  } finally {
    await context.close();
  }
});

Deno.test("roast permalink: unknown id 404s", async () => {
  const { context, page } = await newPage();
  try {
    const res = await page.goto(BASE_URL + "/roast/does-not-exist");
    assertEquals(res?.status(), 404);
  } finally {
    await context.close();
  }
});

Deno.test({
  name:
    "roast happy path: real submission through the browser gets rated and shareable",
  // Needs a real answer of the model.
  ignore: !HAS_WORKERS_AI,
  fn: async () => {
    const { context, page } = await newPage();
    try {
      // Upstream flakiness filed as https://github.com/iumalabs/hottakes/issues/14
      // (not papered over): the 8B roast model occasionally emits an invalid
      // JSON escape and the request 502s. A repair-and-retry fix has since
      // landed in src/pipeline/parsers.ts, but this loop stays as a cheap
      // belt-and-suspenders retry — it costs nothing when the bug doesn't
      // fire, and this test's job is to exercise the *happy* path, not to
      // pin the exact failure rate of an upstream model.
      let uniqueText = "";
      let scoreText: string | null = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        await page.goto(BASE_URL + "/");
        uniqueText = `E2E happy-path roast probe ${crypto.randomUUID()}`;
        await page.fill("#roast-input", uniqueText);

        // The Cloudflare test sitekey auto-solves without user interaction —
        // wait for the widget to populate the hidden response field.
        await page.waitForFunction(
          () => {
            const el = document.querySelector(
              '[name="cf-turnstile-response"]',
            ) as
              | HTMLInputElement
              | null;
            return !!el && el.value.length > 0;
          },
          { timeout: 20_000 },
        );

        await page.click(".roast-btn");
        await page.waitForSelector("[data-roast-result]:not([hidden])", {
          timeout: 30_000,
        });
        scoreText = await page.textContent("[data-roast-score]");
        if (scoreText?.match(/rated this \d+\/10/)) break;
        console.log(
          `[roast happy path] attempt ${attempt} got a non-success result, retrying:`,
          scoreText,
        );
      }
      assert(
        scoreText?.match(/rated this \d+\/10/),
        `unexpected score text: ${scoreText}`,
      );
      const roastText = await page.textContent("[data-roast-text]");
      assert(roastText && roastText.trim().length > 0);

      const shareBtn = page.locator("[data-share-roast]");
      const roastId = await shareBtn.getAttribute("data-roast-id");
      assert(roastId && roastId.length > 0);

      // The permalink must render the exact same submission.
      const permalink = await newPage();
      try {
        const res = await permalink.page.goto(BASE_URL + `/roast/${roastId}`);
        assertEquals(res?.status(), 200);
        const quote = await permalink.page.textContent(".roast-input-quote");
        assert(quote?.includes(uniqueText));
      } finally {
        await permalink.context.close();
      }

      // Its OG share card renders as a real PNG.
      const og = await fetch(BASE_URL + `/og/roast/${roastId}.png`);
      assertEquals(og.status, 200);
      assertEquals(og.headers.get("content-type"), "image/png");
    } finally {
      await context.close();
    }
  },
  sanitizeOps: false,
  sanitizeResources: false,
});
