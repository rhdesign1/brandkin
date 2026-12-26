import type { FamilyId } from "@/lib/render/families";

/*
 * What people did with their ads, turned into a lean for the next ones. A person's own likes, edits and exports always count
 * for that person. Those of others count only from runs their owner allowed for training, and at half the weight.
 */

export type Signal = { kind: string; variant: string; at: string; own: boolean; type: number | null; family: FamilyId | null; ref: string | null };

/** -1 (never again) to 1 (always this), by layout family, ad type and the library ad it followed. */
export type Taste = { families: Partial<Record<FamilyId, number>>; types: Record<number, number>; refs: Record<string, number>; signals: number };

/** An ad somebody exported or edited was good enough to use; one rewritten or disliked was not. Opening it says nothing. */
const WEIGHT: Record<string, number> = { liked: 3, exported: 3, more_like_this: 2, edited: 1, regenerated: -1, disliked: -4 };
const HALF_LIFE_DAYS = 90;
/** Doubt: one like alone moves a layout a little, several move it a lot. */
const PRIOR = 2;

export function tasteOf(signals: Signal[], now = Date.now()): Taste {
  const ads = new Map<string, { said: Set<string>; vote: { kind: string; at: string } | null; last: number; signal: Signal }>();
  for (const signal of signals) {
    if (!(signal.kind in WEIGHT)) continue;
    const ad = ads.get(signal.variant) ?? { said: new Set<string>(), vote: null, last: 0, signal };
    ad.last = Math.max(ad.last, Date.parse(signal.at) || 0);
    // Only the latest vote holds; exporting an ad twice is one export.
    if (signal.kind === "liked" || signal.kind === "disliked") {
      if (!ad.vote || signal.at > ad.vote.at) ad.vote = { kind: signal.kind, at: signal.at };
    } else ad.said.add(signal.kind);
    ads.set(signal.variant, ad);
  }
  const sums = { families: new Map<string, [number, number]>(), types: new Map<string, [number, number]>(), refs: new Map<string, [number, number]>() };
  for (const { said, vote, last, signal } of ads.values()) {
    const points = [...said, ...(vote ? [vote.kind] : [])].reduce((sum, kind) => sum + WEIGHT[kind], 0);
    const value = Math.max(-1, Math.min(1, points / 4));
    const weight = (signal.own ? 1 : 0.5) * 0.5 ** (Math.max(0, now - last) / 86_400_000 / HALF_LIFE_DAYS);
    const add = (into: Map<string, [number, number]>, key: string | number | null) => {
      if (key === null) return;
      const [sum, count] = into.get(String(key)) ?? [0, 0];
      into.set(String(key), [sum + value * weight, count + weight]);
    };
    add(sums.families, signal.family);
    add(sums.types, signal.type);
    add(sums.refs, signal.ref);
  }
  const settle = (from: Map<string, [number, number]>) => Object.fromEntries([...from].map(([key, [sum, count]]) => [key, sum / (count + PRIOR)]));
  return { families: settle(sums.families), types: settle(sums.types), refs: settle(sums.refs), signals: ads.size };
}

/** How far a library ad moves in the ranking. A type the person chose is chosen; then only the layout and the ad itself count. */
export function tasteBoost(taste: Taste | null | undefined, ad: { id: string; family: FamilyId; type: number | null }, typeChosen: boolean): number {
  if (!taste) return 0;
  return (taste.families[ad.family] ?? 0) * 5 + (taste.refs[ad.id] ?? 0) * 3 + (typeChosen || ad.type === null ? 0 : (taste.types[ad.type] ?? 0) * 3);
}
