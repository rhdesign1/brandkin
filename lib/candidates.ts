import { stageOf } from "@/lib/company-stage";
import { facetOf, FORMATS, taxonomy } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";
import { normalizeAd } from "@/lib/validate";

export type CandidateStatus = "pending" | "approved" | "rejected";

export type Candidate = {
  id: string;
  status: CandidateStatus;
  company: string;
  company_url: string | null;
  platform: "LinkedIn" | "Meta";
  source_url: string;
  platform_ad_id: string | null;
  format: string | null;
  media_type: string | null;
  storage_key: string | null;
  width: number | null;
  height: number | null;
  crop_top: number | null;
  crop_right: number | null;
  crop_bottom: number | null;
  crop_left: number | null;
  hook: string | null;
  intro_text: string | null;
  cta: string | null;
  archetype_no: number | null;
  hook_type: string | null;
  industry: string | null;
  visual_elements: string[] | null;
  tags: Record<string, unknown> | null;
  quality_score: number | null;
  taste_score: number | null;
  fast_track: boolean;
  image_quality_score: number | null;
  image_quality_flags: string[];
  slop_score: number | null;
  slop_traits: string[];
  why_good: string | null;
  b2b_saas_evidence: string | null;
  found_by: string | null;
  found_at: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  promoted_ad_id: string | null;
};

function known(facet: string, code: string | null | undefined): code is string {
  return Boolean(code && facetOf(facet)?.values.some((value) => value.code === code));
}

const TYPO_CONFLICT = [
  "person_single",
  "people_group",
  "ui_screenshot",
  "ui_closeup",
  "illustration",
  "render_3d",
  "editorial_photo",
];

/** Scout jsonb keys, and camelCase aliases, that land on ads columns. */
const TAG_KEYS: Record<string, string[]> = {
  hookType2: ["hook_type_2", "hookType2"],
  offerType: ["offer_type", "offerType"],
  funnelStage: ["funnel_stage", "funnelStage"],
  layout: ["layout"],
  backgroundStyle: ["background_style", "backgroundStyle"],
  typographyStyle: ["typography_style", "typographyStyle"],
  textDensity: ["text_density", "textDensity"],
  ctaType: ["cta_type", "ctaType"],
  industryCode: ["industry_code", "industryCode"],
  advertiserStage: ["advertiser_stage", "advertiserStage"],
  videoStyle: ["video_style", "videoStyle"],
  aspectRatio: ["aspect_ratio", "aspectRatio"],
  personaTags: ["persona_tags", "personaTags"],
  proofTags: ["proof_tags", "proofTags"],
  visualTags: ["visual_tags", "visualTags"],
  colorTags: ["color_tags", "colorTags"],
  toneTags: ["tone_tags", "toneTags"],
  qualityFlags: ["quality_flags", "qualityFlags"],
  paletteHex: ["palette_hex", "paletteHex"],
};

function tagValue(tags: Record<string, unknown> | null, keys: string[]): unknown {
  if (!tags) return undefined;
  for (const key of keys) {
    const value = tags[key];
    if (value != null && value !== "") return value;
  }
  return undefined;
}

function asList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === "string" && value.trim()) return [value.trim()];
  return [];
}

function singleCode(facet: string, tags: Record<string, unknown> | null, keys: string[]): string | null {
  const value = tagValue(tags, keys);
  const code = typeof value === "string" ? value.trim() : null;
  return known(facet, code) ? code : null;
}

function multiCodes(facet: string, tags: Record<string, unknown> | null, keys: string[]): string[] {
  const max = facetOf(facet)?.max_select ?? null;
  const codes = asList(tagValue(tags, keys)).filter((code) => known(facet, code));
  const unique = [...new Set(codes)];
  return max ? unique.slice(0, max) : unique;
}

function secondaryFromTags(tags: Record<string, unknown> | null): number | null {
  const value = tagValue(tags, ["secondary_archetype", "secondaryArchetype"]);
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return taxonomy.archetypes.some((item) => item.no === number) ? number : null;
}

