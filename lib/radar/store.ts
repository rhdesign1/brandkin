import sharp from "sharp";
import { supabaseConfigured } from "@/lib/auth";
import { nameKey } from "@/lib/generate/competitors";
import { hdrReason } from "@/lib/hdr";
import { saveRemoteMedia } from "@/lib/media";
import { fromCompany } from "@/lib/radar/match";
import { providerById, radarProviders, type ProviderAd, type ProviderResult, type RadarProvider, type RadarSearch } from "@/lib/radar/provider";
import type { RadarAd, RadarCompetitor, RadarFormat, RadarStructure, SyncStatus } from "@/lib/radar/types";
import { supabaseRest } from "@/lib/supabase-rest";

/** A sync per competitor at most this often when someone presses Refresh. */
export const REFRESH_COOLDOWN_MS = 24 * 60 * 60 * 1000;
/** Without a press, a competitor is read again once its ads are this old. */
export const STALE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
/** Ads read per competitor and run. */
export const ADS_PER_COMPETITOR = 40;
/** A run still open after this long is treated as lost. */
const RUN_LOST_MS = 20 * 60 * 1000;

export type CompetitorRow = {
  id: string;
  company_key: string;
  name: string;
  domain: string | null;
  linkedin_slug: string | null;
  linkedin_url: string | null;
  meta_page_id: string | null;
  last_synced_at: string | null;
  sync_status: SyncStatus;
  sync_error: string | null;
};

type AdRow = {
  id: string;
  competitor_id: string;
  platform: RadarAd["platform"];
  platform_ad_id: string;
  ad_library_url: string | null;
  advertiser_name: string;
  payer_name: string | null;
  format: RadarFormat;
  headline: string | null;
  intro_text: string | null;
  cta: string | null;
  media_type: RadarAd["mediaType"];
  media_url: string | null;
  storage_key: string | null;
  width: number | null;
  height: number | null;
  first_seen_at: string | null;
  last_seen_at: string | null;
  run_days: number | null;
  is_active: boolean | null;
  eu_impressions_range: string | null;
  eu_impressions_by_country: { country: string; share: string }[] | null;
  eu_targeting: { segments?: unknown } | null;
  structure: RadarStructure | null;
  fetched_at: string;
};

type RunRow = { id: string; competitor_id: string; provider: string; provider_run_id: string | null; status: string; started_at: string; search: RadarSearch };

const AD_COLUMNS = [
  "id", "competitor_id", "platform", "platform_ad_id", "ad_library_url", "advertiser_name", "payer_name", "format",
  "headline", "intro_text", "cta", "media_type", "media_url", "storage_key", "width", "height", "first_seen_at",
  "last_seen_at", "run_days", "is_active", "eu_impressions_range", "eu_impressions_by_country", "eu_targeting", "structure", "fetched_at",
].join(",");

/** Whether the radar can store anything: Supabase is set up. The tables come from the radar migration. */
export function radarStorage(): boolean {
  return supabaseConfigured();
}

function list(ids: string[]): string {
  return `(${ids.map((id) => `"${id.replace(/"/g, "")}"`).join(",")})`;
}

function targetingLines(value: AdRow["eu_targeting"]): string[] {
  const segments = value && Array.isArray(value.segments) ? value.segments : [];
  return segments.filter((item): item is string => typeof item === "string").slice(0, 20);
}

/** Run length in days: the provider's figure, else from the first and last day shown. */
export function runDaysOf(ad: Pick<ProviderAd, "runDays" | "firstSeen" | "lastSeen">, today = new Date()): number | null {
  if (ad.runDays != null) return ad.runDays;
  if (!ad.firstSeen) return null;
  const start = Date.parse(`${ad.firstSeen}T00:00:00Z`);
  const end = ad.lastSeen ? Date.parse(`${ad.lastSeen}T00:00:00Z`) : today.getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.floor((end - start) / 86_400_000) + 1;
}

