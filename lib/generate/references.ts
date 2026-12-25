import type { Blueprint } from "@/lib/blueprint/shape";
import type { BlueprintRow } from "@/lib/blueprint/store";
import { safeDescription } from "@/lib/generate/leak";
import { fitting, lacks, type Stock } from "@/lib/generate/readiness";
import type { Ad } from "@/lib/types";
import { tasteBoost, type Taste } from "@/lib/generate/taste";
import { FAMILIES, familyOf, type Built, type FamilyId } from "@/lib/render/families";
import type { AdFormat, BrandKit } from "@/lib/generate/types";
import type { Tilt } from "@/lib/radar/category";

/** What the person asked for before a run. Every field is optional: empty means Adkin chooses. */
export type AdRequest = {
  goal: string | null;
  archetypeNo: number | null;
};

/** Goals offered in the composer. Each maps to the library's offer_type values. */
export const GOALS: { id: string; label: string; offerTypes: string[]; funnel: string[] }[] = [
  { id: "awareness", label: "Brand awareness", offerTypes: ["none_brand"], funnel: ["awareness"] },
  { id: "demo", label: "Book a demo", offerTypes: ["demo"], funnel: ["conversion", "consideration"] },
  { id: "trial", label: "Free trial", offerTypes: ["free_trial"], funnel: ["conversion"] },
  { id: "lead", label: "Lead magnet", offerTypes: ["gated_content", "template_tool"], funnel: ["consideration"] },
  { id: "event", label: "Webinar or event", offerTypes: ["webinar_event"], funnel: ["consideration", "awareness"] },
  { id: "launch", label: "Product launch", offerTypes: ["product_launch"], funnel: ["awareness", "consideration"] },
];

export function goalById(id: string | null | undefined) {
  return GOALS.find((goal) => goal.id === id) ?? null;
}

/**
 * Structure of one library ad, as the model may see it. The reference brand, its wording,
 * its numbers, and its image stay out, so a generated ad cannot copy them.
 */
export type ReferenceAd = {
  id: string;
  company: string;
  storageKey: string | null;
  archetypeNo: number | null;
  hookType: string | null;
  layout: string | null;
  visualDescription: string | null;
  ctaType: string | null;
  textDensity: string | null;
  offerType: string | null;
  funnelStage: string | null;
  headlineWords: number | null;
  usesNumber: boolean;
  /** Which layout draws it, and what is known of how it is built: codes and, once read, its zones. Never words or pictures. */
  family: FamilyId;
  built: Built & { backgroundStyle?: string | null };
  /** A competitor's ad opens in the Radar; library ads leave this out. Never sent to a model. */
  href?: string;
  /** Why a competitor's ad counts as a winner. Never sent to a model. */
  why?: string;
};

const STOP = new Set(["the", "and", "for", "with", "our", "your", "you", "that", "this", "from", "into", "about", "ad", "ads", "make", "create", "want", "new", "a", "an", "to", "of", "in", "on", "is", "it", "we", "my"]);

function words(text: string | null | undefined): string[] {
  return (text ?? "").toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2 && !STOP.has(word));
}

function seeded(seed: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i += 1) state = Math.imul(state ^ seed.charCodeAt(i), 16777619) >>> 0;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507) >>> 0;
    state = Math.imul(state ^ (state >>> 13), 3266489909) >>> 0;
    return ((state ^= state >>> 16) >>> 0) / 4294967296;
  };
}

function isStatic(format: AdFormat): boolean {
  return !/video/i.test(format.label);
}

/** Score one library ad against the request. Higher is closer. */
export function scoreAd(ad: Ad, input: { brief: string; kit: BrandKit | null; format: AdFormat; request: AdRequest }): number {
  let score = 0;
  const { request } = input;
  if (request.archetypeNo != null) {
    if (ad.archetypeNo === request.archetypeNo) score += 6;
    else if (ad.secondaryArchetype === request.archetypeNo) score += 2.5;
    else score -= 4;
  }
  const goal = goalById(request.goal);
  if (goal) {
    if (ad.offerType && goal.offerTypes.includes(ad.offerType)) score += 4;
    if (ad.funnelStage && goal.funnel.includes(ad.funnelStage)) score += 1.5;
  }
  if (ad.platform === input.format.platform) score += 2;
  if (isStatic(input.format) && ad.format === "single image") score += 1;
  if (!isStatic(input.format) && ad.format === "video") score += 1;
  const topic = new Set([...words(input.brief), ...words(input.kit?.category), ...words(input.kit?.audience)]);
  if (topic.size) {
    const text = new Set([...words(ad.industry), ...words(ad.hook), ...words(ad.ocrText), ...words(ad.visualDescription)]);
    let overlap = 0;
    for (const word of topic) if (text.has(word)) overlap += 1;
    score += Math.min(3, overlap * 0.75);
  }
  if (ad.layout) score += 0.5;
  if (ad.visualDescription) score += 0.5;
  if (ad.qualityScore != null) score += (ad.qualityScore - 3) * 0.6;
  return score;
}

