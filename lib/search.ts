import { admittedToLibrary } from "@/lib/approval";
import { isSlop } from "@/lib/slop";
import { clearFacet, serialize } from "@/lib/filters";
import { FACET_KEYS, PAGE_SIZE, type Ad, type FacetCount, type FacetKey, type Filters, type LibraryAd, type QueryResult } from "@/lib/types";

type Scored = { ad: Ad; textScore: number };

function includesAny(tags: string[], selected: string[]): boolean {
  return selected.some((value) => tags.includes(value));
}

function single(value: string | null | undefined, selected: string[], mode: "any" | "none"): boolean {
  if (selected.length === 0) return true;
  const hit = value != null && value !== "" && selected.includes(value);
  return mode === "none" ? !hit : hit;
}

function multi(tags: string[], selected: string[], mode: "any" | "all" | "none"): boolean {
  if (selected.length === 0) return true;
  if (mode === "all") return selected.every((value) => tags.includes(value));
  if (mode === "none") return !includesAny(tags, selected);
  return includesAny(tags, selected);
}

export function isUntagged(ad: Ad, facet: string): boolean {
  switch (facet) {
    case "archetype":
      return ad.archetypeNo == null && ad.secondaryArchetype == null;
    case "hook_type":
      return !ad.hookType && !ad.hookType2;
    case "industry_code":
      return !ad.industryCode;
    case "platform":
      return !ad.platform;
    case "format":
      return !ad.format;
    case "layout":
      return !ad.layout;
    case "offer_type":
      return !ad.offerType;
    case "funnel_stage":
      return !ad.funnelStage;
    case "cta_type":
      return !ad.ctaType;
    case "background_style":
      return !ad.backgroundStyle;
    case "typography_style":
      return !ad.typographyStyle;
    case "text_density":
      return !ad.textDensity;
    case "video_style":
      return !ad.videoStyle;
    case "aspect_ratio":
      return !ad.aspectRatio;
    case "advertiser_stage":
      return !ad.advertiserStage;
    case "visual_tags":
      return ad.visualTags.length === 0;
    case "tone_tags":
      return ad.toneTags.length === 0;
    case "proof_tags":
      return ad.proofTags.length === 0;
    case "persona_tags":
      return ad.personaTags.length === 0;
    case "color_tags":
      return ad.colorTags.length === 0;
    case "quality_flags":
      return ad.qualityFlags.length === 0;
    default:
      return false;
  }
}

function facetValue(ad: Ad, facet: string): string | null {
  switch (facet) {
    case "archetype":
      return ad.archetypeNo == null ? null : String(ad.archetypeNo);
    case "hook_type":
      return ad.hookType;
    case "industry_code":
      return ad.industryCode;
    case "platform":
      return ad.platform;
    case "format":
      return ad.format;
    case "layout":
      return ad.layout;
    case "offer_type":
      return ad.offerType;
    case "funnel_stage":
      return ad.funnelStage;
    case "cta_type":
      return ad.ctaType;
    case "background_style":
      return ad.backgroundStyle;
    case "typography_style":
      return ad.typographyStyle;
    case "text_density":
      return ad.textDensity;
    case "video_style":
      return ad.videoStyle;
    case "aspect_ratio":
      return ad.aspectRatio;
    case "advertiser_stage":
      return ad.advertiserStage;
    default:
      return null;
  }
}

function facetValues(ad: Ad, facet: string): string[] {
  if (facet === "archetype") {
    const values: string[] = [];
    if (ad.archetypeNo != null) values.push(String(ad.archetypeNo));
    if (ad.secondaryArchetype != null && ad.secondaryArchetype !== ad.archetypeNo) {
      values.push(String(ad.secondaryArchetype));
    }
    return values;
  }
  if (facet === "hook_type") {
    const values: string[] = [];
    if (ad.hookType) values.push(ad.hookType);
    if (ad.hookType2 && ad.hookType2 !== ad.hookType) values.push(ad.hookType2);
    return values;
  }
  const many: Record<string, string[]> = {
    visual_tags: ad.visualTags,
    tone_tags: ad.toneTags,
    proof_tags: ad.proofTags,
    persona_tags: ad.personaTags,
    color_tags: ad.colorTags,
    quality_flags: ad.qualityFlags,
  };
  if (facet in many) return many[facet];
  const singleValue = facetValue(ad, facet);
  return singleValue ? [singleValue] : [];
}