export function toRadarAd(row: AdRow, company: string): RadarAd {
  return {
    id: row.id,
    competitorId: row.competitor_id,
    company: company || row.advertiser_name,
    platform: row.platform,
    platformAdId: row.platform_ad_id,
    adLibraryUrl: row.ad_library_url,
    format: row.format,
    headline: row.headline,
    introText: row.intro_text,
    cta: row.cta,
    mediaType: row.media_type,
    mediaUrl: row.media_url,
    storageKey: row.storage_key,
    width: row.width,
    height: row.height,
    firstSeen: row.first_seen_at,
    lastSeen: row.last_seen_at,
    runDays: row.run_days,
    isActive: row.is_active,
    impressions: row.eu_impressions_range,
    impressionsByCountry: Array.isArray(row.eu_impressions_by_country) ? row.eu_impressions_by_country : [],
    targeting: targetingLines(row.eu_targeting),
    payer: row.payer_name,
    fetchedAt: row.fetched_at,
  };
}

// --- Competitors ---------------------------------------------------------------------------

/** The shared row for a company, created on first use. Known fields are filled in, never cleared. */
export async function ensureCompetitor(input: { name: string; domain?: string | null; linkedinSlug?: string | null }): Promise<CompetitorRow> {
  const key = nameKey(input.name) || nameKey(input.domain || "") || input.linkedinSlug || "";
  if (!key) throw new Error("A company name is required.");
  const { data: found } = await supabaseRest<CompetitorRow[]>(`radar_competitors?company_key=eq.${encodeURIComponent(key)}&select=*&limit=1`);
  const existing = found?.[0];
  if (existing) {
    const patch: Record<string, string> = {};
    if (!existing.domain && input.domain) patch.domain = input.domain;
    if (!existing.linkedin_slug && input.linkedinSlug) {
      patch.linkedin_slug = input.linkedinSlug;
      patch.linkedin_url = `https://www.linkedin.com/company/${input.linkedinSlug}`;
    }
    if (!Object.keys(patch).length) return existing;
    const { data } = await supabaseRest<CompetitorRow[]>(`radar_competitors?id=eq.${existing.id}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(patch),
    });
    return data?.[0] ?? existing;
  }
  const { data } = await supabaseRest<CompetitorRow[]>("radar_competitors?on_conflict=company_key", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({
      company_key: key,
      name: input.name.trim().slice(0, 120),
      domain: input.domain || null,
      linkedin_slug: input.linkedinSlug || null,
      linkedin_url: input.linkedinSlug ? `https://www.linkedin.com/company/${input.linkedinSlug}` : null,
    }),
  });
  if (!data?.[0]) throw new Error("Could not save the competitor.");
  return data[0];
}

export async function watchCompetitor(userId: string, competitorId: string, origin: "brand_kit" | "manual"): Promise<void> {
  await supabaseRest("user_radar_competitors?on_conflict=user_id,competitor_id", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: userId, competitor_id: competitorId, origin }),
  });
}

