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
  visualElements: string | null;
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
    visualElements: ad.visualElements ?? null,
    visualDescription: ad.visualDescription?.slice(0, 400) ?? null,
    ctaType: ad.ctaType,
    textDensity: ad.textDensity,
    offerType: ad.offerType,
    funnelStage: ad.funnelStage,
    headlineWords: headline ? headline.split(/\s+/).length : null,
    usesNumber: /\d/.test(headline ?? ""),
  };
}

/**
 * Pick one library ad per variant. The best matches come first, one per brand, and when the
 * person left the ad type open the picks spread across archetypes.
 */
export function pickReferences(ads: Ad[], input: { brief: string; kit: BrandKit | null; format: AdFormat; request: AdRequest; count: number; seed: string }): ReferenceAd[] {
  const random = seeded(input.seed);
  const ranked = ads
    .filter((ad) => ad.reviewStatus !== "rejected" && ad.archetypeNo != null && (ad.layout || ad.visualDescription))
    .map((ad) => ({ ad, score: scoreAd(ad, input) + random() * 1.5 }))
    .sort((a, b) => b.score - a.score);
  const picked: Ad[] = [];
  const brands = new Set<string>();
  const archetypes = new Set<number>();
  const spread = input.request.archetypeNo == null;
  for (const pass of [true, false]) {
    for (const { ad } of ranked.slice(0, 120)) {
      if (picked.length >= input.count) break;
      if (picked.includes(ad)) continue;
      const brand = ad.company.toLowerCase();
      if (brands.has(brand)) continue;
      if (pass && spread && ad.archetypeNo != null && archetypes.has(ad.archetypeNo)) continue;
      picked.push(ad);
      brands.add(brand);
      if (ad.archetypeNo != null) archetypes.add(ad.archetypeNo);
    }
  }
  return picked.map(toReference);
}

/** Model instruction for one variant built on a library reference. */
export function referenceBrief(reference: ReferenceAd): string {
  return [
    "Base this ad on the structure of a proven B2B ad from the library.",
    "Copy the structure only. Never reuse the reference brand, its product, its numbers, or its wording.",
    `Archetype number: ${reference.archetypeNo ?? "unknown"}.`,
    `Hook type: ${reference.hookType || "unspecified"}.`,
    `Layout: ${reference.layout || "unspecified"}.`,
    reference.headlineWords ? `Headline length: about ${reference.headlineWords} words${reference.usesNumber ? ", built around a number from the brand's own proof" : ""}.` : "",
    `Text density: ${reference.textDensity || "unspecified"}.`,
    `CTA type: ${reference.ctaType || "unspecified"}.`,
    `Visual approach: ${reference.visualDescription || reference.visualElements || "unspecified"}.`,
  ].filter(Boolean).join(" ");
}
