import type { RadarAd, RadarStructure } from "@/lib/radar/types";

/**
 * What the competitors a person watches do with one type of ad: how they open, how they lay it out, in what colour, and which
 * have run the longest. Codes only. How long an ad runs hints that it works; ad libraries publish no proof of it.
 */

export const LEANS = ["follow", "counter"] as const;
/** Fit in with the category, or stand out from it. */
export type Lean = (typeof LEANS)[number];

export type Share = { code: string; label: string; count: number; share: number };
export type Category = {
  ads: number;
  competitors: number;
  hooks: Share[];
  layouts: Share[];
  colours: Share[];
  longest: { id: string; company: string; thumb: string; href: string; days: number }[];
  /** One way of opening or laying out an ad that so many use that another one would not be noticed. */
  crowded: (Share & { kind: "hook" | "layout" }) | null;
};

/** Fewer ads than this say nothing about a category. */
export const ENOUGH = 5;
const CROWDED = { ads: 20, competitors: 2, share: 0.4 };

/** "Most open with …" */
export const HOOK_WORDS: Record<string, string> = {
  stat_number: "a number", question: "a question", contrarian_claim: "a claim that goes against habit", named_competitor: "a competitor's name", abm_name_drop: "the name of a company they want to reach",
  persona_callout: "who it is for", pun_wordplay: "wordplay", before_after: "a before and after", pain_cost: "a pain and its cost", promise_outcome: "a promised result", customer_quote: "a customer's words",
  social_proof_brag: "who already uses it", announcement_news: "news", event_invite: "an invitation", curiosity_gap: "a teaser", imperative_command: "a command", pop_culture_parody: "a pop culture joke",
  feature_statement: "a feature", offer_scarcity: "a limited offer", list_enumeration: "a list", contrast_pair: "two opposites", no_hook_brand_only: "the brand alone",
};
/** "Most use …" */
export const LAYOUT_WORDS: Record<string, string> = {
  centered_headline: "a centred headline", left_text_block: "text set on the left", split_text_visual: "text beside a picture", full_bleed_photo: "one photo edge to edge", floating_card: "a card over a picture",
  centered_lockup: "centred logos", ui_fullbleed_crop: "a product close-up", modular_grid: "a grid of tiles", card_stack_list: "a stack of cards", chat_thread: "a chat", document_cover: "a cover", steps_timeline: "a row of steps",
  native_post_mimic: "the look of a post", comparison_columns: "two columns", poster_type: "very large type", device_frame: "a screen in a device", portrait_row: "a row of portraits", video_frame_other: "a video still",
};

function shares(values: (string | null | undefined)[], total: number, words: (code: string) => string | undefined): Share[] {
  const counts = new Map<string, number>();
  for (const value of values) if (value && words(value)) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([code, count]) => ({ code, label: words(code) ?? code, count, share: count / total })).sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
}

export type ReadAd = RadarAd & { structure: RadarStructure | null };

export function categoryOf(ads: ReadAd[], type: number, thumbOf: (key: string) => string = (key) => key): Category | null {
  const same = ads.filter((ad) => ad.mediaType !== "video" && ad.structure?.archetypeNo === type);
  if (same.length < ENOUGH) return null;
  const hooks = shares(same.map((ad) => ad.structure?.hookType), same.length, (code) => HOOK_WORDS[code]);
  const layouts = shares(same.map((ad) => ad.structure?.layout), same.length, (code) => LAYOUT_WORDS[code]);
  const competitors = new Set(same.map((ad) => ad.competitorId)).size;
  const [most] = [...hooks.slice(0, 1).map((item) => ({ ...item, kind: "hook" as const })), ...layouts.slice(0, 1).map((item) => ({ ...item, kind: "layout" as const }))].sort((a, b) => b.share - a.share);
  return {
    ads: same.length,
    competitors,
    hooks: hooks.slice(0, 3),
    layouts: layouts.slice(0, 3),
    colours: shares(same.map((ad) => ad.structure?.colour), same.length, (code) => code).slice(0, 3),
    longest: same
      .flatMap((ad) => (ad.runDays && ad.storageKey ? [{ id: ad.id, company: ad.company, thumb: thumbOf(ad.storageKey), href: `/radar?ad=${encodeURIComponent(ad.id)}`, days: ad.runDays }] : []))
      .sort((a, b) => b.days - a.days)
      .slice(0, 4),
    crowded: most && same.length >= CROWDED.ads && competitors >= CROWDED.competitors && most.share >= CROWDED.share ? most : null,
  };
}

/** A habit is worth naming once a quarter of the ads share it. */
const COMMON = 0.25;
const common = (items: Share[]) => (items[0] && items[0].share >= COMMON ? items[0] : null);

/** What leaning on the category, or away from it, asks of a run. */
export type Tilt = { lean: Lean; hook: string | null; layout: string | null; /** The colour to keep off, when standing out. */ colour: string | null; /** For the copy model. */ line: string };

export function tiltOf(category: Category | null, lean: Lean | null): Tilt | null {
  if (!category || !lean) return null;
  const [hook, layout, colour] = [common(category.hooks), common(category.layouts), common(category.colours)];
  if (!hook && !layout && !colour) return null;
  return {
    lean,
    hook: hook?.code ?? null,
    layout: layout?.code ?? null,
    colour: lean === "counter" ? colour?.code ?? null : null,
    line: !hook ? "" : lean === "follow"
      ? `Buyers in this market are used to ads that open with ${hook.label}. Open that way too, where the brand's facts allow it.`
      : `Most ads in this market open with ${hook.label}. Do not open that way: take another angle, so the ad stands out.`,
  };
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

/** The category in one or two sentences, for the person. */
export function categoryText(category: Category): string {
  const [hook, layout, colour] = [common(category.hooks), common(category.layouts), common(category.colours)];
  const parts = [hook ? `${percent(hook.share)} open with ${hook.label}` : "", layout ? `${percent(layout.share)} use ${layout.label}` : "", colour ? `${percent(colour.share)} are mostly ${colour.label}` : ""].filter(Boolean);
  const many = `${category.ads} ads of this type by ${category.competitors === 1 ? "one competitor" : `${category.competitors} competitors`} in your Radar.`;
  if (!parts.length) return `${many} They have no common way of doing it.`;
  const said = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return `${many} ${said}.`;
}
