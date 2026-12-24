import Anthropic from "@anthropic-ai/sdk";

/** Claude, for the work that needs eyes or judgement: reading ads, choosing copy, checking finished ads. Server only. */

export const claudeModels = (env: Record<string, string | undefined> = process.env) => ({
  /** Reads every library ad once. */
  reader: env.BLUEPRINT_MODEL || "claude-sonnet-5-6",
  /** Reads a sample again, to see where the two disagree. */
  secondReader: env.BLUEPRINT_SECOND_MODEL || "claude-opus-5-6",
  /** Chooses the headlines of a set. */
  director: env.DIRECTOR_MODEL || "claude-opus-5-6",
  /** Looks at the finished ad beside the one it follows. */
  critic: env.CRITIC_MODEL || "claude-sonnet-5-6",
});

/** Dollars per million tokens, in and out. A batch costs half. */
const PRICES: [string, number, number][] = [["opus", 4, 20], ["sonnet", 2, 10], ["haiku", 0.1, 0.5]];

export function claudeCost(model: string, tokens: { input: number; output: number }, batch = false): number {
  const [, input, output] = PRICES.find(([name]) => model.includes(name)) ?? PRICES[0];
  return ((tokens.input * input + tokens.output * output) / 1_000_000) * (batch ? 0.5 : 1);
}

export const claudeReady = () => Boolean(process.env.ANTHROPIC_API_KEY);

let made: Anthropic | null = null;

export function claude(): Anthropic {
  const workspace = process.env.ANTHROPIC_WORKSPACE_ID;
  made ??= new Anthropic({ maxRetries: 2, ...(workspace ? { defaultHeaders: { "anthropic-workspace-id": workspace } } : {}) });
  return made;
}

export type ClaudeAsk = {
  model: string;
  system: string;
  content: Anthropic.MessageParam["content"];
  schema: Record<string, unknown>;
  effort?: "low" | "medium" | "high";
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

export async function askClaude(ask: ClaudeAsk, options: { timeoutMs?: number } = {}): Promise<{ value: unknown; problem: string | null; usd: number }> {
  const message = await claude().messages.create(claudeParams(ask), { timeout: options.timeoutMs ?? 30_000, maxRetries: 1 });
  const usage = message.usage;
  const input = usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  return { ...claudeAnswer(message), usd: claudeCost(ask.model, { input, output: usage.output_tokens }) };
}

export function imageBlock(bytes: Buffer, type: "image/jpeg" | "image/png" = "image/jpeg"): Anthropic.ImageBlockParam {
  return { type: "image", source: { type: "base64", media_type: type, data: bytes.toString("base64") } };
}