export function textScore(ad: Ad, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const fields: [string | null, number][] = [
    [ad.hook, 6],
    [ad.company, 5],
    [ad.ocrText, 4],
    [ad.introText, 3],
    [ad.industry, 3],
    [ad.cta, 2],
    [ad.visualElements, 2],
    [ad.visualDescription, 2],
    [ad.notes, 1],
  ];
  const blobs = fields.map(([text]) => (text ?? "").toLowerCase());
  const tokens = q.split(/\s+/).filter(Boolean);
  if (!tokens.every((token) => blobs.some((blob) => blob.includes(token)))) return 0;
  let score = 0;
  for (const [text, weight] of fields) {
    const hay = (text ?? "").toLowerCase();
    if (!hay) continue;
    if (hay.includes(q)) score += weight * 4;
    for (const token of tokens) if (hay.includes(token)) score += weight;
  }
  return score;
}

/** A direct link may open this ad. Rejected ads stay closed unless the review filter includes them. */
export function canOpenAd(ad: Ad, filters: Pick<Filters, "review" | "includeSlop">): boolean {
  if (!admittedToLibrary(ad)) return false;
  if (!filters.includeSlop && isSlop(ad.slopScore)) return false;
  if (ad.reviewStatus !== "rejected") return true;
  return filters.review.includes("rejected");
}

export function matches(ad: Ad, filters: Filters): boolean {
  if (!admittedToLibrary(ad)) return false;
  if (!filters.includeSlop && isSlop(ad.slopScore)) return false;
  if (filters.review.length) {
    if (!filters.review.includes(ad.reviewStatus)) return false;
  } else if (ad.reviewStatus === "rejected") {
    return false;
  }
  if (!filters.includeFlagged && filters.flag.length === 0) {
    if (ad.qualityFlags.includes("low_res") || ad.qualityFlags.includes("text_unreadable")) return false;
  }
  if (filters.archetype.length) {
    const hit =
      (ad.archetypeNo != null && filters.archetype.includes(ad.archetypeNo)) ||
      (ad.secondaryArchetype != null && filters.archetype.includes(ad.secondaryArchetype));
    if (filters.archetypeMode === "none" ? hit : !hit) return false;
  }
  if (filters.hook.length) {
    const hit =
      (ad.hookType != null && filters.hook.includes(ad.hookType)) ||
      (ad.hookType2 != null && filters.hook.includes(ad.hookType2));
    if (filters.hookMode === "none" ? hit : !hit) return false;
  }
  if (!single(ad.industryCode, filters.industry, filters.industryMode)) return false;
  if (!single(ad.platform, filters.platform, filters.platformMode)) return false;
  if (!single(ad.format, filters.format, filters.formatMode)) return false;
  if (!single(ad.layout, filters.layout, filters.layoutMode)) return false;
  if (!single(ad.offerType, filters.offer, filters.offerMode)) return false;
  if (!single(ad.funnelStage, filters.funnel, filters.funnelMode)) return false;
  if (!single(ad.ctaType, filters.cta, filters.ctaMode)) return false;
  if (!single(ad.backgroundStyle, filters.background, filters.backgroundMode)) return false;
  if (!single(ad.typographyStyle, filters.typography, filters.typographyMode)) return false;
  if (!single(ad.textDensity, filters.density, filters.densityMode)) return false;
  if (!single(ad.videoStyle, filters.video, filters.videoMode)) return false;
  if (!single(ad.aspectRatio, filters.aspect, filters.aspectMode)) return false;
  if (!single(ad.advertiserStage, filters.stage, filters.stageMode)) return false;
  if (!multi(ad.visualTags, filters.visual, filters.visualMode)) return false;
  if (!multi(ad.toneTags, filters.tone, filters.toneMode)) return false;
  if (!multi(ad.proofTags, filters.proof, filters.proofMode)) return false;
  if (!multi(ad.personaTags, filters.persona, filters.personaMode)) return false;
  if (!multi(ad.colorTags, filters.color, filters.colorMode)) return false;
  if (!multi(ad.qualityFlags, filters.flag, filters.flagMode)) return false;
  if (filters.minRun != null && (ad.runDays == null || ad.runDays < filters.minRun)) return false;
  if (filters.minQuality != null && (ad.qualityScore == null || ad.qualityScore < filters.minQuality)) return false;
  if (filters.company && !ad.company.toLowerCase().includes(filters.company.toLowerCase())) return false;
  if (filters.untagged && !isUntagged(ad, filters.untagged)) return false;
  if (filters.q && textScore(ad, filters.q) === 0) return false;
  return true;
}

function tokens(text: string): Set<string> {
  return new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((token) => token.length > 2));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let intersection = 0;
  for (const value of a) if (b.has(value)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
}

function textBlob(ad: Ad): string {
  return [ad.hook, ad.ocrText, ad.introText, ad.visualDescription, ad.notes, ad.cta].filter(Boolean).join(" ");
}

