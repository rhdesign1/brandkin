import type { ProviderAd, ProviderResult, RadarProvider, RadarTarget } from "@/lib/radar/provider";
import type { RadarFormat } from "@/lib/radar/types";

/**
 * LinkedIn Ad Library through an Apify actor. APIFY_TOKEN stays on the server.
 * RADAR_APIFY_ACTOR swaps the actor (owner/name); its output must keep the default actor's fields
 * or this mapping needs a sibling.
 */
export const DEFAULT_ACTOR = "alexmorain/linkedin-ad-library-scraper";
const API = "https://api.apify.com/v2";
/** Detail mode reads about one ad every three seconds; leave slack for LinkedIn's rate limit. */
const RUN_TIMEOUT_S = 600;

export function apifyToken(): string {
  return process.env.APIFY_TOKEN?.trim() || "";
}

export function actorName(): string {
  const value = process.env.RADAR_APIFY_ACTOR?.trim();
  return value && /^[\w.-]+\/[\w.-]+$/.test(value) ? value : DEFAULT_ACTOR;
}

export async function apify<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    cache: "no-store",
    headers: { Authorization: `Bearer ${apifyToken()}`, "Content-Type": "application/json", ...(init.headers || {}) },
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 300);
    throw new Error(`Apify answered ${response.status}${detail ? `: ${detail}` : ""}`);
  }
  return (await response.json()) as T;
}

/** The slug from a LinkedIn company URL, or the value itself when it already is one. */
export function linkedinSlug(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  if (!text) return null;
  const match = text.match(/linkedin\.com\/(?:company|showcase)\/([^/?#\s]+)/i);
  const slug = match ? match[1] : /^[\w.-]+$/.test(text) && !text.includes(".") ? text : null;
  return slug ? decodeURIComponent(slug).toLowerCase().slice(0, 120) : null;
}

/** What the actor searches for: the company slug when known, else the name. */
export function searchTerm(target: RadarTarget): string {
  return target.linkedinSlug || target.name;
}

export function mapFormat(value: unknown): RadarFormat {
  const text = String(value ?? "").toLowerCase();
  if (text.includes("carousel")) return "carousel";
  if (text.includes("video")) return "video";
  if (text.includes("document")) return "document";
  if (text.includes("image")) return "single_image";
  if (text.includes("text") || text.includes("message") || text.includes("conversation") || text.includes("spotlight")) return "text";
  return "other";
}

const MONTHS: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };

/** "Apr 23, 2026" or an ISO date, as yyyy-mm-dd. */
export function isoDate(value: unknown): string | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const shown = text.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (shown && MONTHS[shown[1].toLowerCase()]) return `${shown[3]}-${MONTHS[shown[1].toLowerCase()]}-${shown[2].padStart(2, "0")}`;
  return null;
}

export function str(value: unknown, max = 4000): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text ? text.slice(0, max) : null;
}

function firstString(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  for (const item of value) {
    if (typeof item === "string" && /^https?:\/\//.test(item)) return item;
    if (item && typeof item === "object" && typeof (item as { image_url?: unknown }).image_url === "string") return (item as { image_url: string }).image_url;
  }
  return null;
}

/** One dataset item from the actor, in the radar's terms. Items without an ad id are dropped. */
export function normalizeItem(item: Record<string, unknown>): ProviderAd | null {
  const adId = str(item.ad_id, 64) || (str(item.detail_url, 400)?.match(/detail\/(\d+)/)?.[1] ?? null);
  if (!adId) return null;
  const format = mapFormat(item.format);
  const videoUrl = firstString(item.video_urls);
  const imageUrl = firstString(item.image_urls) || firstString(item.carousel_images);
  const mediaType = format === "carousel" ? "carousel" : format === "video" || (videoUrl && !imageUrl) ? "video" : imageUrl ? "image" : null;
  const byCountry = Array.isArray(item.impressions_by_country)
    ? (item.impressions_by_country as unknown[]).flatMap((row) => {
      if (!row || typeof row !== "object") return [];
      const country = str((row as { country?: unknown }).country, 60);
      const share = str((row as { share?: unknown }).share, 20);
      return country && share ? [{ country, share }] : [];
    }).slice(0, 12)
    : null;
  const days = typeof item.days_running === "number" && Number.isFinite(item.days_running) ? Math.max(0, Math.round(item.days_running)) : null;
  return {
    platform: "linkedin",
    platformAdId: adId,
    adLibraryUrl: str(item.detail_url, 400) || `https://www.linkedin.com/ad-library/detail/${adId}`,
    advertiserName: str(item.advertiser, 160) || str(item.promoted_by, 160) || "",
    advertiserUrl: str(item.advertiser_url, 400),
    payerName: str(item.payer, 160),
    format,
    headline: str(item.headline, 400),
    introText: str(item.body) || str(item.body_preview),
    cta: str(item.cta, 60),
    mediaType,
    imageUrl,
    videoUrl,
    firstSeen: isoDate(item.ran_from),
    lastSeen: isoDate(item.ran_to),
    runDays: days,
    isActive: typeof item.is_active === "boolean" ? item.is_active : null,
    impressions: str(item.impressions_display, 40),
    impressionsByCountry: byCountry,
    targeting: item.targeting_segments || item.targeting_parameters ? { segments: item.targeting_segments ?? null, parameters: item.targeting_parameters ?? null } : null,
    hasDetails: item.has_details === true,
    raw: item,
  };
}

export type RunData = { id: string; status: string; defaultDatasetId: string; usageTotalUsd?: number; statusMessage?: string };

export function apifyProvider(): RadarProvider {
  const actor = actorName();
  return {
    id: `apify:${actor}`,
    platform: "linkedin",
    configured: () => Boolean(apifyToken()),
    async start(target, options) {
      const query = options.search === "keyword" ? { keyword: target.name } : { advertisers: [searchTerm(target)] };
      const input = {
        ...query,
        includeDetails: true,
        maxAdsPerQuery: Math.max(1, Math.min(100, Math.round(options.maxAds))),
        // Formats with a creative to learn from; job and follow ads are left out and never billed.
        adFormats: ["Single Image Ad", "Video Ad", "Carousel Ad", "Document Ad"],
        dateOption: "all-time",
        mode: "all",
        proxyConfiguration: { useApifyProxy: true },
      };
      const { data } = await apify<{ data: RunData }>(`/acts/${actor.replace("/", "~")}/runs?timeout=${RUN_TIMEOUT_S}`, {
        method: "POST",
        body: JSON.stringify(input),
      });
      return { runId: data.id };
    },
    async collect(runId): Promise<ProviderResult> {
      const { data } = await apify<{ data: RunData }>(`/actor-runs/${encodeURIComponent(runId)}`);
      if (data.status === "READY" || data.status === "RUNNING") return { status: "running" };
      if (data.status !== "SUCCEEDED") return { status: "error", error: data.statusMessage || `The run ended as ${data.status.toLowerCase()}.` };
      const items = await apify<Record<string, unknown>[]>(`/datasets/${encodeURIComponent(data.defaultDatasetId)}/items?clean=true&format=json&limit=200`);
      const seen = new Set<string>();
      const ads = (Array.isArray(items) ? items : []).flatMap((item) => {
        const ad = normalizeItem(item);
        if (!ad || seen.has(ad.platformAdId)) return [];
        seen.add(ad.platformAdId);
        return [ad];
      });
      return { status: "ok", ads, costUsd: typeof data.usageTotalUsd === "number" ? data.usageTotalUsd : null };
    },
  };
}