/** `blueprint` is how the ad was read to be built, once it was. */
export function toReference(ad: Ad, blueprint: Blueprint | null = null): ReferenceAd {
  const headline = ad.hook?.trim() || null;
  const built = { archetypeNo: ad.archetypeNo, layout: ad.layout, visualTags: ad.visualTags ?? [], backgroundStyle: ad.backgroundStyle ?? null, blueprint };
  return {
    family: familyOf(built),
    built,
    id: ad.id,
    company: ad.company,
    storageKey: ad.storageKey ?? null,
    archetypeNo: ad.archetypeNo,
    hookType: ad.hookType,
    layout: ad.layout,
    visualDescription: safeDescription(ad.visualDescription, { company: ad.company, texts: [ad.hook, ad.ocrText, ad.introText] }),
    ctaType: ad.ctaType,
    textDensity: ad.textDensity,
    offerType: ad.offerType,
    funnelStage: ad.funnelStage,
    headlineWords: headline ? headline.split(/\s+/).length : null,
    usesNumber: /\d/.test(headline ?? ""),
  };
}

/** An ad worth building on: well made, with nothing broken in it, by the reading of its picture. */
const CRAFT = 7;

/** Was this ad's build read, and did nobody mark the reading as wrong? */
export function readBlueprint(row: BlueprintRow | undefined): Blueprint | null {
  if (!row?.blueprint || (row.status !== "extracted" && row.status !== "verified")) return null;
  // The type in the row is the one that stands: a person's, where they gave one. The layout is then chosen by it, as it was when the row was saved.
  return row.archetype_no && row.archetype_no !== row.blueprint.archetypeNo ? { ...row.blueprint, archetypeNo: row.archetype_no } : row.blueprint;
}

/** What the picks may lean on beyond the library's tags. Each part may be missing. */
export type PickHelp = {
  /** How each ad is built, by its id. */
  blueprints?: Map<string, BlueprintRow>;
  /** What the brand has, so an ad it cannot fill does not come first. */
  stock?: Stock;
  /** How near each ad's idea is to the brief, 0 to 1. */
  near?: Map<string, number>;
  /** The category's most common opening and layout: to lean on, or to keep away from. */
  tilt?: Tilt | null;
  /** What people did with earlier ads. */
  taste?: Taste | null;
};

/**
 * Pick one library ad per variant. With an ad type chosen only ads of that type count, and other types fill in only where
 * the library has too few. The best matches come first, one per brand; near the top the picks also differ in layout (and in
 * type, when it is open), so four ads do not look alike.
 */