export function similarity(a: Ad, b: Ad, axis: Filters["axis"]): number {
  if (axis === "text") return jaccard(tokens(textBlob(a)), tokens(textBlob(b)));
  if (axis === "visual") {
    let score = jaccard(new Set(a.colorTags), new Set(b.colorTags)) * 0.35;
    score += jaccard(new Set(a.visualTags), new Set(b.visualTags)) * 0.35;
    if (a.backgroundStyle && a.backgroundStyle === b.backgroundStyle) score += 0.2;
    if (a.typographyStyle && a.typographyStyle === b.typographyStyle) score += 0.1;
    return score;
  }
  let score = 0;
  if (a.archetypeNo != null && b.archetypeNo != null) {
    if (a.archetypeNo === b.archetypeNo) score += 0.4;
    else if (a.archetypeNo === b.secondaryArchetype || a.secondaryArchetype === b.archetypeNo) score += 0.2;
  }
  if (a.layout && a.layout === b.layout) score += 0.25;
  if (a.hookType && (a.hookType === b.hookType || a.hookType === b.hookType2)) score += 0.2;
  score += jaccard(new Set(a.visualTags), new Set(b.visualTags)) * 0.25;
  return score;
}

function contrast(a: Ad, b: Ad): number {
  let score = 0;
  if (a.archetypeNo != null && a.archetypeNo === b.archetypeNo) score += 0.45;
  if (a.backgroundStyle && a.backgroundStyle === b.backgroundStyle) score += 0.25;
  if (a.company.toLowerCase() === b.company.toLowerCase()) score += 0.35;
  score += jaccard(new Set(a.visualTags), new Set(b.visualTags)) * 0.2;
  return Math.min(1, score);
}

export function briefPick(ads: Ad[], count = 6): Ad[] {
  const pool = [...ads];
  const selected: Ad[] = [];
  while (selected.length < count && pool.length) {
    let bestIndex = 0;
    let bestScore = -Infinity;
    for (let index = 0; index < pool.length; index += 1) {
      const candidate = pool[index];
      const relevance = ((candidate.qualityScore ?? 2) / 5) + (candidate.archetypeNo ? 0.08 : 0) + (candidate.hook ? 0.04 : 0);
      let nearest = 0;
      for (const chosen of selected) nearest = Math.max(nearest, contrast(candidate, chosen));
      const score = relevance - 0.75 * nearest;
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    }
    selected.push(pool.splice(bestIndex, 1)[0]);
  }
  return selected;
}

function compareAds(a: Scored, b: Scored, filters: Filters): number {
  if (filters.sort === "quality") {
    return (b.ad.qualityScore ?? -1) - (a.ad.qualityScore ?? -1) || a.ad.id.localeCompare(b.ad.id);
  }
  if (filters.sort === "run_days") {
    return (
      (b.ad.runDays ?? -1) - (a.ad.runDays ?? -1) ||
      (b.ad.qualityScore ?? -1) - (a.ad.qualityScore ?? -1) ||
      a.ad.id.localeCompare(b.ad.id)
    );
  }
  if (filters.sort === "newest") {
    return b.ad.dateAdded.localeCompare(a.ad.dateAdded) || a.ad.id.localeCompare(b.ad.id);
  }
  const byText = b.textScore - a.textScore;
  if (byText) return byText;
  const archRank = (ad: Ad) => {
    if (!filters.archetype.length) return 0;
    return ad.archetypeNo != null && filters.archetype.includes(ad.archetypeNo) ? 0 : 1;
  };
  const hookRank = (ad: Ad) => {
    if (!filters.hook.length) return 0;
    return ad.hookType != null && filters.hook.includes(ad.hookType) ? 0 : 1;
  };
  return (
    archRank(a.ad) - archRank(b.ad) ||
    hookRank(a.ad) - hookRank(b.ad) ||
    (b.ad.qualityScore ?? -1) - (a.ad.qualityScore ?? -1) ||
    a.ad.id.localeCompare(b.ad.id)
  );
}

function collapseVariants(ads: Ad[]): LibraryAd[] {
  const ids = new Set(ads.map((ad) => ad.id));
  const children = new Map<string, number>();
  for (const ad of ads) {
    if (ad.variantOf && ids.has(ad.variantOf)) {
      children.set(ad.variantOf, (children.get(ad.variantOf) ?? 0) + 1);
    }
  }
  return ads
    .filter((ad) => !(ad.variantOf && ids.has(ad.variantOf)))
    .map((ad) => {
      const extra = children.get(ad.id) ?? 0;
      return extra > 0 ? { ...ad, variantCount: extra } : ad;
    });
}

