import { askJudge, judgeReady } from "@/lib/generate/judge";
import { FAMILIES, type FamilyId } from "@/lib/render/families";

/**
 * Chooses the headline of each ad with the whole set in view. The copy model writes several for each ad and cannot see the
 * others; this looks at all of them side by side. Without an answer in time the set is chosen by plain rules.
 */

const SYSTEM = [
  "You are the creative director of a B2B ad campaign. Copywriters wrote several headlines for each ad of a set. Choose one headline for each ad.",
  "Choose the line a busy buyer in this market would stop at and understand at once: specific, true to the brand facts, in the buyer's own words, right for the ad's layout, and saying what the ad was planned to say. Pass over lines that are clever but vague, that could be about any product, that promise more than the facts do, or that are two short parallel sentences where a plain one would do.",
  "The set is seen side by side. The chosen lines must differ in what they say and in how they open.",
  "headline is the number of the line as listed, counted from 0. Answer for every ad, in the order given.",
].join("\n");

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ads"],
  properties: {
    ads: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["ad", "headline"], properties: { ad: { type: "integer" }, headline: { type: "integer" } } },
    },
  },
};

export type Shortlist = { family: FamilyId; type: string; headlines: string[]; /** What the ad was planned to say. */ angle?: string | null };

export function directorAsk(input: { brief: string; facts: string; ads: Shortlist[] }): string {
  return [
    input.facts,
    input.brief ? `Brief: ${input.brief}` : "",
    ...input.ads.map((ad, index) => [`Ad ${index} (${ad.type}; ${FAMILIES[ad.family].about}):`, ...(ad.angle ? [`  It should say: ${ad.angle}`] : []), ...ad.headlines.map((line, at) => `  ${at}. ${line}`)].join("\n")),
  ].filter(Boolean).join("\n\n");
}

/** One choice per ad, or null for an ad it gave no usable answer for. */
export function readChoice(value: unknown, ads: Shortlist[]): (number | null)[] {
  const rows = (value as { ads?: { ad?: unknown; headline?: unknown }[] } | null)?.ads ?? [];
  return ads.map((ad, index) => {
    const pick = rows.find((row) => row.ad === index)?.headline;
    return typeof pick === "number" && Number.isInteger(pick) && pick >= 0 && pick < ad.headlines.length ? pick : null;
  });
}

export async function chooseTogether(input: { brief: string; facts: string; ads: Shortlist[] }, timeoutMs: number): Promise<(number | null)[] | null> {
  if (!judgeReady() || timeoutMs < 3_000 || input.ads.every((ad) => ad.headlines.length < 2)) return null;
  const answer = await askJudge({ role: "director", system: SYSTEM, text: directorAsk(input), schema: SCHEMA, effort: "low", maxTokens: 8000 }, { timeoutMs }).catch((error) => {
    console.error("[director] no answer:", error instanceof Error ? error.message : error);
    return null;
  });
  if (answer?.problem) console.error("[director]", answer.problem);
  return answer?.value ? readChoice(answer.value, input.ads) : null;
}
