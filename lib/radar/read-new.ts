import { claudeReady } from "@/lib/claude";
import { readable, readRadarPicture } from "@/lib/radar/reading";
import { listRadarAdsWithStructure, saveStructure } from "@/lib/radar/store";
import type { RadarCompetitor } from "@/lib/radar/types";

/** Each reading is paid for, so one sync reads only this many. RADAR_READ_PER_SYNC=0 turns it off. */
const perSync = () => Math.max(0, Math.min(40, Number(process.env.RADAR_READ_PER_SYNC ?? 12) || 0));
const AT_ONCE = 4;
/** One function call has to fit them all. */
const BUDGET_MS = 90_000;

/** Ads nobody has read yet, the longest running first. */
export async function unreadAds(watched: Pick<RadarCompetitor, "id" | "name">[]) {
  return (await listRadarAdsWithStructure(watched)).filter((ad) => readable(ad) && !ad.structure?.blueprint).sort((a, b) => (b.runDays ?? 0) - (a.runDays ?? 0));
}

/** Reads how the unread ads are built, from their pictures, and keeps it. Every ad is read once. */
export async function readNewAds(watched: Pick<RadarCompetitor, "id" | "name">[], limit = perSync()): Promise<{ read: number; failed: number; left: number }> {
  if (!limit || !claudeReady() || !watched.length) return { read: 0, failed: 0, left: 0 };
  const started = Date.now();
  const unread = await unreadAds(watched);
  const next = unread.slice(0, limit);
  let read = 0;
  let failed = 0;
  while (next.length && Date.now() - started < BUDGET_MS - 35_000) {
    await Promise.all(next.splice(0, AT_ONCE).map(async (ad) => {
      const structure = await readRadarPicture(ad, 35_000);
      if (!structure) { failed += 1; return; }
      await saveStructure(ad.id, structure);
      read += 1;
    }));
  }
  return { read, failed, left: unread.length - read };
}
