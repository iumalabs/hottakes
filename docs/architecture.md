# Architecture

- **Routing** — [Hono](https://hono.dev) with feature sub-routers
  (`src/routes/`: pages, api, og, admin) mounted in `src/index.ts`; a small
  `bilingual()` helper registers every page under both `/x` (EN) and `/ru/x`
  (RU), so both locales are crawlable, shareable URLs. Security headers via
  `hono/secure-headers`.
- **Rendering** — server-side JSX components (`hono/jsx`, React-compatible API,
  auto-escaping) in `src/components/` and `src/pages/`; no client-side React —
  the browser layer is a thin vanilla `assets/client.js`. OG image templates
  stay as Satori-flavored HTML strings.
- **Daily pipeline** (`src/pipeline/run.ts`), idempotent per date, every step
  logged to `cron_log`:
  1. `harvest` — fetch/parse RSS+Atom defensively; replace today's rows; prune
     > 14 days
  2. `cluster` — 1 AI call picks the top story (strict JSON)
  3. `generate` — 1 AI call writes all six takes + bilingual headline; upsert by
     date
  4. `predict` — Mondays, 1 AI call, one falsifiable 7-day prediction per week
  5. `verify` — 1 AI call per due prediction, evidence = last 7 days of harvest
  6. `telegram` — optional autopost, enabled by `TELEGRAM_BOT_TOKEN` presence
- **AI output parsing** — every model response goes through a strict parser
  (`src/pipeline/parsers.ts`) that validates shape and throws on garbage;
  parsers are unit-tested with canned good/bad outputs.
- **OG images** — `workers-og` (Satori) renders PNGs in-Worker; cached in KV 7
  days (`og:{key}`); fonts fetched from Google Fonts once and cached in KV.
- **Feeds** — default list in `src/pipeline/harvest.ts`; the live list is
  editable from `/admin` (stored in KV under `feeds`).

## Model selection & cost

| Use                                   | Model                       | Why                                                        |
| ------------------------------------- | --------------------------- | ---------------------------------------------------------- |
| Editorial text (≤5 calls/day), roasts | `@cf/openai/gpt-oss-120b`   | best text among the free-allocation models; cheap per call |
| Roast safety, prediction verdicts     | `@cf/cloudflare/clef-flash` | typed decision with probabilities, no label to parse       |

> Chosen on 2026-12-22 by running the issue and roast prompts (and slangbot's
> entry) on the models open to the Workers AI free allocation (not marked
> "Workers Paid"). `qwen3.8-27b` and `glm-4.7-flash` took over 60 s on a full
> issue, and `gemma-4-26b` spent the whole token budget on hidden reasoning.
> `llama-3.3-70b-instruct-fp8-fast` wrote flatter text and cost more per call.
> gpt-oss always reasons: calls set `reasoning_effort: "low"`, and `max_tokens`
> leaves room for it. The 8B Llama the roasts used was removed from Workers AI
> on 2026-11-20.

**Clef Flash decides, the chat model writes.**

- Roasts: Clef Flash scores the submission first. Below 0.5 for "safe" it gets
  the deflection, and no roast is written. If the check fails, the roast model's
  own `safe` flag still applies.
- Verdicts: with no headlines since the prediction the status is `unverifiable`,
  no model asked. Otherwise Clef Flash chooses hit, miss or unverifiable, and
  its ruling counts at 0.5 probability or above. The chat model then writes the
  sentence for that status. Below 0.5, or if Clef Flash fails, the chat model
  decides, as before.

Guardrails: `max_tokens` on every call; AI Gateway caching; KV roast cache by
normalized input hash (duplicates cost zero); global cap 500 roasts/day; 5
roasts/hour per visitor.

**Neurons/day** (Workers AI free allocation: 10,000/day, shared by every project
on the account). Measured on 2026-12-22: picking the story ~100 neurons, a
prediction ~50; an issue is of the same order. A roast is ~400 tokens in and
~120 out, about 20 neurons. Clef Flash costs well under 1 neuron per call.

| Load           | Editorial | Roasts              | Total           | Free allocation |
| -------------- | --------- | ------------------- | --------------- | --------------- |
| 100 roasts/day | ≈ 300     | ~100 calls ≈ 2,000  | **~2,300/day**  | ~23%            |
| 500 roasts/day | ≈ 300     | ~500 calls ≈ 10,000 | **~10,300/day** | ~103%           |

Real-world duplicate submissions + gateway caching push roast cost below these
numbers.