export async function unwatchCompetitor(userId: string, competitorId: string): Promise<void> {
  await supabaseRest(
    `user_radar_competitors?user_id=eq.${encodeURIComponent(userId)}&competitor_id=eq.${encodeURIComponent(competitorId)}`,
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
}

type WatchRow = { origin: RadarCompetitor["origin"]; created_at: string; radar_competitors: (CompetitorRow & { radar_ads: { count: number }[] }) | null };

/** The person's competitors, oldest first, each with how many ads the radar holds. */
export async function listWatched(userId: string): Promise<RadarCompetitor[]> {
  const { data } = await supabaseRest<WatchRow[]>(
    `user_radar_competitors?user_id=eq.${encodeURIComponent(userId)}&select=origin,created_at,radar_competitors(*,radar_ads(count))&order=created_at.asc`,
  );
  return (data ?? []).flatMap((row) => {
    const item = row.radar_competitors;
    if (!item) return [];
    return [{
      id: item.id,
      name: item.name,
      domain: item.domain,
      linkedinSlug: item.linkedin_slug,
      origin: row.origin,
      adCount: item.radar_ads?.[0]?.count ?? 0,
      syncStatus: item.sync_status,
      lastSyncedAt: item.last_synced_at,
      syncError: item.sync_error,
    }];
  });
}

/** The shared row of the company at this website, if the radar has one. */
export async function competitorByDomain(domain: string): Promise<CompetitorRow | null> {
  const host = domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  if (!host.includes(".")) return null;
  const { data } = await supabaseRest<CompetitorRow[]>(`radar_competitors?domain=eq.${encodeURIComponent(host)}&select=*&order=created_at.asc&limit=1`);
  return data?.[0] ?? null;
}

/** Remembers a company's Facebook page when someone gives it; a page already known is kept. */
export async function noteMetaPage(row: CompetitorRow, pageId: string | null): Promise<CompetitorRow> {
  if (!pageId || row.meta_page_id || !/^\d{5,20}$/.test(pageId)) return row;
  await supabaseRest(`radar_competitors?id=eq.${row.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ meta_page_id: pageId }) });
  return { ...row, meta_page_id: pageId };
}

export async function competitorById(id: string): Promise<CompetitorRow | null> {
  const { data } = await supabaseRest<CompetitorRow[]>(`radar_competitors?id=eq.${encodeURIComponent(id)}&select=*&limit=1`);
  return data?.[0] ?? null;
}

// --- Ads -----------------------------------------------------------------------------------

/** Every stored ad of these competitors, newest first. */
export async function listRadarAds(competitors: Pick<RadarCompetitor, "id" | "name">[]): Promise<RadarAd[]> {
  if (!competitors.length) return [];
  const names = new Map(competitors.map((item) => [item.id, item.name]));
  const { data } = await supabaseRest<AdRow[]>(
    `radar_ads?competitor_id=in.${list(competitors.map((item) => item.id))}&select=${AD_COLUMNS}&order=first_seen_at.desc.nullslast,fetched_at.desc&limit=2000`,
  );
  return (data ?? []).map((row) => toRadarAd(row, names.get(row.competitor_id) ?? ""));
}

/** The same ads with the structure Remix read from each, where one was read. For picking winners to build on. */
export async function listRadarAdsWithStructure(competitors: Pick<RadarCompetitor, "id" | "name">[]): Promise<(RadarAd & { structure: RadarStructure | null })[]> {
  if (!competitors.length) return [];
  const names = new Map(competitors.map((item) => [item.id, item.name]));
  const { data } = await supabaseRest<AdRow[]>(
    `radar_ads?competitor_id=in.${list(competitors.map((item) => item.id))}&select=${AD_COLUMNS}&order=first_seen_at.desc.nullslast,fetched_at.desc&limit=2000`,
  );
  return (data ?? []).map((row) => ({ ...toRadarAd(row, names.get(row.competitor_id) ?? ""), structure: row.structure ?? null }));
}

export async function radarAdById(id: string): Promise<{ ad: RadarAd; structure: RadarStructure | null } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await supabaseRest<AdRow[]>(`radar_ads?id=eq.${id}&select=${AD_COLUMNS}&limit=1`);
  const row = data?.[0];
  if (!row) return null;
  const competitor = await competitorById(row.competitor_id);
  return { ad: toRadarAd(row, competitor?.name ?? ""), structure: row.structure };
}

export async function saveStructure(id: string, structure: RadarStructure): Promise<void> {
  await supabaseRest(`radar_ads?id=eq.${id}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ structure }),
  });
}

// --- Sync ----------------------------------------------------------------------------------

/** Whether a competitor should be read again now. `force` is a Refresh press, held to the cooldown. */
export function shouldSync(row: Pick<CompetitorRow, "last_synced_at" | "sync_status">, force: boolean, now = Date.now()): boolean {
  if (row.sync_status === "syncing") return false;
  if (!row.last_synced_at) return true;
  const age = now - Date.parse(row.last_synced_at);
  return age >= (force ? REFRESH_COOLDOWN_MS : STALE_AFTER_MS);
}

