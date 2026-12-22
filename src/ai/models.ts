/**
 * Model selection (see docs/architecture.md, "Model selection & cost").
 * - Text (editorial pipeline and roasts): gpt-oss-120b with low reasoning
 *   effort. Of the models open to the Workers AI free allocation it wrote the
 *   best issues and roasts in a side-by-side test (2026-12-22), and it costs
 *   less per call than the Llama 3.3 70B it replaced.
 * - Decisions (roast safety, prediction verdicts): Clef Flash. It answers
 *   typed questions with probabilities, so there is no label to parse.
 */
export const EDITORIAL_MODEL = "@cf/openai/gpt-oss-120b";
// The 8B Llama the roasts used was removed from Workers AI on 2026-11-20.
export const ROAST_MODEL = EDITORIAL_MODEL;
export const DECISION_MODEL = "@cf/cloudflare/clef-flash";

/** gpt-oss requires a reasoning effort; "low" keeps the hidden reasoning short. */
export const REASONING_EFFORT = "low";
