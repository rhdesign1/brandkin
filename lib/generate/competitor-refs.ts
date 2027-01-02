import type { LeakSource } from "@/lib/generate/leak";
import type { ReferenceAd } from "@/lib/generate/references";
import { familyOf } from "@/lib/render/families";
import { listRadarAdsWithStructure, listWatched, radarStorage, saveStructure } from "@/lib/radar/store";
import { categoryOf, type Category, type ReadAd } from "@/lib/radar/category";
import { readRadarAd } from "@/lib/radar/reading";
import type { RadarAd, RadarStructure } from "@/lib/radar/types";
import { previewSrc } from "@/lib/preview";

/**
 * Competitors' ads the person picked, as references for a run. The Radar never puts one in on its own.
 * Like library references they lend structure only:
 * the structure read from each ad is checked to hold none of its brand, wording or numbers (lib/radar/structure.ts),
 * and the brief built from it names none of them (referenceBrief).
 */

/** Reading a picture takes about 15 seconds. The person picked this very ad, so the run waits for it, but no longer than this. */
const READ_TIMEOUT_MS = 24_000;

async function structureOf(ad: RadarAd & { structure: RadarStructure | null }): Promise<RadarStructure> {
  if (ad.structure) return ad.structure;
  const read = await Promise.race([
    readRadarAd(ad, READ_TIMEOUT_MS),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), READ_TIMEOUT_MS + 2_000)),
  ]);
  if (!read) return { archetypeNo: null, hookType: null, layout: null, textDensity: null, ctaType: null, visualDescription: null };
  // Kept, so the next run and Remix read it for free.
  void saveStructure(ad.id, read).catch(() => undefined);
  return read;
}

function asReference(ad: RadarAd, structure: RadarStructure): ReferenceAd {
  const built = { archetypeNo: structure.archetypeNo, layout: structure.layout, blueprint: structure.blueprint ?? null };
  return {
    family: familyOf(built),
    built,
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

/**
 * The structure of competitors' ads the person picked. Only ads of competitors they watch come back. `words` is what those
 * ads say, for checking that a new ad repeats none of it.
 */
export async function pickedRadarReferences(userId: string, ids: string[]): Promise<{ references: ReferenceAd[]; words: LeakSource[] }> {
  if (!ids.length) return { references: [], words: [] };
  const wanted = new Set(ids);
  const ads = (await listRadarAdsWithStructure(await listWatched(userId))).filter((ad) => wanted.has(ad.id));
  return {
    references: await Promise.all(ads.map(async (ad) => ({ ...asReference(ad, await structureOf(ad)), href: `/radar?ad=${encodeURIComponent(ad.id)}` }))),
    words: ads.map((ad) => ({ company: ad.company, texts: [ad.headline, ad.introText] })),
  };
}

const thumbOf = (key: string) => previewSrc(key);

/** What this person's competitors do, for one type of ad, and what they say. The lines are for checking new ads against, never for a prompt. */
export async function watchedCategory(userId: string, type: number | null): Promise<{ category: Category | null; words: LeakSource[] }> {
  if (!radarStorage()) return { category: null, words: [] };
  const ads: ReadAd[] = await listWatched(userId).then(listRadarAdsWithStructure).catch(() => []);
  return {
    category: type === null ? null : categoryOf(ads, type, thumbOf),
    words: ads.map((ad) => ({ company: ad.company, texts: [ad.headline] })),
  };
}