export async function openRuns(competitorIds: string[]): Promise<RunRow[]> {
  if (!competitorIds.length) return [];
  const { data } = await supabaseRest<RunRow[]>(
    `radar_sync_runs?competitor_id=in.${list(competitorIds)}&status=in.(running,collecting)&select=id,competitor_id,provider,provider_run_id,status,started_at,search&order=started_at.asc`,
  );
  return data ?? [];
}

async function setCompetitor(id: string, patch: Partial<Pick<CompetitorRow, "sync_status" | "sync_error" | "last_synced_at">>) {
  await supabaseRest(`radar_competitors?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(patch) });
}

async function setRun(id: string, patch: Record<string, unknown>) {
  await supabaseRest(`radar_sync_runs?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(patch) });
}

/** Start a provider run for one competitor and record it. */
export async function startSync(provider: RadarProvider, row: CompetitorRow, search: RadarSearch = "advertiser"): Promise<void> {
  await setCompetitor(row.id, { sync_status: "syncing", sync_error: null });
  // Meta has no company page to start from until a name search has found it.
  if (provider.platform === "meta") search = row.meta_page_id ? "advertiser" : "keyword";
  try {
    const run = await provider.start(
      { name: row.name, linkedinSlug: row.linkedin_slug, domain: row.domain, metaPageId: row.meta_page_id },
      { maxAds: ADS_PER_COMPETITOR, search },
    );
    await supabaseRest("radar_sync_runs", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ competitor_id: row.id, provider: provider.id, provider_run_id: run.runId, status: "running", api_calls_used: 1, search }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start reading ads.";
    await setCompetitor(row.id, { sync_status: "error", sync_error: message.slice(0, 300) });
    throw error;
  }
}

/** Which sources have ever been read for a competitor. */
async function providersRun(competitorId: string): Promise<Set<string>> {
  const { data } = await supabaseRest<{ provider: string }[]>(
    `radar_sync_runs?competitor_id=eq.${encodeURIComponent(competitorId)}&select=provider&limit=200`,
  );
  return new Set((data ?? []).map((row) => row.provider));
}

/**
 * Read a competitor's ads from every source. When it is not due (`shouldSync`), only sources never read
 * for it start, so a source added later fills in without waiting a week. `state` is the row as the
 * caller judges it (a stuck "syncing" passed as "error"). Returns how many runs started; throws when
 * none of the due ones could start.
 */
export async function syncCompetitor(row: CompetitorRow, force: boolean, state: Pick<CompetitorRow, "last_synced_at" | "sync_status"> = row): Promise<number> {
  if (state.sync_status === "syncing") return 0;
  const providers = radarProviders().filter((item) => item.configured());
  let due = providers;
  if (!shouldSync(state, force)) {
    const ran = await providersRun(row.id);
    due = providers.filter((item) => !ran.has(item.id));
  }
  let started = 0;
  let failure: unknown = null;
  for (const provider of due) {
    await startSync(provider, row).then(() => { started += 1; }, (error) => { failure = error; });
  }
  if (started) await setCompetitor(row.id, { sync_status: "syncing", sync_error: null });
  if (!started && failure) throw failure;
  return started;
}

/**
 * Settle a competitor once one of its runs ends. While another source is still being read it stays
 * "syncing"; when the last one ends it is ok if any source read fine in this round, else failed.
 */
async function settle(competitorId: string, outcome: { ok: true; at: string } | { ok: false; error: string }) {
  const still = await openRuns([competitorId]);
  if (still.length) return;
  if (outcome.ok) {
    await setCompetitor(competitorId, { sync_status: "ok", sync_error: null, last_synced_at: outcome.at });
    return;
  }
  const since = new Date(Date.now() - RUN_LOST_MS * 2).toISOString();
  const { data } = await supabaseRest<{ finished_at: string }[]>(
    `radar_sync_runs?competitor_id=eq.${encodeURIComponent(competitorId)}&status=eq.ok&finished_at=gte.${encodeURIComponent(since)}&select=finished_at&order=finished_at.desc&limit=1`,
  );
  if (data?.[0]) await setCompetitor(competitorId, { sync_status: "ok", sync_error: null, last_synced_at: data[0].finished_at });
  else await setCompetitor(competitorId, { sync_status: "error", sync_error: outcome.error.slice(0, 300) });
}

