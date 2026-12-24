import type { ReferenceAd } from "@/lib/generate/references";
import { listRadarAdsWithStructure, listWatched, saveStructure } from "@/lib/radar/store";
import { readAdStructure } from "@/lib/radar/structure";
import type { RadarAd, RadarStructure } from "@/lib/radar/types";

/**
 * Competitors' ads the person picked, as references for a run. The Radar never puts one in on its own.
 * Like library references they lend structure only:
 * the structure read from each ad is checked to hold none of its brand, wording or numbers (lib/radar/structure.ts),
 * and the brief built from it names none of them (referenceBrief).
 */

/** A structure read takes a few seconds; a run does not wait longer for it. */
const READ_TIMEOUT_MS = 6_000;

async function structureOf(ad: RadarAd & { structure: RadarStructure | null }): Promise<RadarStructure> {
  if (ad.structure) return ad.structure;
  const read = await Promise.race([
    readAdStructure(ad),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), READ_TIMEOUT_MS)),
  ]);
  if (!read) return { archetypeNo: null, hookType: null, layout: null, textDensity: null, ctaType: null, visualDescription: null };
  // Kept, so the next run and Remix read it for free.
  void saveStructure(ad.id, read).catch(() => undefined);
  return read;
}

function asReference(ad: RadarAd, structure: RadarStructure): ReferenceAd {
  return {
    id: ad.id,
    company: ad.company,
    storageKey: ad.storageKey,
    archetypeNo: structure.archetypeNo,
    hookType: structure.hookType,
    layout: structure.layout,
    visualDescription: structure.visualDescription,
    ctaType: structure.ctaType,
    textDensity: structure.textDensity,
    offerType: null,
    funnelStage: null,
    // Counts of its headline, never the headline.
    headlineWords: ad.headline?.trim() ? ad.headline.trim().split(/\s+/).length : null,
    usesNumber: /\d/.test(ad.headline ?? ""),
  };
}

/** The structure of competitors' ads the person picked. Only ads of competitors they watch come back. */
export async function pickedRadarReferences(userId: string, ids: string[]): Promise<ReferenceAd[]> {
  if (!ids.length) return [];
  const wanted = new Set(ids);
  const ads = (await listRadarAdsWithStructure(await listWatched(userId))).filter((ad) => wanted.has(ad.id));
  return Promise.all(ads.map(async (ad) => ({ ...asReference(ad, await structureOf(ad)), href: `/radar?ad=${encodeURIComponent(ad.id)}` })));
}
