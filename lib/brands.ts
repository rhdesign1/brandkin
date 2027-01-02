import { stageOf } from "@/lib/company-stage";
import type { Ad } from "@/lib/types";

/** One company under two advertiser names. */
const ALIASES: Record<string, string> = {
  "temso ai": "Temso",
  "fathom.ai": "Fathom",
  tryprofound: "Profound",
  "payfit france": "Payfit",
};

/**
 * The name a company goes by. An advertiser's page name often carries a tagline ("Otter.ai - AI Meeting Agent",
 * "Zeely: AI Marketing Agent"); the brand is what stands before it.
 */
export function brandName(company: string): string {
  const full = company.trim();
  const short = full.split(/\s+[-–—]\s+|:\s+/)[0].trim() || full;
  return ALIASES[short.toLowerCase()] ?? short;
}

/** The file name of a brand's tile in public/brand-logos. */
export function brandSlug(name: string): string {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "brand";
}

/** Whether two advertiser names are one brand. */
export function sameBrand(a: string, b: string): boolean {
  return brandName(a).toLowerCase() === brandName(b).toLowerCase();
}

export type BrandSample = { id: string; storageKey: string };

export type Brand = {
  /** Also what the library's company filter is given to show this brand's ads: it matches every advertiser name of the brand. */
  name: string;
  count: number;
  /** The industry most of its ads are tagged with, as a facet code. */
  industry: string | null;
  stage: string | null;
  /** A few of its ads to show beside it: pictures first, the best rated first. */
  samples: BrandSample[];
};

function commonest(values: (string | null | undefined)[]): string | null {
  const counts = new Map<string, number>();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  let best: string | null = null;
  for (const [value, n] of counts) if (best === null || n > (counts.get(best) ?? 0)) best = value;
  return best;
}

/** The most ads a brand is shown with beside its name. */
export const MAX_SAMPLES = 8;

/** The library's ads by brand, A to Z. */
export function libraryBrands(ads: Ad[], samples = MAX_SAMPLES): Brand[] {
  const groups = new Map<string, { name: string; ads: Ad[] }>();
  for (const ad of ads) {
    if (!ad.company?.trim()) continue;
    const name = brandName(ad.company);
    const key = name.toLowerCase();
    const group = groups.get(key);
    if (group) group.ads.push(ad);
    else groups.set(key, { name, ads: [ad] });
  }
  return [...groups.values()]
    .map(({ name, ads: own }) => {
      const shown = own
        .filter((ad) => ad.storageKey && ad.mediaAvailable !== false && ad.mediaType !== "video")
        .sort((a, b) => (b.qualityScore ?? 0) - (a.qualityScore ?? 0) || a.id.localeCompare(b.id))
        .slice(0, samples)
        .map((ad) => ({ id: ad.id, storageKey: ad.storageKey as string }));
      return {
        name,
        count: own.length,
        industry: commonest(own.map((ad) => ad.industryCode)),
        stage: commonest(own.map((ad) => ad.advertiserStage)) ?? stageOf(own[0].company) ?? stageOf(name),
        samples: shown,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}

/** The brands with the most ads, for the strip over the library. */
export function topBrands(brands: Brand[], limit = 12): Brand[] {
  return [...brands].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "en", { sensitivity: "base" })).slice(0, limit);
}