/** The Facebook page most of a name search's kept ads come from: the company's own page. */
export function mainPageId(ads: Pick<ProviderAd, "advertiserId">[]): string | null {
  const counts = new Map<string, number>();
  for (const ad of ads) if (ad.advertiserId) counts.set(ad.advertiserId, (counts.get(ad.advertiserId) ?? 0) + 1);
  let best: string | null = null;
  let most = 0;
  for (const [id, count] of counts) if (count > most) { best = id; most = count; }
  return best;
}

/** Take a finished run for this request only, so two open pages do not store it twice. */
async function claim(run: RunRow): Promise<boolean> {
  const { data } = await supabaseRest<{ id: string }[]>(`radar_sync_runs?id=eq.${run.id}&status=eq.running`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ status: "collecting" }),
  });
  return Boolean(data?.length);
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

/** Our own copy of an ad's image; LinkedIn's CDN links expire. Fails soft: the original URL stays. */
async function copyImage(ad: ProviderAd): Promise<{ key: string; width: number | null; height: number | null; hdr: boolean } | null> {
  if (!ad.imageUrl) return null;
  try {
    const response = await fetch(ad.imageUrl, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return null;
    const type = (response.headers.get("content-type") || "").split(";")[0].trim();
    const ext = EXT[type];
    if (!ext) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 12 * 1024 * 1024) return null;
    const key = `radar/${ad.platform}/${ad.platformAdId.replace(/[^\w-]/g, "")}.${ext}`;
    await saveRemoteMedia(key, bytes);
    const meta = await sharp(bytes).metadata().catch(() => null);
    return { key, width: meta?.width ?? null, height: meta?.height ?? null, hdr: Boolean(hdrReason(new Uint8Array(bytes), key)) };
  } catch {
    return null;
  }
}

async function eachLimited<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      out[index] = await work(items[index]);
    }
  }));
  return out;
}

/** Store a finished run's ads. Existing ads keep their stored image and Remix structure. */
async function storeAds(competitorId: string, ads: ProviderAd[]): Promise<number> {
  if (!ads.length) return 0;
  const { data: known } = await supabaseRest<{ platform_ad_id: string; storage_key: string | null; width: number | null; height: number | null }[]>(
    `radar_ads?platform=eq.${ads[0].platform}&platform_ad_id=in.${list(ads.map((ad) => ad.platformAdId))}&select=platform_ad_id,storage_key,width,height`,
  );
  const byId = new Map((known ?? []).map((row) => [row.platform_ad_id, row]));
  const copies = await eachLimited(ads, 6, (ad) => (byId.get(ad.platformAdId)?.storage_key ? Promise.resolve(null) : copyImage(ad)));
  const now = new Date().toISOString();
  const rows = ads.map((ad, index) => {
    const previous = byId.get(ad.platformAdId);
    const copy = copies[index];
    return {
      competitor_id: competitorId,
      platform: ad.platform,
      platform_ad_id: ad.platformAdId,
      ad_library_url: ad.adLibraryUrl,
      advertiser_name: ad.advertiserName,
      payer_name: ad.payerName,
      format: ad.format,
      headline: ad.headline,
      intro_text: ad.introText,
      cta: ad.cta,
      media_type: ad.mediaType,
      media_url: ad.mediaType === "video" ? ad.videoUrl || ad.imageUrl : ad.imageUrl,
      storage_key: copy?.key ?? previous?.storage_key ?? null,
      width: copy?.width ?? previous?.width ?? null,
      height: copy?.height ?? previous?.height ?? null,
      first_seen_at: ad.firstSeen,
      last_seen_at: ad.lastSeen,
      run_days: runDaysOf(ad),
      is_active: ad.isActive,
      eu_impressions_range: ad.impressions,
      eu_impressions_by_country: ad.impressionsByCountry,
      eu_targeting: ad.targeting ?? null,
      details_fetched_at: ad.hasDetails ? now : null,
      hdr_flagged: copy?.hdr ?? false,
      source_kind: "apify",
      raw_payload: ad.raw,
      fetched_at: now,
    };
  });
  await supabaseRest("radar_ads?on_conflict=platform,platform_ad_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows),
  });
  return ads.filter((ad) => !byId.has(ad.platformAdId)).length;
}

