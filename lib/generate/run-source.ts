import type { AdLayout } from "@/lib/generate/layouts";
import type { GeneratedVariant } from "@/lib/generate/types";

/**
 * What an ad run starts from. Four ads need a type to be, or one to four ads to follow; without either the generator would
 * pick for the person, and every set would look like the last one.
 */

export const PICK_A_START = "Choose an ad type, or add an ad to build on. The new ads follow its layout.";

export type RunSource = {
  archetypeNo?: number | null;
  /** Ads to build on: library ids, `radar-<id>` for a competitor's ad. */
  from?: string[];
  /** How many uploaded ads had a layout that could be read. */
  uploads?: number;
};

export function hasSource({ archetypeNo, from, uploads }: RunSource): boolean {
  return archetypeNo != null || Boolean(from?.length) || Boolean(uploads);
}

/** The id a reference is asked for by: a competitor's ad carries its prefix. */
export function sourceId(ref: { id: string; href?: string }): string {
  return ref.href?.startsWith("/radar") && !ref.id.startsWith("radar-") ? `radar-${ref.id}` : ref.id;
}

/** What a run that changes finished ads takes over from them. */
export type RunChange = {
  archetypeNo?: number;
  from?: string[];
  /** The layout of each new ad, in order; one for all of them when there is one. */
  layouts?: AdLayout[];
  /** The headline whose message each new ad keeps; one for all of them when there is one. */
  messages?: string[];
  direction?: "bolder" | "stat";
};

type Made = Pick<GeneratedVariant, "archetypeNo" | "layout" | "basedOn" | "headline">;

/** New ads that change finished ones start from the same place: the same type, the same ads and the same layouts. */
export function sourceOf(ads: Made[]): RunChange {
  const [first] = ads;
  if (!first) return {};
  const from = ads.flatMap((ad) => ad.basedOn ? [sourceId(ad.basedOn)] : []);
  const layouts = ads.flatMap((ad) => ad.layout ? [ad.layout] : []);
  return {
    archetypeNo: first.archetypeNo,
    ...(from.length === ads.length ? { from: [...new Set(from)] } : {}),
    ...(layouts.length === ads.length ? { layouts } : {}),
  };
}

/** "More like 2", "bolder" and "try a stat", as what they ask of the next run. */
export function changeOf(ads: Made[], how: { kind: "like"; index: number } | { kind: "stat" } | { kind: "bolder" }): RunChange | null {
  if (!ads.length) return null;
  // A number is another kind of ad, so it does not follow the ads made before.
  if (how.kind === "stat") return { archetypeNo: 3, direction: "stat" };
  const picked = how.kind === "like" ? ads.slice(how.index - 1, how.index) : ads.slice(0, 4);
  if (!picked.length) return null;
  return { ...sourceOf(picked), messages: picked.map((ad) => ad.headline), ...(how.kind === "bolder" ? { direction: "bolder" as const } : {}) };
}
