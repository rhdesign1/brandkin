import type { Blueprint } from "@/lib/blueprint/shape";

/** Competition Radar shapes shared by the server and the page. Competitors' ads live apart from the curated library. */

export type RadarFormat = "single_image" | "video" | "carousel" | "document" | "text" | "other";

export const RADAR_FORMATS: { id: RadarFormat; label: string }[] = [
  { id: "single_image", label: "Image" },
  { id: "video", label: "Video" },
  { id: "carousel", label: "Carousel" },
  { id: "document", label: "Document" },
  { id: "text", label: "Text" },
  { id: "other", label: "Other" },
];

export function formatLabel(format: string): string {
  return RADAR_FORMATS.find((item) => item.id === format)?.label ?? "Other";
}

export type SyncStatus = "idle" | "syncing" | "ok" | "error";

/** One competitor the person watches, with what the radar holds for it. */
export type RadarCompetitor = {
  id: string;
  name: string;
  domain: string | null;
  linkedinSlug: string | null;
  origin: "brand_kit" | "manual";
  adCount: number;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
};

/** One competitor ad as the page shows it. */
export type RadarAd = {
  id: string;
  competitorId: string;
  company: string;
  platform: "linkedin" | "meta" | "google";
  platformAdId: string;
  adLibraryUrl: string | null;
  format: RadarFormat;
  headline: string | null;
  introText: string | null;
  cta: string | null;
  mediaType: "image" | "video" | "carousel" | null;
  /** Original provider URL; may have expired. Prefer storageKey. */
  mediaUrl: string | null;
  storageKey: string | null;
  width: number | null;
  height: number | null;
  firstSeen: string | null;
  lastSeen: string | null;
  runDays: number | null;
  isActive: boolean | null;
  impressions: string | null;
  impressionsByCountry: { country: string; share: string }[];
  targeting: string[];
  payer: string | null;
  fetchedAt: string;
};

/** A competitor the brand kit names that the person does not watch yet. */
export type RadarSuggestion = { name: string; domain: string | null; reason: string };

/** Structure read from a radar ad for Remix. No wording, numbers, brand or image. */
export type RadarStructure = {
  archetypeNo: number | null;
  hookType: string | null;
  layout: string | null;
  textDensity: string | null;
  ctaType: string | null;
  visualDescription: string | null;
  /** How it is built, read from its picture once. Codes, boxes and roles only. */
  blueprint?: Blueprint | null;
  /** The colour it is remembered by, as a word (lib/radar/colour.ts). */
  colour?: string | null;
};

/** How many competitors each plan may watch. Trial sees the radar with a few, a plan opens the rest. */
export function competitorLimit(plan: "trial" | "pro" | "admin"): number {
  if (plan === "admin") return 12;
  if (plan === "pro") return 10;
  return 3;
}
