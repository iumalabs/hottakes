import {
  type Browser,
  type BrowserContext,
  chromium,
  type Page,
} from "playwright";

let browser: Browser | null = null;

export async function getBrowser(): Promise<Browser> {
  if (!browser) browser = await chromium.launch();
  return browser;
}

export async function closeBrowser(): Promise<void> {
  await browser?.close();
  browser = null;
}

/**
 * A fresh, cookie-isolated context+page — each test gets its own anonymous
 * "visitor". `reducedMotion: "reduce"` makes client.js skip its client-side
 * count-up animation (.acc-number/.score-number ease in over ~900ms via
 * requestAnimationFrame) — without it, reading those elements' textContent
 * right after navigation races the animation and is flaky under CI load
 * (caught a real failure: a test read "21%" mid-animation towards "50%").
 * Tests assert server-rendered business data, not client-side easing, so
 * disabling it here is correct, not a workaround.
 */
export async function newPage(): Promise<
  { context: BrowserContext; page: Page }
> {
  const b = await getBrowser();
  const context = await b.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  return { context, page };
}
