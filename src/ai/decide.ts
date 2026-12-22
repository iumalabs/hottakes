import type { Env } from "../types.ts";
import { DECISION_MODEL } from "./models.ts";

/** A Clef Flash question: yes/no, or a choice between described options. */
export type Question =
  | {
    type: "noul";
    instructions: string;
    criteria?: { true: string; false: string };
  }
  | { type: "choice"; instructions: string; criteria: Record<string, string> };

/**
 * One Clef Flash call: typed questions about a state, answered with
 * probabilities. Routed via AI Gateway when configured, like aiChat. Throws on
 * any failure; every caller decides its own fallback.
 */
export async function decide(
  env: Env,
  state: unknown,
  questions: Record<string, Question>,
): Promise<Record<string, unknown>> {
  const inputs = { model: "clef-flash", state, questions };
  let result: unknown;
  if (env.AI_GATEWAY) {
    try {
      result = await env.AI.run(DECISION_MODEL, inputs, {
        gateway: { id: env.AI_GATEWAY },
      });
    } catch {
      result = await env.AI.run(DECISION_MODEL, inputs);
    }
  } else {
    result = await env.AI.run(DECISION_MODEL, inputs);
  }
  const answers = (result as { answers?: unknown } | null)?.answers;
  if (!answers || typeof answers !== "object") {
    throw new Error("no answers from the decision model");
  }
  return answers as Record<string, unknown>;
}

/** Probability of "yes" for a noul question. Throws on a malformed answer. */
export function noulOf(answers: Record<string, unknown>, id: string): number {
  const p = (answers[id] as { noul?: unknown } | undefined)?.noul;
  if (typeof p !== "number" || !(p >= 0 && p <= 1)) {
    throw new Error(`no probability for ${id}`);
  }
  return p;
}

/** The chosen option and its confidence. Throws unless it is one we offered. */
export function choiceOf<T extends string>(
  answers: Record<string, unknown>,
  id: string,
  allowed: readonly T[],
): { choice: T; confidence: number } {
  const a = answers[id] as
    | { choice?: unknown; confidence?: unknown }
    | undefined;
  const choice = a?.choice;
  if (typeof choice !== "string" || !allowed.includes(choice as T)) {
    throw new Error(`unexpected choice for ${id}: ${String(choice)}`);
  }
  const confidence = typeof a?.confidence === "number" ? a.confidence : 0;
  return { choice: choice as T, confidence };
}
