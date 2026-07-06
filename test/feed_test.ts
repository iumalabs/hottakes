import { assert, assertEquals } from "@std/assert";
import { parseFeed } from "../src/pipeline/harvest.ts";

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel>
<item><title>First &amp; foremost</title><link>https://example.com/1</link>
<description><![CDATA[Some <b>bold</b> summary &amp; more]]></description></item>
<item><title><![CDATA[CDATA title]]></title><link>https://example.com/2</link>
<description>Plain summary</description></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><title>Atom entry</title>
<link rel="alternate" href="https://example.com/a"/>
<summary>Atom summary</summary></entry>
</feed>`;

Deno.test("parseFeed: RSS items with entities and CDATA", () => {
  const items = parseFeed(RSS);
  assertEquals(items.length, 2);
  assertEquals(items[0].title, "First & foremost");
  assertEquals(items[0].url, "https://example.com/1");
  assert(items[0].summary.includes("bold summary & more"));
  assert(!items[0].summary.includes("<b>"));
  assertEquals(items[1].title, "CDATA title");
});

Deno.test("parseFeed: Atom entries", () => {
  const items = parseFeed(ATOM);
  assertEquals(items.length, 1);
  assertEquals(items[0].title, "Atom entry");
  assertEquals(items[0].url, "https://example.com/a");
  assertEquals(items[0].summary, "Atom summary");
});

Deno.test("parseFeed: garbage never throws", () => {
  assertEquals(parseFeed(""), []);
  assertEquals(parseFeed("<html>not a feed</html>"), []);
  assertEquals(parseFeed("<rss><item><title></title></item></rss>"), []);
});
