import type { Env, HarvestItem } from "../types.ts";
import { aiChat } from "../ai/gateway.ts";
import { EDITORIAL_MODEL } from "../ai/models.ts";
import { clusterUser } from "../ai/prompts.ts";
import { getPrompt } from "../lib/prompts.ts";
import { type ClusterResult, parseCluster } from "./parsers.ts";

/** One AI call: pick the day's top story and the items covering it. */
export async function clusterTopStory(
  env: Env,
  items: HarvestItem[],
): Promise<{ cluster: ClusterResult; storyItems: HarvestItem[] }> {
  const pool = items.slice(0, 60);
  const raw = await aiChat(env, EDITORIAL_MODEL, [
    { role: "system", content: await getPrompt(env, "cluster") },
    { role: "user", content: clusterUser(pool) },
  ], { maxTokens: 400, temperature: 0.2 });
  const cluster = parseCluster(raw, pool.length);
  return { cluster, storyItems: cluster.item_indices.map((i) => pool[i]) };
}
