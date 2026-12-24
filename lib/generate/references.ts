import { layoutFor } from "@/lib/generate/layouts";
import { safeDescription } from "@/lib/generate/leak";
import type { Ad } from "@/lib/types";
import type { AdFormat, BrandKit } from "@/lib/generate/types";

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

export function toReference(ad: Ad): ReferenceAd {
  const headline = ad.hook?.trim() || null;
  return {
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

/**
 * Pick one library ad per variant. With an ad type chosen only ads of that type count, and other types fill in only where
 * the library has too few. The best matches come first, one per brand; near the top the picks also differ in layout (and in
 * type, when it is open), so four ads do not look alike.
 */
export function pickReferences(ads: Ad[], input: { brief: string; kit: BrandKit | null; format: AdFormat; request: AdRequest; count: number; seed: string }): ReferenceAd[] {
  const random = seeded(input.seed);
  const wanted = input.request.archetypeNo;
  const ranked = ads
    .filter((ad) => ad.reviewStatus !== "rejected" && !/video/i.test(ad.format ?? "") && ad.archetypeNo != null && (ad.layout || ad.visualDescription))
    .map((ad) => ({ ad, score: scoreAd(ad, input) + random() * 1.5 }))
    .sort((a, b) => b.score - a.score)
    .map(({ ad }) => ad);
  const ofType = wanted == null ? ranked : ranked.filter((ad) => ad.archetypeNo === wanted);
  const picked: Ad[] = [];
  const brandOf = (ad: Ad) => ad.company.toLowerCase();
  const kindOf = (ad: Ad) => (wanted == null ? String(ad.archetypeNo) : layoutFor(ad.archetypeNo, ad.layout));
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
  return picked.map(toReference);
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
