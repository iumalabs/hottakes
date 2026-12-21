/**
 * Model selection (see README cost notes).
 * - Editorial pipeline (≤5 calls/day): 70B fast — best persona quality per neuron.
 * - Roasts (user-driven volume): the same 70B model. The cheap 8B model was
 *   removed from Workers AI; a cheaper one can replace it here (one line).
 */
export const EDITORIAL_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
// Note: @cf/meta/llama-3.1-8b-instruct was deprecated by Cloudflare on
// 2026-05-30, and its fp8 variant on 2026-11-20: Workers AI answers it with 410.
export const ROAST_MODEL = EDITORIAL_MODEL;
