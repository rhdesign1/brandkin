import { askClaude, claudeModels, claudeReady, imageBlock } from "@/lib/claude";
import { metered } from "@/lib/generate/cost";
import { geminiJson, geminiPaused } from "@/lib/generate/providers";

/**
 * The work that needs judgement: planning what a set of ads says, choosing its headlines, checking a finished ad. Claude's
 * strongest model does it. When Claude cannot be reached, Google's strongest does, so no ad goes out unplanned and unjudged
 * only because one key is missing. The model that writes the copy never judges it.
 */

/** `reader` writes down how one library ad is built, when it is read at once rather than in a batch. */
export type JudgeRole = "planner" | "director" | "critic" | "reader";
export type JudgeAsk = {
  role: JudgeRole;
  system: string;
  text: string;
  /** JPEGs, in the order the rules name them. */
  images?: Buffer[];
  schema: Record<string, unknown>;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
};
export type Judged = { value: unknown; problem: string | null; usd: number; by: string };

const geminiReady = () => Boolean(process.env.GEMINI_API_KEY?.trim()) && !geminiPaused();

/** Who judges right now, for the pages that say what a run stands on. */
export const judgeName = (role: JudgeRole): string => (claudeReady() ? claudeModels()[role] : geminiReady() ? "gemini-4-carbon" : "none");
export const judgeReady = () => claudeReady() || geminiReady();

const LEVEL = { low: "LOW", medium: "MEDIUM", high: "HIGH" } as const;

export async function askJudge(ask: JudgeAsk, options: { timeoutMs: number }): Promise<Judged | null> {
  if (claudeReady()) {
    const model = claudeModels()[ask.role];
    const answer = await askClaude({ model, system: ask.system, content: [...(ask.images ?? []).map((image) => imageBlock(image)), { type: "text", text: ask.text }], schema: ask.schema, effort: ask.effort ?? "low", maxTokens: ask.maxTokens ?? 8000 }, options);
    return { ...answer, by: model };
  }
  if (!geminiReady()) return null;
  // Gemini takes no schema here, so the shape is part of what it is told, and the caller reads the answer strictly.
  const system = `${ask.system}\n\nAnswer with one JSON object and nothing else. It must match this JSON schema:\n${JSON.stringify(ask.schema)}`;
  const { value, spend } = await metered(() => geminiJson(system, ask.text, (ask.images ?? []).map((image) => ({ mime: "image/jpeg", data: image.toString("base64") })), { thinking: LEVEL[ask.effort ?? "low"], timeoutMs: options.timeoutMs, maxOutputTokens: ask.maxTokens ?? 8000 }));
  if (!value) return null;
  try {
    return { value: JSON.parse(value.text.slice(value.text.indexOf("{"), value.text.lastIndexOf("}") + 1)), problem: null, usd: spend.usd, by: value.model };
  } catch {
    return { value: null, problem: "The answer was not JSON", usd: spend.usd, by: value.model };
  }
}
