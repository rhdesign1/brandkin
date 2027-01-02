import { apify, apifyToken, isoDate, str, type RunData } from "@/lib/radar/apify";
import type { ProviderAd, ProviderResult, RadarProvider, RadarTarget } from "@/lib/radar/provider";
import type { RadarFormat } from "@/lib/radar/types";

/**
 * Meta Ad Library (Facebook and Instagram) through an Apify actor, on the same APIFY_TOKEN as LinkedIn.
 * The first read searches the company's name and keeps the ads of its own page; the page's id is then
 * stored, and later reads open that page in the Ad Library directly.
 */
export const META_ACTOR = "curious_coder/facebook-ads-library-scraper";
const RUN_TIMEOUT_S = 600;
/** A name search also returns other pages' ads that mention the name, so it reads more and keeps fewer. */
const SEARCH_ADS = 100;

const LIBRARY = "https://www.facebook.com/ads/library/";

/** The Ad Library address the actor reads: the company's page when known, else a search for its name. */
export function metaLibraryUrl(target: Pick<RadarTarget, "name" | "metaPageId">): string {
  const params = new URLSearchParams({ active_status: "all", ad_type: "all", country: "ALL", is_targeted_country: "false", media_type: "all" });
  if (target.metaPageId) {
    params.set("search_type", "page");
    params.set("view_all_page_id", target.metaPageId);
  } else {
    params.set("q", target.name);
    params.set("search_type", "keyword_exact_phrase");
  }
  return `${LIBRARY}?${params.toString()}`;
}

function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function link(value: unknown): string | null {
  return typeof value === "string" && /^https?:\/\//.test(value) ? value.slice(0, 2000) : null;
}

/** Ad copy without dynamic-creative placeholders such as {{product.name}}. */
function copy(value: unknown, max = 4000): string | null {
  const body = obj(value);
  const text = str(value, max) ?? str(body.text, max) ?? str(obj(body.markup).__html, max);
  if (!text || /\{\{[^}]*\}\}/.test(text)) return null;
  return text.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim() || null;
}

/** A date the actor gives as unix seconds or as text, as yyyy-mm-dd. */
function day(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return new Date(value * 1000).toISOString().slice(0, 10);
  return isoDate(value);
}

function idOf(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  const text = str(value, 64);
  return text && /^\d+$/.test(text) ? text : null;
}

/** One dataset item from the actor, in the radar's terms. Items without an ad id (errors) are dropped. */
export function normalizeMetaItem(item: Record<string, unknown>): ProviderAd | null {
  const adId = idOf(item.ad_archive_id) ?? idOf(item.adArchiveID) ?? idOf(item.ad_id);
  if (!adId) return null;
  const snap = obj(item.snapshot);
  const cards = arr(snap.cards).map(obj);
  const card = cards[0] ?? {};
  const image = obj(arr(snap.images)[0]);
  const video = obj(arr(snap.videos)[0]);
  const display = String(snap.display_format ?? "").toUpperCase();

  const videoUrl = link(video.video_hd_url) ?? link(video.video_sd_url) ?? link(card.video_hd_url) ?? link(card.video_sd_url);
  const imageUrl = link(image.original_image_url) ?? link(image.resized_image_url) ?? link(card.original_image_url) ?? link(card.resized_image_url)
    ?? link(video.video_preview_image_url) ?? link(card.video_preview_image_url);
  const introText = copy(snap.body) ?? copy(card.body);
  const format: RadarFormat = display === "CAROUSEL" || cards.length > 1
    ? "carousel"
    : display === "VIDEO" || (videoUrl && !link(image.original_image_url))
      ? "video"
      : imageUrl
        ? "single_image"
        : introText ? "text" : "other";
  const mediaType = format === "carousel" ? "carousel" : format === "video" ? "video" : imageUrl ? "image" : null;
  const active = typeof item.is_active === "boolean" ? item.is_active : null;
  const impressions = str(obj(item.impressions_with_index).impressions_text, 40);

  return {
    platform: "meta",
    platformAdId: adId,
    adLibraryUrl: link(item.ad_library_url) ?? `${LIBRARY}?id=${adId}`,
    advertiserName: str(item.page_name, 160) ?? str(snap.page_name, 160) ?? "",
    advertiserId: idOf(item.page_id) ?? idOf(snap.page_id),
    advertiserUrl: link(snap.link_url) ?? link(card.link_url) ?? link(snap.page_profile_uri),
    payerName: null,
    format,
    headline: copy(snap.title, 400) ?? copy(card.title, 400),
    introText,
    cta: str(snap.cta_text, 60) ?? str(card.cta_text, 60),
    mediaType,
    imageUrl,
    videoUrl,
    firstSeen: day(item.start_date) ?? day(item.start_date_formatted),
    lastSeen: active ? null : day(item.end_date) ?? day(item.end_date_formatted),
    runDays: null,
    isActive: active,
    impressions,
    impressionsByCountry: null,
    targeting: null,
    hasDetails: false,
    raw: item,
  };
}

export function metaProvider(): RadarProvider {
  return {
    id: `apify:${META_ACTOR}`,
    platform: "meta",
    configured: () => Boolean(apifyToken()),
    async start(target, options) {
      const byPage = Boolean(target.metaPageId);
      const limit = byPage ? Math.max(1, Math.min(100, Math.round(options.maxAds))) : SEARCH_ADS;
      const input = {
        urls: [{ url: metaLibraryUrl(target) }],
        limitPerSource: limit,
        count: limit,
        scrapeAdDetails: false,
        "scrapePageAds.activeStatus": "all",
        "scrapePageAds.sortBy": "most_recent",
        "scrapePageAds.countryCode": "ALL",
      };
      const { data } = await apify<{ data: RunData }>(`/acts/${META_ACTOR.replace("/", "~")}/runs?timeout=${RUN_TIMEOUT_S}`, {
        method: "POST",
        body: JSON.stringify(input),
      });
      return { runId: data.id };
    },
    async collect(runId): Promise<ProviderResult> {
      const { data } = await apify<{ data: RunData }>(`/actor-runs/${encodeURIComponent(runId)}`);
      if (data.status === "READY" || data.status === "RUNNING") return { status: "running" };
      if (data.status !== "SUCCEEDED") return { status: "error", error: data.statusMessage || `The run ended as ${data.status.toLowerCase()}.` };
      const items = await apify<Record<string, unknown>[]>(`/datasets/${encodeURIComponent(data.defaultDatasetId)}/items?clean=true&format=json&limit=300`);
      const seen = new Set<string>();
      const ads = (Array.isArray(items) ? items : []).flatMap((item) => {
        const ad = normalizeMetaItem(item);
        if (!ad || seen.has(ad.platformAdId)) return [];
        seen.add(ad.platformAdId);
        return [ad];
      });
      return { status: "ok", ads, costUsd: typeof data.usageTotalUsd === "number" ? data.usageTotalUsd : null };
    },
  };
}
