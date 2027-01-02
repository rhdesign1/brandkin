import { AsyncLocalStorage } from "node:async_hooks";

/** What the models behind a piece of work really cost, counted from the usage each answer reports. Server only. */

export type Spend = { usd: number; /** Models that answered but whose price is not known here. */ unpriced: string[] };

const running = new AsyncLocalStorage<Spend>();

/** Dollars per million tokens, in and out, from the providers' price lists on 24 December 2026. Claude's are in lib/claude.ts. */
const TOKENS: Record<string, [number, number]> = { "gpt-6.3-astra": [8, 40], "gemini-4-carbon": [4, 20], "gemini-4-neon": [3, 15] };
/** Dollars per picture, by size. */
const PICTURES: Record<string, Record<string, number>> = {
  "gemini-nano-banana-3": { "1K": 0.0336, "2K": 0.0504, "4K": 0.113 },
  "gemini-3-pro-image": { "1K": 0.134, "2K": 0.134, "4K": 0.24 },
};

/** Runs the work and says what it cost. */
export async function metered<T>(work: () => Promise<T>): Promise<{ value: T; spend: Spend }> {
  const outer = running.getStore();
  const spend: Spend = { usd: 0, unpriced: [] };
  const value = await running.run(spend, work);
  // A part measured on its own still counts into the whole it belongs to.
  if (outer) {
    outer.usd += spend.usd;
    for (const model of spend.unpriced) if (!outer.unpriced.includes(model)) outer.unpriced.push(model);
  }
  return { value, spend };
}

export function spent(model: string, usd: number | null | undefined): void {
  const spend = running.getStore();
  if (!spend) return;
  if (typeof usd === "number" && Number.isFinite(usd)) spend.usd += usd;
  else if (!spend.unpriced.includes(model)) spend.unpriced.push(model);
}

export function spentTokens(model: string, input: number | undefined, output: number | undefined): void {
  const price = TOKENS[model];
  spent(model, price && ((input ?? 0) * price[0] + (output ?? 0) * price[1]) / 1_000_000);
}

export const spentPicture = (model: string, size = ""): void => spent(model, PICTURES[model]?.[size]);
