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
  hook: string | null;
  intro_text: string | null;
  cta: string | null;
  archetype_no: number | null;
  hook_type: string | null;
  industry: string | null;
  visual_elements: string[] | null;
  tags: Record<string, unknown> | null;
  quality_score: number | null;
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
  const visuals = candidate.visual_elements ?? [];
  const visualTags = visuals.filter((code) => known("visual_tags", code));
  const leftover = visuals.filter((code) => !visualTags.includes(code));
  const score = candidate.quality_score;
  const archetype = taxonomy.archetypes.some((item) => item.no === candidate.archetype_no)
    ? candidate.archetype_no
    : null;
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
    mediaAvailable: true,
    hook: candidate.hook,
    introText: candidate.intro_text,
    cta: candidate.cta,
    archetypeNo: archetype,
    hookType: known("hook_type", candidate.hook_type) ? candidate.hook_type : null,
    industry: candidate.industry,
    visualElements: leftover.length ? leftover.join(", ") : null,
    visualTags,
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
