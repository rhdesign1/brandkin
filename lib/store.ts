import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { supabaseConfigured } from "@/lib/auth";
import { fetchAllAds, supabaseRest } from "@/lib/supabase-rest";
import { queryAds } from "@/lib/search";
import type { Ad, FacetKey, Filters, QueryResult } from "@/lib/types";
import { normalizeAd, validateAd } from "@/lib/validate";
import { fileExists } from "@/lib/media";

const DATA = path.join(process.cwd(), "data");
const LIBRARY = path.join(DATA, "library.json");
const ADDED = path.join(DATA, "added.json");
const OVERRIDES = path.join(DATA, "overrides.json");

type Cache = { stamp: string; ads: Ad[]; mode: QueryResult["mode"] };
const globalCache = globalThis as typeof globalThis & { __brandkinCache?: Cache };

async function mtime(file: string): Promise<string> {
  try {
    const info = await stat(file);
    return String(info.mtimeMs);
  } catch {
    return "0";
  }
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function databaseUrl(): string | undefined {
  const value = process.env.DATABASE_URL;
  return value && value.trim() ? value.trim() : undefined;
}

type PgPool = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
};

async function pool(): Promise<PgPool> {
  const url = databaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set.");
  const globalPool = globalThis as typeof globalThis & { __brandkinPool?: PgPool };
  if (!globalPool.__brandkinPool) {
    const pg = await import("pg");
    const Pool = pg.Pool ?? pg.default.Pool;
    globalPool.__brandkinPool = new Pool({ connectionString: url, max: 4 });
  }
  return globalPool.__brandkinPool;
}

function asString(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value).trim();
  return text || null;
}

function asArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function rowToAd(row: Record<string, unknown>): Ad {
  return normalizeAd({
    id: String(row.id),
    source: asString(row.source) ?? "",
    sourceOrigin: asString(row.source_origin) ?? "unknown",
    sourceUrl: asString(row.source_url),
    adPlatformUrl: asString(row.ad_platform_url),
    linkedinAdId: asString(row.linkedin_ad_id),
    platformAdId: asString(row.platform_ad_id),
    sourceFile: asString(row.source_file),
    storageKey: asString(row.storage_key),
    rightsNote: asString(row.rights_note),
    trainingAllowed: Boolean(row.training_allowed),
    company: asString(row.company) ?? "",
    platform: asString(row.platform) ?? "other",
    format: asString(row.format) ?? "other",
    mediaType: asString(row.media_type),
    width: asNumber(row.width),
    height: asNumber(row.height),
    cropTop: asNumber(row.crop_top),
    cropRight: asNumber(row.crop_right),
    cropBottom: asNumber(row.crop_bottom),
    cropLeft: asNumber(row.crop_left),
    durationS: asNumber(row.duration_s),
    archetypeNo: asNumber(row.archetype_no),
    archetypeConfidence: asString(row.archetype_confidence),
    secondaryArchetype: asNumber(row.secondary_archetype),
    hook: asString(row.hook),
    introText: asString(row.intro_text),
    cta: asString(row.cta),
    ocrText: asString(row.ocr_text),
    visualDescription: asString(row.visual_description),
    visualElements: asString(row.visual_elements),
    industry: asString(row.industry),
    notes: asString(row.notes),
    hookType: asString(row.hook_type),
    hookType2: asString(row.hook_type_2),
    offerType: asString(row.offer_type),
    funnelStage: asString(row.funnel_stage),
    layout: asString(row.layout),
    backgroundStyle: asString(row.background_style),
    typographyStyle: asString(row.typography_style),
    textDensity: asString(row.text_density),
    ctaType: asString(row.cta_type),
    industryCode: asString(row.industry_code),
    advertiserStage: asString(row.advertiser_stage),
    videoStyle: asString(row.video_style),
    aspectRatio: asString(row.aspect_ratio),
    personaTags: asArray(row.persona_tags),
    proofTags: asArray(row.proof_tags),
    visualTags: asArray(row.visual_tags),
    colorTags: asArray(row.color_tags),
    toneTags: asArray(row.tone_tags),
    qualityFlags: asArray(row.quality_flags),
    paletteHex: asArray(row.palette_hex),
    firstSeen: asString(row.first_seen),
    lastSeen: asString(row.last_seen),
    verifiedVisually: Boolean(row.verified_visually),
    qualityScore: asNumber(row.quality_score),
    reviewStatus: asString(row.review_status) ?? "untagged",
    approvedBy: asString(row.approved_by),
    approvedAt: asString(row.approved_at),
    slopScore: asNumber(row.slop_score),
    slopTraits: asArray(row.slop_traits),
    taggedBy: asString(row.tagged_by),
    variantOf: asString(row.variant_of),
    dateAdded: asString(row.date_added) ?? "2026-12-04",
    mediaAvailable: Boolean(row.media_available),
  });
}

