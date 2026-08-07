import { assertEquals } from "@std/assert";
import { BASE_URL } from "../support/config.ts";
import { postJson } from "../support/http.ts";

Deno.test("api/health: reports the last issue date and pending prediction count", async () => {
  const res = await fetch(BASE_URL + "/api/health");
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.ok, true);
  assertEquals(typeof body.last_issue_date, "string");
  assertEquals(typeof body.pending_predictions, "number");
});

Deno.test("api: wrong HTTP method on a POST-only route is a 404, not a 405", async () => {
  for (const path of ["/api/vote", "/api/bet", "/api/roast"]) {
    const res = await fetch(BASE_URL + path, { method: "GET" });
    assertEquals(res.status, 404, `GET ${path} should 404`);
  }
});

Deno.test("bet API: rejects malformed JSON, bad choice, non-integer id, unknown prediction", async () => {
  const badJson = await fetch(BASE_URL + "/api/bet", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json",
  });
  assertEquals(badJson.status, 400);

  const badChoice = await postJson<{ error: string }>("/api/bet", {
    predictionId: 1,
    choice: "definitely",
  });
  assertEquals(badChoice.status, 400);
  assertEquals(badChoice.data.error, "bad input");

  const badId = await postJson<{ error: string }>("/api/bet", {
    predictionId: "nope",
    choice: "hit",
  });
  assertEquals(badId.status, 400);

  const unknown = await postJson<{ error: string }>("/api/bet", {
    predictionId: 999999,
    choice: "hit",
  });
  assertEquals(unknown.status, 404);
  assertEquals(unknown.data.error, "no such prediction");
});

Deno.test("bet API: betting on an already-resolved prediction is rejected with 409", async () => {
  const res = await postJson<{ error: string }>("/api/bet", {
    predictionId: 2, // e2e fixture, status "hit"
    choice: "hit",
  });
  assertEquals(res.status, 409);
  assertEquals(res.data.error, "already resolved");
});

Deno.test("og images: issue card renders a PNG, bad/unknown dates 404", async () => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const ok = await fetch(BASE_URL + `/og/issue/${todayIso}.png`);
  assertEquals(ok.status, 200);
  assertEquals(ok.headers.get("content-type"), "image/png");

  const badDate = await fetch(BASE_URL + "/og/issue/not-a-date.png");
  assertEquals(badDate.status, 404);

  const unknownDate = await fetch(BASE_URL + "/og/issue/2099-01-01.png");
  assertEquals(unknownDate.status, 404);
});

Deno.test("og images: oracle scoreboard renders a PNG", async () => {
  const res = await fetch(BASE_URL + "/og/oracle.png");
  assertEquals(res.status, 200);
  assertEquals(res.headers.get("content-type"), "image/png");
});

Deno.test("og images: a hidden roast's card 404s just like its page does", async () => {
  const res = await fetch(BASE_URL + "/og/roast/e2ehidden001.png");
  assertEquals(res.status, 404);
});