function capPerCompany(ads: LibraryAd[], max: number): LibraryAd[] {
  const seen = new Map<string, number>();
  const kept: LibraryAd[] = [];
  for (const ad of ads) {
    const key = ad.company.toLowerCase();
    const count = seen.get(key) ?? 0;
    if (count >= max) continue;
    seen.set(key, count + 1);
    kept.push(ad);
  }
  return kept;
}

function tallyFacets(ads: Ad[], facets: readonly FacetKey[]): { counts: Record<string, FacetCount[]>; untagged: Record<string, number> } {
  const buckets = new Map<string, Map<string, number>>();
  const untagged = new Map<string, number>();
  for (const facet of facets) {
    buckets.set(facet, new Map());
    untagged.set(facet, 0);
  }
  for (const ad of ads) {
    for (const facet of facets) {
      const values = facetValues(ad, facet);
      if (values.length === 0) untagged.set(facet, (untagged.get(facet) ?? 0) + 1);
      const bucket = buckets.get(facet);
      if (!bucket) continue;
      for (const value of values) bucket.set(value, (bucket.get(value) ?? 0) + 1);
    }
  }
  const counts: Record<string, FacetCount[]> = {};
  const bare: Record<string, number> = {};
  for (const facet of facets) {
    counts[facet] = [...(buckets.get(facet)?.entries() ?? [])].map(([value, n]) => ({ value, n }));
    bare[facet] = untagged.get(facet) ?? 0;
  }
  return { counts, untagged: bare };
}

function countFacet(ads: Ad[], filters: Filters, facet: FacetKey): { values: FacetCount[]; untagged: number } {
  const subset = ads.filter((ad) => matches(ad, clearFacet(filters, facet)));
  const counts = new Map<string, number>();
  let untagged = 0;
  for (const ad of subset) {
    const values = facetValues(ad, facet);
    if (values.length === 0) untagged += 1;
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return {
    values: [...counts.entries()].map(([value, n]) => ({ value, n })),
    untagged,
  };
}

export function queryAds(
  ads: Ad[],
  filters: Filters,
  mode: QueryResult["mode"] = "json",
  options?: { counts?: boolean; pageSize?: number; all?: boolean; facets?: readonly FacetKey[] },
): QueryResult {
  const matched = ads.filter((ad) => matches(ad, filters));
  const filtered = matched.map((ad) => ({ ad, textScore: filters.q ? textScore(ad, filters.q) : 0 }));
  filtered.sort((a, b) => compareAds(a, b, filters));
  let rows: LibraryAd[] = filtered.map((item) => item.ad);
  if (filters.collapse) rows = collapseVariants(rows);
  const matchCount = rows.length;
  if (filters.maxPerCompany) rows = capPerCompany(rows, filters.maxPerCompany);

  const reference = filters.similar ? ads.find((ad) => ad.id === filters.similar) : undefined;
  if (reference && !filters.brief) {
    rows = [...rows]
      .filter((ad) => ad.id !== reference.id)
      .sort((a, b) => similarity(reference, b, filters.axis) - similarity(reference, a, filters.axis) || a.id.localeCompare(b.id));
  }
  if (filters.brief) rows = briefPick(rows, 6);

  const total = rows.length;
  const page = filters.brief ? 1 : Math.max(1, filters.page);
  const pageSize = filters.brief ? 6 : options?.all ? Math.max(total, 1) : (options?.pageSize ? Math.min(Math.max(1, options.pageSize), 24) : PAGE_SIZE);
  const start = filters.brief || options?.all ? 0 : (page - 1) * pageSize;
  const pageRows = options?.all ? rows : rows.slice(start, start + pageSize);

  const counts: Record<string, FacetCount[]> = {};
  const untagged: Record<string, number> = {};
  if (options?.counts !== false) {
    const wanted = options?.facets ?? FACET_KEYS;
    if (options?.facets) {
      const open = wanted.filter((facet) => serialize(clearFacet(filters, facet)) !== serialize(filters));
      const free = wanted.filter((facet) => !open.includes(facet));
      const tallied = tallyFacets(matched, free);
      for (const facet of free) {
        counts[facet] = tallied.counts[facet] ?? [];
        untagged[facet] = tallied.untagged[facet] ?? 0;
      }
      for (const facet of open) {
        const counted = countFacet(ads, filters, facet);
        counts[facet] = counted.values;
        untagged[facet] = counted.untagged;
      }
    } else {
      for (const facet of wanted) {
        const counted = countFacet(ads, filters, facet);
        counts[facet] = counted.values;
        untagged[facet] = counted.untagged;
      }
    }
  }

  return { total, matchCount, page, pageSize, ads: pageRows, counts, untagged, mode };
}
