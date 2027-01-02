import { apifyProvider } from "@/lib/radar/apify";
import { metaProvider } from "@/lib/radar/meta";
import type { RadarFormat } from "@/lib/radar/types";

/**
 * Where competitors' ads come from. The radar talks to one provider through this interface, so the
 * source (an Apify actor today) can be swapped without touching the page, the tables or Remix.
 * A provider never runs while a page loads: a sync starts a run, and a later request collects it.
 */

export type RadarTarget = {
  name: string;
  /** linkedin.com/company/<slug>: the exact way to find a company in the LinkedIn Ad Library. */
  linkedinSlug: string | null;
  domain: string | null;
  /** The company's Facebook page id, learned from its first Meta read. */
  metaPageId?: string | null;
};

/** One ad from any provider, already in the radar's own terms. */
export type ProviderAd = {
  platform: "linkedin" | "meta" | "google";
  platformAdId: string;
  adLibraryUrl: string | null;
  advertiserName: string;
  /** The advertiser's id on the platform, when it has one (a Facebook page id). */
  advertiserId?: string | null;
  advertiserUrl: string | null;
  payerName: string | null;
  format: RadarFormat;
  headline: string | null;
  introText: string | null;
  cta: string | null;
  mediaType: "image" | "video" | "carousel" | null;
  imageUrl: string | null;
  videoUrl: string | null;
  firstSeen: string | null;
  lastSeen: string | null;
  runDays: number | null;
  isActive: boolean | null;
  impressions: string | null;
  impressionsByCountry: { country: string; share: string }[] | null;
  targeting: unknown;
  hasDetails: boolean;
  raw: Record<string, unknown>;
};

export type ProviderRun = { runId: string };

/** advertiser: the company's own page in the Ad Library; keyword: a word search, kept to the company's ads. */
export type RadarSearch = "advertiser" | "keyword";

export type ProviderResult =
  | { status: "running" }
  | { status: "ok"; ads: ProviderAd[]; costUsd: number | null }
  | { status: "error"; error: string };

export interface RadarProvider {
  /** Stored with every sync run, e.g. "apify:alexmorain/linkedin-ad-library-scraper". */
  readonly id: string;
  /** The ad platform it reads. */
  readonly platform: "linkedin" | "meta";
  configured(): boolean;
  /** Start fetching one competitor's ads. Returns at once; the run finishes on the provider's side. */
  start(target: RadarTarget, options: { maxAds: number; search?: RadarSearch }): Promise<ProviderRun>;
  /** Check a run and, once it has finished, return its ads. */
  collect(runId: string): Promise<ProviderResult>;
}

/** The LinkedIn provider; its configured() also says whether reading ads is switched on at all. */
export function radarProvider(): RadarProvider {
  return apifyProvider();
}

/** Every source a competitor's ads are read from: LinkedIn and Meta. */
export function radarProviders(): RadarProvider[] {
  return [apifyProvider(), metaProvider()];
}

/** The provider that started a stored run. Runs from an actor no longer in use fall back to LinkedIn's. */
export function providerById(id: string): RadarProvider {
  return radarProviders().find((item) => item.id === id) ?? (id.includes("facebook") ? metaProvider() : apifyProvider());
}
