import { apifyProvider } from "@/lib/radar/apify";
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
};

/** One ad from any provider, already in the radar's own terms. */
export type ProviderAd = {
  platform: "linkedin" | "meta" | "google";
  platformAdId: string;
  adLibraryUrl: string | null;
  advertiserName: string;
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
  configured(): boolean;
  /** Start fetching one competitor's ads. Returns at once; the run finishes on the provider's side. */
  start(target: RadarTarget, options: { maxAds: number; search?: RadarSearch }): Promise<ProviderRun>;
  /** Check a run and, once it has finished, return its ads. */
  collect(runId: string): Promise<ProviderResult>;
}

/** The provider in use. RADAR_PROVIDER picks another one once more than Apify exists. */
export function radarProvider(): RadarProvider {
  return apifyProvider();
}
