/**
 * Model selection (see README cost notes).
 * - Editorial pipeline (≤5 calls/day): 70B fast — best persona quality per neuron.
 * - Roasts (user-driven volume): 8B — cheap; the prompt carries the style.
 *   If roast quality disappoints, switch ROAST_MODEL to EDITORIAL_MODEL (one line).
 */
export const EDITORIAL_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
export const ROAST_MODEL = "@cf/meta/llama-3.1-8b-instruct";
