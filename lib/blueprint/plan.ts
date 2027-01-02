import type { BlueprintRow } from "@/lib/blueprint/store";
import type { Ad } from "@/lib/types";

/** Which ads to read next, which to look at by hand, and what reading costs. No network here, so all of it is tested. */

/** A reading that failed is tried once more, not for ever. */
const MAX_ATTEMPTS = 2;

/** Ads that count as references: in the library, not turned down, a still picture we hold. */
export function readable(ads: Ad[]): Ad[] {
  return ads.filter((ad) => ad.reviewStatus !== "rejected" && ad.format !== "video" && ad.storageKey && ad.mediaAvailable);
}

type Known = Map<string, Pick<BlueprintRow, "status" | "attempts">>;

export function toRead(ads: Ad[], known: Known, waiting: Set<string>): Ad[] {
  return readable(ads).filter((ad) => {
    if (waiting.has(ad.id)) return false;
    const row = known.get(ad.id);
    return !row || (row.status === "failed" && row.attempts < MAX_ATTEMPTS);
  });
}

const spread = (id: string) => {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
};

/**
 * A sample over all ad types: each gets its share, at least three, and the hand-picked ads of a type come first.
 * The same library gives the same sample, so a review can go on another day.
 */
export function sampleAds(ads: Ad[], count: number): Ad[] {
  const byType = new Map<number, Ad[]>();
  for (const ad of ads) if (ad.archetypeNo) byType.set(ad.archetypeNo, [...(byType.get(ad.archetypeNo) ?? []), ad]);
  for (const group of byType.values()) group.sort((a, b) => Number(b.reviewStatus === "curated") - Number(a.reviewStatus === "curated") || spread(a.id) - spread(b.id));
  const total = [...byType.values()].reduce((sum, group) => sum + group.length, 0) || 1;
  const least = Math.min(3, Math.floor(count / Math.max(1, byType.size)));
  const wanted = new Map([...byType].map(([type, group]) => [type, Math.min(group.length, Math.max(least, Math.floor((count * group.length) / total)))]));
  const picked: Ad[] = [];
  // Turn by turn, so a short sample still touches every type.
  for (let turn = 0; picked.length < count; turn += 1) {
    const round = [...byType].sort(([a], [b]) => a - b).flatMap(([type, group]) => (turn < (wanted.get(type) ?? 0) ? group[turn] : []));
    if (!round.length) break;
    picked.push(...round.slice(0, count - picked.length));
  }
  for (const ad of [...byType.values()].flat().sort((a, b) => spread(a.id) - spread(b.id))) {
    if (picked.length >= Math.min(count, total)) break;
    if (!picked.includes(ad)) picked.push(ad);
  }
  return picked;
}

/** Tokens of one reading: the rules and the schema, the picture, and an answer of a dozen zones with the thinking before it. */
const RULES_TOKENS = 4200;
const PICTURE_TOKENS = 1100;
const ANSWER_TOKENS = 2900;

export function readingTokens(count: number): { input: number; output: number } {
  return { input: count * (RULES_TOKENS + PICTURE_TOKENS), output: count * ANSWER_TOKENS };
}
