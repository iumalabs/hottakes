/**
 * Named to sort last: closes the shared chromium instance (support/browser.ts
 * launches it lazily, once, on the first newPage() call across every test
 * file in this process) so it doesn't leak as an orphaned child process when
 * `deno test` exits.
 */
import { closeBrowser } from "../support/browser.ts";

Deno.test("teardown: close the shared browser", async () => {
  await closeBrowser();
});