const SELECT = `
  select id, source, source_origin, source_url, ad_platform_url, linkedin_ad_id, platform_ad_id,
         source_file, storage_key, media_available, rights_note, training_allowed, company, platform,
         format, media_type, width, height, duration_s, archetype_no, archetype_confidence,
         secondary_archetype, hook, intro_text, cta, ocr_text, visual_description, visual_elements,
         industry, notes, hook_type, hook_type_2, offer_type, funnel_stage, layout, background_style,
         typography_style, text_density, cta_type, industry_code, advertiser_stage, video_style,
         aspect_ratio, persona_tags, proof_tags, visual_tags, color_tags, tone_tags, quality_flags,
         palette_hex, first_seen, last_seen, run_days, verified_visually, quality_score, review_status,
         tagged_by, variant_of, date_added
  from ads
`;

async function loadFromPostgres(): Promise<Ad[]> {
  const db = await pool();
  const { rows } = await db.query(SELECT);
  const ads = rows.map(rowToAd);
  await markLocalMedia(ads);
  return ads;
}

async function loadFromJson(): Promise<Ad[]> {
  const file = await readJson<{ ads?: Ad[] }>(LIBRARY, { ads: [] });
  const added = await readJson<Ad[]>(ADDED, []);
  const overrides = await readJson<Record<string, Partial<Ad>>>(OVERRIDES, {});
  const byId = new Map<string, Ad>();
  for (const raw of file.ads ?? []) byId.set(raw.id, normalizeAd(raw));
  for (const raw of added) byId.set(raw.id, normalizeAd({ ...byId.get(raw.id), ...raw, id: raw.id }));
  for (const [id, patch] of Object.entries(overrides)) {
    const current = byId.get(id);
    if (!current) continue;
    byId.set(id, normalizeAd({ ...current, ...patch, id }));
  }
  const ads = [...byId.values()];
  await markLocalMedia(ads);
  return ads;
}

async function markLocalMedia(ads: Ad[]): Promise<void> {
  await Promise.all(
    ads.map(async (ad) => {
      if (!ad.storageKey || ad.mediaAvailable) return;
      if (await fileExists(ad.storageKey)) ad.mediaAvailable = true;
    }),
  );
}

function mergeAds(base: Ad[], extra: Ad[]): Ad[] {
  const byId = new Map(base.map((ad) => [ad.id, ad]));
  for (const ad of extra) byId.set(ad.id, ad);
  return [...byId.values()];
}

export async function loadAds(): Promise<{ ads: Ad[]; mode: QueryResult["mode"] }> {
  const mode: QueryResult["mode"] = databaseUrl() ? "postgres" : supabaseConfigured() ? "supabase" : "json";
  const stamp = mode === "postgres"
    ? `pg:${databaseUrl()}`
    : mode === "supabase"
      ? `supabase:${Math.floor(Date.now() / 15_000)}:${await mtime(LIBRARY)}`
      : `json:${await mtime(LIBRARY)}:${await mtime(ADDED)}:${await mtime(OVERRIDES)}`;
  if (globalCache.__brandkinCache?.stamp === stamp) {
    return { ads: globalCache.__brandkinCache.ads, mode };
  }
  let ads: Ad[];
  if (mode === "postgres") ads = await loadFromPostgres();
  else if (mode === "supabase") {
    const seed = await loadFromJson();
    try {
      const remote = (await fetchAllAds()).map(rowToAd);
      ads = remote.length ? mergeAds(seed, remote) : seed;
    } catch {
      ads = seed;
    }
  } else ads = await loadFromJson();
  globalCache.__brandkinCache = { stamp, ads, mode };
  return { ads, mode };
}

