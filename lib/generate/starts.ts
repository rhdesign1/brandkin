import { readOne } from "@/lib/blueprint/batch";
import { readable } from "@/lib/blueprint/plan";
import type { Blueprint } from "@/lib/blueprint/shape";
import { knownBlueprints, type BlueprintRow } from "@/lib/blueprint/store";
import { embed } from "@/lib/embed";
import { defaultFilters } from "@/lib/filters";
import { pickedRadarReferences } from "@/lib/generate/competitor-refs";
import type { Guard } from "@/lib/generate/concept";
import { judgeReady } from "@/lib/generate/judge";
import { namesCompany, namesOf, type LeakSource } from "@/lib/generate/leak";
import type { Stock } from "@/lib/generate/readiness";
import { pickReferences, readBlueprint, toReference, type AdRequest, type ReferenceAd } from "@/lib/generate/references";
import type { Taste } from "@/lib/generate/taste";
import type { AdFormat, BrandKit } from "@/lib/generate/types";
import { supabaseConfigured } from "@/lib/auth";
import type { Tilt } from "@/lib/radar/category";
import { canOpenAd } from "@/lib/search";
import { loadAds } from "@/lib/store";
import type { Ad } from "@/lib/types";
import { supabaseRest } from "@/lib/supabase-rest";

/** The ads a run may start from: the ones the person picked, or the library's best for a type. */

/** Reading a picture takes about 15 seconds. The person picked this very ad, so the run waits for it, but no longer than this. */
const READ_WAIT_MS = 26_000;

/**
 * How a picked library ad is built. One nobody has read yet is read now: without it the new ads could follow only its
 * tags, and an ad tagged "before / after" that is one line over a chart came back as two columns of points.
 */
export async function builtOf(ad: Ad, known: Map<string, BlueprintRow>, read: typeof readOne = readOne): Promise<Blueprint | null> {
  const kept = readBlueprint(known.get(ad.id));
  // A reading a person marked as wrong stays wrong: it is not asked for again here.
  if (kept || known.get(ad.id)?.status === "wrong" || known.get(ad.id)?.status === "rejected") return kept;
  if (!readable([ad]).length || !judgeReady()) return null;
  return Promise.race([read(ad, known, READ_WAIT_MS), new Promise<null>((resolve) => setTimeout(() => resolve(null), READ_WAIT_MS + 2_000))]).catch(() => null);
}

/** Ads the person picked, each lending its structure: library ids, and `radar-<id>` for competitors' ads. In the picked order. */
export async function pickedStarts(userId: string, ids: string[], /** Read now how an unread ad is built. Off where only its picture and words are wanted. */ readNow = true): Promise<{ references: ReferenceAd[]; words: LeakSource[] }> {
  if (!ids.length) return { references: [], words: [] };
  const [radar, { ads }, blueprints] = await Promise.all([
    pickedRadarReferences(userId, ids.filter((id) => id.startsWith("radar-")).map((id) => id.slice(6))).catch(() => ({ references: [], words: [] })),
    loadAds(),
    knownBlueprints(),
  ]);
  const own = ids.filter((id) => !id.startsWith("radar-")).flatMap((id) => ads.find((ad) => ad.id === id && canOpenAd(ad, defaultFilters())) ?? []);
  const built = new Map(await Promise.all(own.map(async (ad) => [ad.id, readNow ? await builtOf(ad, blueprints) : readBlueprint(blueprints.get(ad.id))] as const)));
  return {
    references: ids.flatMap((id): ReferenceAd[] => {
      if (id.startsWith("radar-")) return radar.references.filter((item) => item.id === id.slice(6));
      return own.filter((ad) => ad.id === id).map((ad) => toReference(ad, built.get(ad.id) ?? null));
    }),
    words: [...radar.words, ...own.map((ad) => ({ company: ad.company, texts: [ad.hook, ad.ocrText, ad.introText] }))],
  };
}

/** How near the ideas of the read ads are to the brief. Empty without a brief, a key or anything to compare with. */
async function nearIdeas(brief: string, type: number | null): Promise<Map<string, number>> {
  if (brief.trim().length < 12 || !supabaseConfigured()) return new Map();
  try {
    const vector = (await embed([brief], 2_500))?.[0];
    if (!vector) return new Map();
    const { data } = await supabaseRest<{ ad_id: string; similarity: number }[]>("rpc/match_ad_blueprints", { method: "POST", body: JSON.stringify({ query: JSON.stringify(vector), wanted_type: type, how_many: 60 }) });
    return new Map(data.map((row) => [row.ad_id, Number(row.similarity)]));
  } catch {
    return new Map();
  }
}

/** The library's best ads for what was asked, one per new ad, that this brand can fill. */
export async function libraryStarts(input: { brief: string; kit: BrandKit | null; stock: Stock; format: AdFormat; request: AdRequest; count: number; seed: string; tilt?: Tilt | null; taste?: Taste | null }): Promise<{ references: ReferenceAd[]; words: LeakSource[] }> {
  const [{ ads }, blueprints] = await Promise.all([loadAds(), knownBlueprints()]);
  const near = blueprints.size ? await nearIdeas(input.brief, input.request.archetypeNo) : undefined;
  const references = pickReferences(ads.filter((ad) => canOpenAd(ad, defaultFilters())), { ...input, blueprints, near });
  const chosen = new Set(references.map((item) => item.id));
  return { references, words: ads.filter((ad) => chosen.has(ad.id)).map((ad) => ({ company: ad.company, texts: [ad.hook, ad.ocrText, ad.introText] })) };
}

/** What a new ad may not say: the names of the ads it follows and of competitors, and four words in a row of theirs. A name the brief itself uses is allowed. */
export function guardFor(words: LeakSource[], kit: BrandKit | null, brief: string): Guard {
  const own = kit?.name ?? "";
  const allowed = [own, brief, ...(kit?.business.customers ?? []), ...(kit?.business.products.map((item) => item.name) ?? [])].join(" · ");
  const names = [...words.map((item) => item.company), ...(kit?.business.competitors.map((item) => item.name) ?? [])].flatMap(namesOf);
  return {
    names: [...new Set(names)].filter((name) => !namesCompany(allowed, name)),
    texts: words.flatMap((item) => item.texts).filter((text): text is string => Boolean(text)),
  };
}
