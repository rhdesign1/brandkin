import { nameKey } from "@/lib/generate/competitors";
import type { BrandKit } from "@/lib/generate/types";
import { linkedinSlug } from "@/lib/radar/apify";
import { radarProvider } from "@/lib/radar/provider";
import { collectRuns, competitorByDomain, ensureCompetitor, listRadarAds, noteMetaPage, openRuns, shouldSync, syncCompetitor, type CompetitorRow } from "@/lib/radar/store";
import type { RadarAd } from "@/lib/radar/types";

/**
 * The brand's own running ads, read from the Meta Ad Library and LinkedIn the way the radar reads a competitor's.
 * The brand is one more company in the radar's tables, found by its website, so a brand that someone already
 * watches as a competitor is read once and shown in both places. Nothing here runs unless the person asks.
 */

export type OwnAds = {
  /** none: never read. reading: a read is on its way. ready: read, with or without ads. */
  state: "none" | "reading" | "ready";
  ads: RadarAd[];
  /** The name the radar reads under, so the person can tell whose ads these are. */
  company: string | null;
  readAt: string | null;
  error: string | null;
  /** A new read may start now: reading is held to once a day per company. */
  canRead: boolean;
};

const host = (website: string) => website.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");

/** What the person's own links say about where the brand advertises: its LinkedIn page and its Facebook page id. */
export function ownHandles(links: string[]): { linkedinSlug: string | null; metaPageId: string | null } {
  let slug: string | null = null;
  let page: string | null = null;
  for (const link of links) {
    if (!slug && /linkedin\.com\/(company|showcase)\//i.test(link)) slug = linkedinSlug(link);
    if (!page) page = link.match(/facebook\.com\/ads\/library\/?\?[^#]*\bview_all_page_id=(\d{5,20})\b/i)?.[1] ?? null;
  }
  return { linkedinSlug: slug, metaPageId: page };
}

/** The radar's row for the brand itself. `create` makes one when the brand was never read. */
export async function ownCompany(kit: BrandKit, create: boolean): Promise<CompetitorRow | null> {
  const domain = host(kit.website || "");
  const handles = ownHandles(kit.business.adLinks);
  let row = domain ? await competitorByDomain(domain) : null;
  if (!row && !create) return null;
  if (!row) row = await ensureCompetitor({ name: kit.name, domain: domain || null, linkedinSlug: handles.linkedinSlug });
  else if (handles.linkedinSlug && !row.linkedin_slug) row = await ensureCompetitor({ name: row.name, domain: row.domain, linkedinSlug: handles.linkedinSlug });
  return noteMetaPage(row, handles.metaPageId);
}

/** A row left "syncing" without an open run (a request that died) reads as failed, so it can start again. */
async function settled(row: CompetitorRow): Promise<Pick<CompetitorRow, "last_synced_at" | "sync_status">> {
  if (row.sync_status !== "syncing") return row;
  const open = await openRuns([row.id]);
  return open.length ? row : { ...row, sync_status: "error" };
}

async function shown(row: CompetitorRow | null): Promise<OwnAds> {
  const configured = radarProvider().configured();
  if (!row) return { state: "none", ads: [], company: null, readAt: null, error: null, canRead: configured };
  const state = await settled(row);
  const ads = await listRadarAds([{ id: row.id, name: row.name }]);
  const reading = state.sync_status === "syncing";
  return {
    state: reading ? "reading" : row.last_synced_at || ads.length ? "ready" : "none",
    ads,
    company: row.name,
    readAt: row.last_synced_at,
    error: reading ? null : row.sync_error,
    canRead: configured && !reading && shouldSync(state, true),
  };
}

/** What is known now. While a read is on its way this also collects what has finished. */
export async function ownAds(kit: BrandKit | null): Promise<OwnAds> {
  if (!kit || !nameKey(kit.name)) return shown(null);
  let row = await ownCompany(kit, false);
  if (row?.sync_status === "syncing" && radarProvider().configured()) {
    await collectRuns([row.id]).catch(() => undefined);
    row = await ownCompany(kit, false);
  }
  return shown(row);
}

/** Starts reading the brand's ads from every source. Throws what the person should be told. */
export async function readOwnAds(kit: BrandKit): Promise<OwnAds> {
  if (!nameKey(kit.name)) throw new Error("Add your company name in Profile first.");
  const row = await ownCompany(kit, true);
  if (!row) throw new Error("Your ads could not be looked up.");
  const started = await syncCompetitor(row, true, await settled(row)).catch((error) => {
    console.error("[own ads] the read did not start:", error);
    throw new Error("Your ads could not be read just now. Try again later.");
  });
  if (!started) throw new Error("Your ads were read less than a day ago. Reading works once a day.");
  return shown({ ...row, sync_status: "syncing", sync_error: null });
}
