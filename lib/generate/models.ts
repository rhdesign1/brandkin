import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Which model does which job for one piece of work, where it differs from the defaults. The evaluation uses it to compare
 * models on the same briefs without a new deploy. Server only.
 */
export type ModelChoice = {
  /** Who writes the copy first. */
  copy?: "openai" | "gemini" | "anthropic";
  /** The Claude model that writes, when Claude writes first. */
  copyModel?: string;
  /** How long the copy model thinks. */
  copyEffort?: "LOW" | "MEDIUM" | "HIGH";
  director?: string;
  critic?: string;
  criticEffort?: "low" | "medium" | "high";
  /** A Gemini picture model, or "higgsfield". */
  picture?: string;
  pictureSize?: "1K" | "2K" | "4K";
};

const CLAUDE = ["claude-fable-5-2", "claude-opus-5-6", "claude-sonnet-5-6"];
const ALLOWED: { [K in keyof ModelChoice]-?: readonly string[] } = {
  copy: ["openai", "gemini", "anthropic"],
  copyModel: CLAUDE,
  copyEffort: ["LOW", "MEDIUM", "HIGH"],
  director: CLAUDE,
  critic: CLAUDE,
  criticEffort: ["low", "medium", "high"],
  picture: ["gemini-nano-banana-3", "gemini-3-pro-image", "higgsfield"],
  pictureSize: ["1K", "2K", "4K"],
};

/** Only names from the lists above: what comes from a request never reaches a model's address unchecked. */
export function readChoice(value: unknown): ModelChoice {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const out: Record<string, string> = {};
  for (const [key, allowed] of Object.entries(ALLOWED)) {
    const given = raw[key];
    if (typeof given === "string" && allowed.includes(given)) out[key] = given;
  }
  return out as ModelChoice;
}

const chosen = new AsyncLocalStorage<ModelChoice>();

export const withModels = <T>(choice: ModelChoice, work: () => Promise<T>): Promise<T> => chosen.run(choice, work);
export const modelChoice = (): ModelChoice => chosen.getStore() ?? {};
