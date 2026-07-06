import type { Env } from "../types.ts";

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
  const text = (result as { response?: string })?.response;
  if (typeof text !== "string" || !text.trim()) {
    throw new Error(`empty AI response from ${model}`);
  }
  return text;
}
