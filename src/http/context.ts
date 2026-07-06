import type { Context } from "hono";
import type { Env } from "../types.ts";

export type AppEnv = { Bindings: Env };
export type AppContext = Context<AppEnv>;