export function invalidateCache(): void {
  globalCache.__brandkinCache = undefined;
}

/** Add or drop library rows without throwing away the rest of the cached library. */
export function patchLibraryCache(changes: { add?: Ad[]; removeIds?: string[] }): void {
  const cache = globalCache.__brandkinCache;
  if (!cache) return;
  const remove = new Set(changes.removeIds ?? []);
  const kept = remove.size ? cache.ads.filter((ad) => !remove.has(ad.id)) : cache.ads;
  cache.ads = changes.add?.length ? mergeAds(kept, changes.add) : kept;
}

export async function queryLibrary(filters: Filters, options?: { counts?: boolean; pageSize?: number; all?: boolean; facets?: readonly FacetKey[] }): Promise<QueryResult> {
  const { ads, mode } = await loadAds();
  return queryAds(ads, filters, mode, options);
}

export async function getAd(id: string): Promise<Ad | null> {
  const { ads } = await loadAds();
  return ads.find((ad) => ad.id === id) ?? null;
}

export class StoreError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  try {
    await mkdir(DATA, { recursive: true });
    await writeFile(file, JSON.stringify(value, null, 2));
  } catch {
    throw new StoreError(
      "This environment cannot store edits on disk. Set DATABASE_URL to a Postgres database (Supabase works) and import the library there.",
      503,
    );
  }
}

const WRITE_COLUMNS: [keyof Ad, string][] = [
  ["source", "source"],
  ["sourceOrigin", "source_origin"],
  ["sourceUrl", "source_url"],
  ["adPlatformUrl", "ad_platform_url"],
  ["linkedinAdId", "linkedin_ad_id"],
  ["platformAdId", "platform_ad_id"],
  ["sourceFile", "source_file"],
  ["storageKey", "storage_key"],
  ["mediaAvailable", "media_available"],
  ["rightsNote", "rights_note"],
  ["trainingAllowed", "training_allowed"],
  ["company", "company"],
  ["platform", "platform"],
  ["format", "format"],
  ["mediaType", "media_type"],
  ["width", "width"],
  ["height", "height"],
  ["cropTop", "crop_top"],
  ["cropRight", "crop_right"],
  ["cropBottom", "crop_bottom"],
  ["cropLeft", "crop_left"],
  ["durationS", "duration_s"],
  ["archetypeNo", "archetype_no"],
  ["archetypeConfidence", "archetype_confidence"],
  ["secondaryArchetype", "secondary_archetype"],
  ["hook", "hook"],
  ["introText", "intro_text"],
  ["cta", "cta"],
  ["ocrText", "ocr_text"],
  ["visualDescription", "visual_description"],
  ["visualElements", "visual_elements"],
  ["industry", "industry"],
  ["notes", "notes"],
  ["hookType", "hook_type"],
  ["hookType2", "hook_type_2"],
  ["offerType", "offer_type"],
  ["funnelStage", "funnel_stage"],
  ["layout", "layout"],
  ["backgroundStyle", "background_style"],
  ["typographyStyle", "typography_style"],
  ["textDensity", "text_density"],
  ["ctaType", "cta_type"],
  ["industryCode", "industry_code"],
  ["advertiserStage", "advertiser_stage"],
  ["videoStyle", "video_style"],
  ["aspectRatio", "aspect_ratio"],
  ["personaTags", "persona_tags"],
  ["proofTags", "proof_tags"],
  ["visualTags", "visual_tags"],
  ["colorTags", "color_tags"],
  ["toneTags", "tone_tags"],
  ["qualityFlags", "quality_flags"],
  ["paletteHex", "palette_hex"],
  ["firstSeen", "first_seen"],
  ["lastSeen", "last_seen"],
  ["verifiedVisually", "verified_visually"],
  ["qualityScore", "quality_score"],
  ["reviewStatus", "review_status"],
  ["taggedBy", "tagged_by"],
  ["variantOf", "variant_of"],
  ["dateAdded", "date_added"],
];

