import type { Env } from "../types.ts";
import { REASONING_EFFORT } from "./models.ts";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Run a chat completion through Workers AI, routed via AI Gateway when
 * configured. Falls back to a direct call if the gateway is missing.
 * Every call sets max_tokens (cost guardrail).
 */
export async function aiChat(
  env: Env,
  model: string,
  messages: ChatMessage[],
  opts: { maxTokens: number; temperature?: number },
): Promise<string> {
  const inputs = {
    messages,
    max_tokens: opts.maxTokens,
    temperature: opts.temperature ?? 0.7,
    reasoning_effort: REASONING_EFFORT,
  };
  let result: unknown;
  if (env.AI_GATEWAY) {
    try {
      result = await env.AI.run(model, inputs, {
        gateway: { id: env.AI_GATEWAY },
      });
    } catch {
      result = await env.AI.run(model, inputs);
    }
  } else {
    result = await env.AI.run(model, inputs);
  }
  const text = extractText(result);
  if (!text) {
    console.error(
      "unexpected AI response shape",
      JSON.stringify(result)?.slice(0, 400),
    );
    throw new Error(`empty AI response from ${model}`);
  }
  return text;
}

/** Workers AI models answer either {response} or an OpenAI-style envelope. */
function extractText(result: unknown): string | null {
  const r = result as {
    response?: unknown;
    choices?: { message?: { content?: unknown } }[];
  };
  if (typeof r?.response === "string" && r.response.trim()) return r.response;
  const content = r?.choices?.[0]?.message?.content;
  if (typeof content === "string" && content.trim()) return content;
  if (typeof result === "string" && result.trim()) return result;
  return null;
}
