import type { ReferenceAd } from "@/lib/generate/references";
import { listRadarAdsWithStructure, listWatched, saveStructure } from "@/lib/radar/store";
import { readAdStructure } from "@/lib/radar/structure";
import type { RadarAd, RadarStructure } from "@/lib/radar/types";
import { pickWinners } from "@/lib/radar/winners";

/**
 * The competitors' ads that are working, as references for a run. Like library references they lend structure only:
 * the structure read from each ad is checked to hold none of its brand, wording or numbers (lib/radar/structure.ts),
 * and the brief built from it names none of them (referenceBrief).
 */

export type CompetitorScan = {
  /** How many of the competitors' stored ads were scored. */
  scanned: number;
  competitors: number;
  references: ReferenceAd[];
  /** Why each picked ad counts as a winner, by reference id. */
  why: Map<string, string>;
};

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
    visualElements: null,
    visualDescription: structure.visualDescription,
    ctaType: structure.ctaType,
    textDensity: structure.textDensity,
    offerType: null,
    funnelStage: null,
    headlineWords: null,
    usesNumber: false,
  };
}

/** The structure of competitors' ads the person picked. Only ads of competitors they watch come back. */
export async function pickedRadarReferences(userId: string, ids: string[]): Promise<ReferenceAd[]> {
  if (!ids.length) return [];
  const wanted = new Set(ids);
  const ads = (await listRadarAdsWithStructure(await listWatched(userId))).filter((ad) => wanted.has(ad.id));
  return Promise.all(ads.map(async (ad) => ({ ...asReference(ad, await structureOf(ad)), href: `/radar?ad=${encodeURIComponent(ad.id)}` })));
}

/** Up to `count` winners from the competitors this person watches. Empty when they watch none or none qualify. */
export async function competitorReferences(userId: string, count: number): Promise<CompetitorScan> {
  const competitors = await listWatched(userId);
  const ads = await listRadarAdsWithStructure(competitors);
  const winners = pickWinners(ads, count);
  const structures = await Promise.all(winners.map(({ ad }) => structureOf(ad)));
  const why = new Map<string, string>();
  const references = winners.map(({ ad, signal }, index) => {
    const reasons = signal.reasons.join(", ");
    const line = reasons ? reasons.charAt(0).toUpperCase() + reasons.slice(1) : "";
    if (line) why.set(ad.id, line);
    return { ...asReference(ad, structures[index]), href: `/radar?ad=${encodeURIComponent(ad.id)}`, why: line || undefined };
  });
  return { scanned: ads.length, competitors: new Set(ads.map((ad) => ad.competitorId)).size, references, why };
}