async function savePostgres(ad: Ad, isNew: boolean): Promise<void> {
  const db = await pool();
  const advertiser = await db.query(
    `insert into advertisers (name) values ($1)
     on conflict (name) do update set name = excluded.name
     returning id`,
    [ad.company],
  );
  const advertiserId = advertiser.rows[0]?.id;
  const columns = WRITE_COLUMNS.map(([, column]) => column);
  const values = WRITE_COLUMNS.map(([key]) => ad[key]);
  try {
    if (isNew) {
      await db.query(
        `insert into ads (${columns.join(", ")}, advertiser_id) values (${columns.map((_, index) => `$${index + 1}`).join(", ")}, $${columns.length + 1})`,
        [...values, advertiserId],
      );
    } else {
      const sets = columns.map((column, index) => `${column} = $${index + 1}`);
      sets.push(`advertiser_id = $${columns.length + 1}`);
      await db.query(`update ads set ${sets.join(", ")} where id = $${columns.length + 2}`, [...values, advertiserId, ad.id]);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database rejected the ad.";
    throw new StoreError(message.replace(/^.*ERROR:\s*/, "").slice(0, 400));
  }
}

/** Update an existing ad through the Supabase REST API with the service role. Used when DATABASE_URL is unset. */
async function saveSupabase(ad: Ad): Promise<void> {
  const row: Record<string, unknown> = {};
  for (const [key, column] of WRITE_COLUMNS) row[column] = ad[key] ?? null;
  try {
    const { data: advertisers } = await supabaseRest<{ id: number }[]>("advertisers?on_conflict=name", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({ name: ad.company }),
    });
    if (advertisers?.[0]?.id != null) row.advertiser_id = advertisers[0].id;
    const { data } = await supabaseRest<{ id: string }[]>(`ads?id=eq.${encodeURIComponent(ad.id)}&select=id`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(row),
    });
    if (!data?.length) throw new StoreError("This ad is not in the database yet, so the change cannot be saved.", 404);
  } catch (error) {
    if (error instanceof StoreError) throw error;
    const message = error instanceof Error ? error.message : "Database rejected the ad.";
    throw new StoreError(message.slice(0, 400));
  }
}

async function saveJson(ad: Ad, isNew: boolean): Promise<void> {
  const library = await readJson<{ ads?: Ad[] }>(LIBRARY, { ads: [] });
  const inLibrary = (library.ads ?? []).some((item) => item.id === ad.id);
  if (isNew || !inLibrary) {
    const added = await readJson<Ad[]>(ADDED, []);
    const next = added.filter((item) => item.id !== ad.id);
    next.push(ad);
    await writeJson(ADDED, next);
    const overrides = await readJson<Record<string, Partial<Ad>>>(OVERRIDES, {});
    if (overrides[ad.id]) {
      delete overrides[ad.id];
      await writeJson(OVERRIDES, overrides);
    }
    return;
  }
  const overrides = await readJson<Record<string, Partial<Ad>>>(OVERRIDES, {});
  overrides[ad.id] = ad;
  await writeJson(OVERRIDES, overrides);
}

export async function saveAd(input: Partial<Ad> & { id: string }, isNew: boolean): Promise<Ad> {
  if (isNew) {
    throw new StoreError("New ads join the inbox first. Approve them there to publish.");
  }
  if (!isNew) {
    const existing = await getAd(input.id);
    if (!existing) throw new StoreError("Ad not found.", 404);
    input = { ...existing, ...input, id: existing.id };
  }
  const ad = normalizeAd(input);
  const errors = validateAd(ad);
  if (errors.length) throw new StoreError(errors.join(" "));
  if (databaseUrl()) await savePostgres(ad, isNew);
  else if (supabaseConfigured()) await saveSupabase(ad);
  else await saveJson(ad, isNew);
  invalidateCache();
  return ad;
}

export async function storageMode(): Promise<QueryResult["mode"]> {
  if (databaseUrl()) return "postgres";
  if (supabaseConfigured()) return "supabase";
  return "json";
}
