import Anthropic from "@anthropic-ai/sdk";
import { claudeCost } from "@/lib/claude-price";
import { spent } from "@/lib/generate/cost";
import { modelChoice } from "@/lib/generate/models";

export { claudeCost };

/** Claude, for the work that needs eyes or judgement: reading ads, choosing copy, checking finished ads. Server only. */

/** The strongest model does the judging: reading how an ad is built, choosing what a set says, deciding what may be shown. */
const BEST = "claude-fable-5-2";

export const claudeModels = (env: Record<string, string | undefined> = process.env) => ({
  /** Reads every library ad once. Everything later builds on this reading. */
  reader: env.BLUEPRINT_MODEL || BEST,
  /** Reads a sample again, to see where the two disagree and whether the cheaper model would do. */
  secondReader: env.BLUEPRINT_SECOND_MODEL || "claude-sonnet-5-6",
  /** Reads competitors' new ads at every sync, so it is the cheaper one. */
  radarReader: env.RADAR_READER_MODEL || "claude-sonnet-5-6",
  /** Decides what each ad of a set says before it is written. */
  planner: env.PLANNER_MODEL || BEST,
  /** Chooses the headlines of a set. */
  director: modelChoice().director || env.DIRECTOR_MODEL || BEST,
  /** Looks at the finished ad beside the one it follows. */
  critic: modelChoice().critic || env.CRITIC_MODEL || BEST,
});

const claudeKey = () => process.env.ANTHROPIC_API_KEY?.trim() || null;

export const claudeReady = () => Boolean(claudeKey());

let made: Anthropic | null = null;

export function claude(): Anthropic {
  const workspace = process.env.ANTHROPIC_WORKSPACE_ID;
  // The key is handed over here. Left to find it alone, the client found none on the server and no request was ever sent.
  made ??= new Anthropic({ apiKey: claudeKey(), maxRetries: 2, ...(workspace ? { defaultHeaders: { "anthropic-workspace-id": workspace } } : {}) });
  return made;
}

export type ClaudeAsk = {
  model: string;
  system: string;
  content: Anthropic.MessageParam["content"];
  schema: Record<string, unknown>;
  effort?: "low" | "medium" | "high" | "xhigh";
  maxTokens?: number;
};

/** One request that must answer in the given schema. The rules are cached, since they are the same for every ad. */
export function claudeParams(ask: ClaudeAsk): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model: ask.model,
    max_tokens: ask.maxTokens ?? 8000,
    system: [{ type: "text", text: ask.system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: ask.content }],
    output_config: { effort: ask.effort ?? "medium", format: { type: "json_schema", schema: ask.schema } },
  };
}

/** The answer as an object, or why there is none. A refusal and a cut-off answer come back as success, so both are looked for. */
export function claudeAnswer(message: Pick<Anthropic.Message, "content" | "stop_reason">): { value: unknown; problem: string | null } {
  if (message.stop_reason !== "end_turn") return { value: null, problem: `Stopped: ${message.stop_reason}` };
  const text = message.content.flatMap((block) => (block.type === "text" ? block.text : [])).pop();
  try {
    return { value: JSON.parse(text ?? ""), problem: null };
  } catch {
    return { value: null, problem: "The answer was not JSON" };
  }
}

type Answered = Pick<Anthropic.Message, "content" | "stop_reason" | "usage">;

/**
 * Fable can decline a request it takes for something else. With a fallback the same call is then answered by another model,
 * so an ad is not left unjudged. A server that does not know the option gets the plain request.
 */
async function send(ask: ClaudeAsk, options: { timeout: number; maxRetries: number }): Promise<Answered> {
  const params = claudeParams(ask);
  if (!ask.model.includes("fable")) return claude().messages.create(params, options);
  try {
    const message = await claude().beta.messages.create({ ...(params as unknown as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming), betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }, options);
    return message as unknown as Answered;
  } catch (error) {
    if (!(error instanceof Anthropic.BadRequestError)) throw error;
    console.error("[claude] the fallback option was refused, asking without it:", error.message.slice(0, 200));
    return claude().messages.create(params, options);
  }
}

export async function askClaude(ask: ClaudeAsk, options: { timeoutMs?: number } = {}): Promise<{ value: unknown; problem: string | null; usd: number }> {
  const message = await send(ask, { timeout: options.timeoutMs ?? 30_000, maxRetries: 1 });
  const usage = message.usage;
  const input = usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const usd = claudeCost(ask.model, { input, output: usage.output_tokens });
  spent(ask.model, usd);
  return { ...claudeAnswer(message), usd };
}

export function imageBlock(bytes: Buffer, type: "image/jpeg" | "image/png" = "image/jpeg"): Anthropic.ImageBlockParam {
  return { type: "image", source: { type: "base64", media_type: type, data: bytes.toString("base64") } };
}
