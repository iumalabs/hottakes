/**
 * User-message builders for each pipeline/roast AI call. English only; RU
 * output is always a translation of the EN text produced in the same call.
 * All cultural references must be Western (US/EU tech scene) — enforced in
 * the system prompts (src/lib/prompts.ts, editable from /admin).
 */

export function clusterUser(
  items: { title: string; summary: string }[],
): string {
  const list = items
    .map((it, i) => `${i}. ${it.title}\n   ${it.summary.slice(0, 220)}`)
    .join("\n");
  return `Today's harvested items:\n\n${list}\n\nPick the top story and return the JSON.`;
}

export function generateUser(
  storyTitle: string,
  items: { title: string; summary: string; source: string }[],
): string {
  const sources = items
    .map((it, i) =>
      `[${i + 1}] (${it.source}) ${it.title}\n${it.summary.slice(0, 400)}`
    )
    .join("\n\n");
  return `Today's top story: ${storyTitle}\n\nSource summaries:\n\n${sources}\n\nWrite the issue JSON.`;
}

export function predictUser(
  items: { title: string; summary: string }[],
): string {
  const list = items.map((it) => `- ${it.title}`).join("\n");
  return `This week's news so far:\n\n${list}\n\nMake this week's prediction JSON.`;
}

export function verifyUser(
  predictionText: string,
  evidence: { title: string; summary: string }[],
  decided: "hit" | "miss" | "unverifiable" | null = null,
): string {
  const list = evidence
    .map((it) => `- ${it.title}: ${it.summary.slice(0, 160)}`)
    .join("\n");
  const ruling = decided
    ? `\n\nThe fact check has already ruled: "${decided}". Use exactly this status and explain it.`
    : "";
  return `Prediction (made 7 days ago): ${predictionText}\n\nEvidence (headlines from the last 7 days):\n\n${
    list || "(none)"
  }${ruling}\n\nReturn the verdict JSON.`;
}

export function roastUser(text: string, lang: string): string {
  return JSON.stringify({ lang, submission: text });
}