function confidenceFromTags(tags: Record<string, unknown> | null): string | null {
  const value = tagValue(tags, ["archetype_confidence", "archetypeConfidence"]);
  return value === "high" || value === "medium" || value === "low" ? value : null;
}

function formatFor(candidate: Candidate): string {
  if (candidate.format && FORMATS.includes(candidate.format)) return candidate.format;
  if (candidate.media_type === "video") return "video";
  if (candidate.media_type === "document") return "document";
  if (candidate.media_type === "text") return "text";
  return "single image";
}

export function promotedAdId(candidateId: string): string {
  return `scout-${candidateId}`;
}

export function candidateToAd(candidate: Candidate): Ad {
  const tags = candidate.tags;
  const visuals = candidate.visual_elements ?? [];
  const fromElements = visuals.filter((code) => known("visual_tags", code));
  const leftover = visuals.filter((code) => !fromElements.includes(code));
  let visualTags = [...new Set([...fromElements, ...multiCodes("visual_tags", tags, TAG_KEYS.visualTags)])];
  if (visualTags.includes("typography_only")) {
    visualTags = visualTags.filter((code) => code === "typography_only" || !TYPO_CONFLICT.includes(code));
  }
  const score = candidate.quality_score;
  const columnArchetype = taxonomy.archetypes.some((item) => item.no === candidate.archetype_no)
    ? candidate.archetype_no
    : null;
  const tagArchetypeRaw = tagValue(tags, ["archetype_no", "archetypeNo"]);
  const tagArchetype = typeof tagArchetypeRaw === "number"
    ? tagArchetypeRaw
    : typeof tagArchetypeRaw === "string" && tagArchetypeRaw.trim()
      ? Number(tagArchetypeRaw)
      : NaN;
  const archetypeNo = columnArchetype
    ?? (taxonomy.archetypes.some((item) => item.no === tagArchetype) ? tagArchetype : null);
  const industryTag = tagValue(tags, ["industry"]);
  const industry = candidate.industry
    ?? (typeof industryTag === "string" && !known("industry_code", industryTag) ? industryTag : null);
  return normalizeAd({
    id: promotedAdId(candidate.id),
    source: "ad-scout",
    sourceOrigin: candidate.platform === "Meta" ? "meta_ad_library" : "linkedin_ad_library",
    sourceUrl: candidate.source_url,
    company: candidate.company,
    platform: candidate.platform,
    format: formatFor(candidate),
    mediaType: candidate.media_type,
    storageKey: candidate.storage_key,
    width: candidate.width,
    height: candidate.height,
    cropTop: candidate.crop_top,
    cropRight: candidate.crop_right,
    cropBottom: candidate.crop_bottom,
    cropLeft: candidate.crop_left,
    mediaAvailable: true,
    hook: candidate.hook,
    introText: candidate.intro_text,
    cta: candidate.cta,
    archetypeNo,
    secondaryArchetype: secondaryFromTags(tags),
    archetypeConfidence: confidenceFromTags(tags),
    hookType: known("hook_type", candidate.hook_type) ? candidate.hook_type : singleCode("hook_type", tags, ["hook_type", "hookType"]),
    hookType2: singleCode("hook_type", tags, TAG_KEYS.hookType2),
    offerType: singleCode("offer_type", tags, TAG_KEYS.offerType),
    funnelStage: singleCode("funnel_stage", tags, TAG_KEYS.funnelStage),
    layout: singleCode("layout", tags, TAG_KEYS.layout),
    backgroundStyle: singleCode("background_style", tags, TAG_KEYS.backgroundStyle),
    typographyStyle: singleCode("typography_style", tags, TAG_KEYS.typographyStyle),
    textDensity: singleCode("text_density", tags, TAG_KEYS.textDensity),
    ctaType: singleCode("cta_type", tags, TAG_KEYS.ctaType),
    industryCode: singleCode("industry_code", tags, TAG_KEYS.industryCode),
    // A scout rarely knows how large the company is; the company list does.
    advertiserStage: singleCode("advertiser_stage", tags, TAG_KEYS.advertiserStage) ?? stageOf(candidate.company),
    videoStyle: singleCode("video_style", tags, TAG_KEYS.videoStyle),
    aspectRatio: singleCode("aspect_ratio", tags, TAG_KEYS.aspectRatio),
    industry,
    visualElements: leftover.length ? leftover.join(", ") : null,
    visualTags,
    personaTags: multiCodes("persona_tags", tags, TAG_KEYS.personaTags),
    proofTags: multiCodes("proof_tags", tags, TAG_KEYS.proofTags),
    colorTags: multiCodes("color_tags", tags, TAG_KEYS.colorTags),
    toneTags: multiCodes("tone_tags", tags, TAG_KEYS.toneTags),
    qualityFlags: multiCodes("quality_flags", tags, TAG_KEYS.qualityFlags),
    paletteHex: asList(tagValue(tags, TAG_KEYS.paletteHex)).map((hex) => hex.toLowerCase()).filter((hex) => /^#[0-9a-f]{6}$/.test(hex)),
    qualityScore: score != null && score >= 1 && score <= 5 ? score : null,
    reviewStatus: "curated",
    notes: [candidate.why_good, candidate.b2b_saas_evidence].filter(Boolean).join("\n\n") || null,
    taggedBy: candidate.found_by || "ad-scout",
    verifiedVisually: Boolean(candidate.storage_key),
    dateAdded: new Date().toISOString().slice(0, 10),
    linkedinAdId: candidate.platform === "LinkedIn" ? candidate.platform_ad_id : null,
    platformAdId: candidate.platform_ad_id,
    trainingAllowed: false,
    rightsNote: "Promoted from the curation inbox. Rights stay with the advertiser.",
  });
}

export function adToRow(ad: Ad): Record<string, unknown> {
  return {
    id: ad.id,
    source: ad.source,
    source_origin: ad.sourceOrigin,
    source_url: ad.sourceUrl,
    ad_platform_url: ad.adPlatformUrl,
    linkedin_ad_id: ad.linkedinAdId,
    platform_ad_id: ad.platformAdId,
    source_file: ad.sourceFile,
    storage_key: ad.storageKey,
    media_available: ad.mediaAvailable,
    rights_note: ad.rightsNote,
    training_allowed: ad.trainingAllowed,
    company: ad.company,
    platform: ad.platform,
    format: ad.format,
    media_type: ad.mediaType,
    width: ad.width,
    height: ad.height,
    crop_top: ad.cropTop ?? 0,
    crop_right: ad.cropRight ?? 0,
    crop_bottom: ad.cropBottom ?? 0,
    crop_left: ad.cropLeft ?? 0,
    archetype_no: ad.archetypeNo,
    secondary_archetype: ad.secondaryArchetype,
    archetype_confidence: ad.archetypeConfidence,
    hook: ad.hook,
    intro_text: ad.introText,
    cta: ad.cta,
    visual_description: ad.visualDescription,
    visual_elements: ad.visualElements,
    industry: ad.industry,
    notes: ad.notes,
    hook_type: ad.hookType,
    hook_type_2: ad.hookType2,
    offer_type: ad.offerType,
    funnel_stage: ad.funnelStage,
    layout: ad.layout,
    background_style: ad.backgroundStyle,
    typography_style: ad.typographyStyle,
    text_density: ad.textDensity,
    cta_type: ad.ctaType,
    industry_code: ad.industryCode,
    advertiser_stage: ad.advertiserStage,
    video_style: ad.videoStyle,
    aspect_ratio: ad.aspectRatio,
    persona_tags: ad.personaTags,
    proof_tags: ad.proofTags,
    visual_tags: ad.visualTags,
    color_tags: ad.colorTags,
    tone_tags: ad.toneTags,
    quality_flags: ad.qualityFlags,
    palette_hex: ad.paletteHex,
    verified_visually: ad.verifiedVisually,
    quality_score: ad.qualityScore,
    review_status: ad.reviewStatus,
    tagged_by: ad.taggedBy,
    variant_of: ad.variantOf,
    date_added: ad.dateAdded,
  };
}
