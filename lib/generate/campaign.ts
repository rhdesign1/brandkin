import type { AdFormat, GeneratedVariant } from "@/lib/generate/types";
import { designOf } from "@/lib/render/design";
import { canDraw, inLayout, layoutsFor, withLine } from "@/lib/render/edit";
import type { FamilyId } from "@/lib/render/families";

/*
 * A campaign set: one finished ad with its other headlines, in other layouts and sizes. Everything in it was already written,
 * checked and paid for, so nothing is made by a model.
 */

/** The most ads one set may add. */
export const MOST_ADS = 24;

export type CampaignPick = { headlines: string[]; layouts: FamilyId[] };
/** One headline in one layout. `own` is the ad the set starts from. */
export type CampaignAd = { key: string; headline: string; layout: FamilyId; own: boolean; variant: GeneratedVariant };

/** The headlines this ad may carry, its own first. */
export function headlinesOf(variant: GeneratedVariant): string[] {
  // A customer's words are not ours to swap for a headline.
  if (designOf(variant).family === "quote") return [variant.headline];
  return [...new Set([variant.headline, ...(variant.lines ?? [])].map((line) => line.trim()).filter(Boolean))];
}

const saying = (variant: GeneratedVariant, headline: string): GeneratedVariant => (headline === variant.headline.trim() ? variant : { ...variant, ...withLine(variant, headline) });

/** Layouts that can hold this ad with at least one of its headlines, the one it has first. */
export function campaignLayouts(variant: GeneratedVariant): FamilyId[] {
  const own = designOf(variant).family;
  const able = new Set(headlinesOf(variant).flatMap((headline) => layoutsFor(saying(variant, headline))));
  return [own, ...[...able].filter((layout) => layout !== own)];
}

/** Every chosen headline in every chosen layout that can hold it. */
export function campaignAds(variant: GeneratedVariant, pick: CampaignPick): CampaignAd[] {
  const own = designOf(variant).family;
  return pick.headlines.flatMap((headline) => {
    const said = saying(variant, headline);
    return pick.layouts.filter((layout) => canDraw(layout, said)).map((layout): CampaignAd => ({
      key: `${layout}:${headline}`,
      headline,
      layout,
      own: said === variant && layout === own,
      variant: { ...said, ...inLayout(said, layout) },
    }));
  }).slice(0, MOST_ADS + 1);
}

/** The ads as they are added: each with an id of its own and the sizes its text fits. */
export function finishedAds(ads: { ad: CampaignAd; formats: AdFormat[] }[], stamp: string): GeneratedVariant[] {
  return ads.flatMap(({ ad, formats }, index) => (ad.own || !formats.length ? [] : [{
    ...ad.variant,
    id: `campaign-${stamp}-${index + 1}`,
    logId: undefined,
    format: formats[0],
    formats: formats.length > 1 ? formats : undefined,
  }]));
}
