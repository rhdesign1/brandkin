/** What the ratings of one version say. Pure, so it can be tested. */

export const RATINGS = ["as_is", "edits", "no"] as const;
export type Rating = (typeof RATINGS)[number];
export type Arm = "plain" | "checked" | "both";

export type Rated = {
  briefId: string;
  slot: number;
  arm: Arm;
  held: boolean;
  rating: Rating | null;
  usdMade: number;
  usdCheck: number;
  msMade: number;
  msCheck: number;
};

export type Result = {
  /** Ads a person would have seen. */
  shown: number;
  /** Ads the check kept back. */
  held: number;
  rated: number;
  asIs: number;
  edits: number;
  no: number;
  /** Where the share of usable ads most likely lies, from so few ads, in percent. */
  range: [number, number];
  /** Per ad shown, everything that was made for it included. */
  usd: number;
  ms: number;
};

/** Wilson's 95 % interval: what a share seen in a few ads says about all of them. */
export function likely(hits: number, of: number): [number, number] {
  if (!of) return [0, 100];
  const z = 1.96, share = hits / of, grow = 1 + (z * z) / of;
  const middle = (share + (z * z) / (2 * of)) / grow;
  const half = (z / grow) * Math.sqrt((share * (1 - share)) / of + (z * z) / (4 * of * of));
  return [Math.max(0, Math.round((middle - half) * 100)), Math.min(100, Math.round((middle + half) * 100))];
}

function middle(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const at = Math.floor(sorted.length / 2);
  return sorted.length ? (sorted.length % 2 ? sorted[at] : (sorted[at - 1] + sorted[at]) / 2) : 0;
}

/** One version as it writes ads (`plain`), or as people get them, after the check (`checked`). */
export function resultOf(ads: Rated[], view: "plain" | "checked"): Result {
  const seen = ads.filter((ad) => (ad.arm === view || ad.arm === "both"));
  const slots = [...new Map(ads.map((ad) => [`${ad.briefId}:${ad.slot}`, ad])).values()];
  const count = (rating: Rating) => seen.filter((ad) => ad.rating === rating).length;
  const [asIs, edits, no] = RATINGS.map(count);
  const rated = asIs + edits + no;
  const checked = view === "checked";
  const usd = slots.reduce((sum, ad) => sum + ad.usdMade + (checked ? ad.usdCheck : 0), 0);
  return {
    shown: seen.length,
    held: checked ? slots.length - seen.length : 0,
    rated, asIs, edits, no,
    range: likely(asIs + edits, rated),
    usd: seen.length ? usd / seen.length : 0,
    ms: middle(slots.map((ad) => ad.msMade + (checked ? ad.msCheck : 0))),
  };
}

/** Whether two shares of usable ads differ by more than chance would explain. */
export function apart(a: Result, b: Result): boolean {
  if (!a.rated || !b.rated) return false;
  const one = (a.asIs + a.edits) / a.rated, two = (b.asIs + b.edits) / b.rated;
  const all = (a.asIs + a.edits + b.asIs + b.edits) / (a.rated + b.rated);
  const spread = Math.sqrt(all * (1 - all) * (1 / a.rated + 1 / b.rated));
  return spread > 0 && Math.abs(one - two) / spread > 1.96;
}

/** A place in the queue that depends only on the ad, so the order is mixed but the same on every visit. */
export function shuffleKey(id: string): number {
  let state = 2166136261;
  for (let i = 0; i < id.length; i += 1) state = Math.imul(state ^ id.charCodeAt(i), 16777619) >>> 0;
  return Math.imul(state ^ (state >>> 15), 2246822507) >>> 0;
}
