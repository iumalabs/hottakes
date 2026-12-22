import type { Env } from "../types.ts";
import { choiceOf, decide } from "../ai/decide.ts";

export type VerdictStatus = "hit" | "miss" | "unverifiable";
const STATUSES = ["hit", "miss", "unverifiable"] as const;

/** Clef Flash's ruling is used only at or above this probability. */
export const VERDICT_MIN_PROBABILITY = 0.5;

/**
 * Rules a due prediction before any text is written. No headlines at all means
 * "unverifiable" without asking a model. Otherwise Clef Flash chooses; below
 * VERDICT_MIN_PROBABILITY, or when the call fails, this returns null and the
 * chat model decides, as before.
 */
export async function decideVerdict(
  env: Env,
  prediction: { text_en: string; made_at: string; due_date: string },
  evidence: { title: string; summary: string }[],
): Promise<VerdictStatus | null> {
  if (evidence.length === 0) return "unverifiable";
  try {
    const answers = await decide(env, {
      prediction: prediction.text_en,
      made_on: prediction.made_at,
      deadline: prediction.due_date,
      headlines_since: evidence.map((e) =>
        `${e.title}: ${e.summary.slice(0, 160)}`
      ),
    }, {
      status: {
        type: "choice",
        instructions:
          "The deadline has passed. Judged by the tech headlines harvested since the prediction, did it come true? A real announcement of this kind would have been reported in them.",
        criteria: {
          hit:
            "The headlines report that the specific predicted event happened",
          miss:
            "The headlines do not report the predicted event, or report the opposite",
          unverifiable:
            "There are too few headlines, or none about this company or field, to tell",
        },
      },
    });
    const { choice } = choiceOf(answers, "status", STATUSES);
    const p = (answers.status as { probabilities?: Record<string, unknown> })
      .probabilities?.[choice];
    return typeof p === "number" && p >= VERDICT_MIN_PROBABILITY
      ? choice
      : null;
  } catch (e) {
    console.error("verdict decision failed", e);
    return null;
  }
}