/**
 * Check this person's open runs and store the finished ones. Called by the page while a sync runs;
 * it is the only place the provider is asked for results, never on page load.
 */
export async function collectRuns(competitorIds: string[]): Promise<{ pending: number; stored: number }> {
  const runs = await openRuns(competitorIds);
  let pending = 0;
  let stored = 0;
  for (const run of runs) {
    const lost = Date.now() - Date.parse(run.started_at) > RUN_LOST_MS;
    if (run.status === "collecting" && !lost) {
      pending += 1;
      continue;
    }
    const provider = providerById(run.provider);
    let result: ProviderResult | null = null;
    if (run.provider_run_id) {
      try {
        result = await provider.collect(run.provider_run_id);
      } catch (error) {
        result = { status: "error", error: error instanceof Error ? error.message : "Could not read the run." };
      }
    }
    // A finished run is stored however late someone collects it; only a run still going past its time is given up.
    if (!result || (lost && (result.status === "running" || run.status === "collecting"))) {
      await setRun(run.id, { status: "error", error: "The run did not finish in time.", finished_at: new Date().toISOString() });
      await settle(run.competitor_id, { ok: false, error: "Reading ads took too long. Try Refresh later." });
      continue;
    }
    if (result.status === "running") {
      pending += 1;
      continue;
    }
    if (!(await claim(run))) {
      pending += 1;
      continue;
    }
    const finished = new Date().toISOString();
    if (result.status === "error") {
      await setRun(run.id, { status: "error", error: result.error.slice(0, 500), finished_at: finished });
      await settle(run.competitor_id, { ok: false, error: result.error });
      continue;
    }
    const company = await competitorById(run.competitor_id).catch(() => null);
    // No page under the company's name: search the word once, as the company may advertise under another name.
    if (provider.platform === "linkedin" && run.search !== "keyword" && !result.ads.length && company && !company.linkedin_slug) {
      await setRun(run.id, { status: "ok", ads_found: 0, ads_new: 0, finished_at: finished, cost_usd: result.costUsd });
      try {
        await startSync(provider, company, "keyword");
        pending += 1;
      } catch {
        // startSync already marked the competitor as failed.
      }
      continue;
    }
    let ads = run.search === "keyword" && company ? result.ads.filter((ad) => fromCompany(ad, company)) : result.ads;
    if (provider.platform === "meta" && run.search === "keyword" && company) {
      // Keep the company's own page and remember it, so the next read opens that page directly.
      const page = mainPageId(ads);
      if (page) {
        ads = ads.filter((ad) => ad.advertiserId === page);
        if (!company.meta_page_id) {
          await supabaseRest(`radar_competitors?id=eq.${company.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ meta_page_id: page }) });
        }
      }
    }
    ads = ads.slice(0, ADS_PER_COMPETITOR);
    try {
      const fresh = await storeAds(run.competitor_id, ads);
      stored += ads.length;
      await setRun(run.id, { status: "ok", ads_found: ads.length, ads_new: fresh, finished_at: finished, cost_usd: result.costUsd });
      await settle(run.competitor_id, { ok: true, at: finished });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not store the ads.";
      await setRun(run.id, { status: "error", error: message.slice(0, 500), finished_at: finished });
      await settle(run.competitor_id, { ok: false, error: message });
    }
  }
  return { pending, stored };
}
