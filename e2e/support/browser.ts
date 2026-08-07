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

/** A fresh, cookie-isolated context+page — each test gets its own anonymous "visitor". */
export async function newPage(): Promise<
  { context: BrowserContext; page: Page }
> {
  const b = await getBrowser();
  const context = await b.newContext();
  const page = await context.newPage();
  return { context, page };
}