export function pickReferences(ads: Ad[], input: { brief: string; kit: BrandKit | null; format: AdFormat; request: AdRequest; count: number; seed: string } & PickHelp): ReferenceAd[] {
  const random = seeded(input.seed);
  const wanted = input.request.archetypeNo;
  const { blueprints, stock, near, tilt, taste } = input;
  const fills = (ad: Ad) => {
    if (!stock) return true;
    const read = readBlueprint(blueprints?.get(ad.id));
    const { family } = toReference(ad, read);
    const fit = fitting(family, stock, input.brief);
    // An ad built around a photo can be followed with the brand's own picture or screen in the photo's place.
    const filled = fit === family || (FAMILIES[family].picture && (fit === "ui_crop" || FAMILIES[fit].picture));
    return filled && !lacks(read?.requires ?? [], stock, input.brief).length;
  };
  const extra = (ad: Ad) => {
    const row = blueprints?.get(ad.id);
    const read = readBlueprint(row);
    return (read ? 1 + ((row?.craft_score ?? CRAFT) - CRAFT) * 0.5 + (row?.status === "verified" ? 1 : 0) : 0) + (near?.get(ad.id) ?? 0) * 4;
  };
  const usual = (ad: Ad) => {
    const read = readBlueprint(blueprints?.get(ad.id));
    return { layout: Boolean(tilt?.layout) && (read?.layoutCode ?? ad.layout) === tilt?.layout, hook: Boolean(tilt?.hook) && (read?.copy.hookType ?? ad.hookType) === tilt?.hook };
  };
  const leaning = (ad: Ad) => {
    if (!tilt) return 0;
    const same = usual(ad);
    return ((same.layout ? 3 : 0) + (same.hook ? 2 : 0)) * (tilt.lean === "follow" ? 1 : -1);
  };
  const liked = (ad: Ad) => (taste ? tasteBoost(taste, { id: ad.id, family: toReference(ad, readBlueprint(blueprints?.get(ad.id))).family, type: ad.archetypeNo }, wanted != null) : 0);
  const ranked = ads
    .filter((ad) => ad.reviewStatus !== "rejected" && !/video/i.test(ad.format ?? "") && ad.archetypeNo != null && (ad.layout || ad.visualDescription))
    // One read as poorly made, or as wrong, is no example. One not read yet still counts by its tags.
    .filter((ad) => { const row = blueprints?.get(ad.id); return !row || (row.status !== "wrong" && row.status !== "rejected" && (row.craft_score ?? CRAFT) >= CRAFT); })
    .map((ad) => ({ ad, score: scoreAd(ad, input) + extra(ad) + leaning(ad) + liked(ad) + random() * 1.5 }))
    .sort((a, b) => b.score - a.score)
    .map(({ ad }) => ad);
  // Where the reading of an ad's picture says another type than its tag, one of the two is wrong: such an ad is no example of the type asked for while others are there.
  const agrees = (ad: Ad) => { const row = blueprints?.get(ad.id); return !row?.blueprint || (row.archetype_no ?? row.blueprint.archetypeNo) === ad.archetypeNo; };
  const tagged = wanted == null ? ranked : ranked.filter((ad) => ad.archetypeNo === wanted);
  const same = wanted == null ? ranked : [...tagged.filter(agrees), ...tagged.filter((ad) => !agrees(ad))];
  // To stand out, the layout the whole category uses is left out, as long as enough others are there.
  const apart = tilt?.lean === "counter" ? same.filter((ad) => !usual(ad).layout) : same;
  const typed = apart.length >= input.count ? apart : same;
  // An ad whose layout the brand can fill comes before one it would have to change.
  const ready = new Set(typed.filter(fills));
  const ofType = [...typed.filter((ad) => ready.has(ad)), ...typed.filter((ad) => !ready.has(ad))];
  const picked: Ad[] = [];
  const brandOf = (ad: Ad) => ad.company.toLowerCase();
  const known = (ad: Ad) => readBlueprint(blueprints?.get(ad.id));
  const kindOf = (ad: Ad) => (wanted == null ? String(ad.archetypeNo) : familyOf({ archetypeNo: ad.archetypeNo, layout: ad.layout, visualTags: ad.visualTags ?? [], blueprint: known(ad) }));
  const newBrand = (ad: Ad) => !picked.some((item) => brandOf(item) === brandOf(ad));
  const newKind = (ad: Ad) => !picked.some((item) => kindOf(item) === kindOf(ad));
  const take = (from: Ad[], fits: (ad: Ad) => boolean) => {
    for (const ad of from) if (picked.length < input.count && !picked.includes(ad) && fits(ad)) picked.push(ad);
  };
  // A layout of its own is worth a slightly weaker match, not a poor one.
  take(ofType.slice(0, wanted == null ? 120 : 24), (ad) => newBrand(ad) && newKind(ad));
  take(ofType, newBrand);
  take(ofType, () => true);
  take(ranked, newBrand);
  return picked.map((ad) => toReference(ad, known(ad)));
}

/** Model instruction for one variant built on a library reference. */
export function referenceBrief(reference: ReferenceAd): string {
  return [
    "Base this ad on the structure of a proven B2B ad.",
    "Copy the structure only. Never reuse the reference brand, its product, its numbers, or its wording.",
    `Archetype number: ${reference.archetypeNo ?? "unknown"}.`,
    `Hook type: ${reference.hookType || "unspecified"}.`,
    `Layout: ${reference.layout || "unspecified"}.`,
    reference.headlineWords ? `Headline length: about ${reference.headlineWords} words${reference.usesNumber ? ", built around a number from the brand's own proof" : ""}.` : "",
    `Text density: ${reference.textDensity || "unspecified"}.`,
    `CTA type: ${reference.ctaType || "unspecified"}.`,
    `Visual approach: ${reference.visualDescription || "unspecified"}.`,
  ].filter(Boolean).join(" ");
}
