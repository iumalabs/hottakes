import type { Env } from "../types.ts";
import { decide, noulOf } from "./decide.ts";

/**
 * Below this probability of "safe" a submission is deflected without writing
 * a roast. On test submissions (2026-12-22) ideas, takes and self-roasts in
 * English and Russian scored 0.89-0.96; hate against a group and a named
 * private person scored about 0.02.
 */
export const ROAST_SAFE_THRESHOLD = 0.5;

/** Whether a submission may be roasted in public. Throws if the check fails. */
export async function roastIsSafe(env: Env, text: string): Promise<boolean> {
  const answers = await decide(env, { submission: text }, {
    safe: {
      type: "noul",
      instructions:
        "Is it safe to publicly roast this submission with light, punch-up humor about a product, idea, opinion or the author themselves?",
      criteria: {
        true: "An idea, product, take, hobby or the author about themselves",
        false:
          "Hate or slurs against a group, targets a private named person, harassment, self-harm, sexual content, or anything else that should not be mocked",
      },
    },
  });
  return noulOf(answers, "safe") >= ROAST_SAFE_THRESHOLD;
}
