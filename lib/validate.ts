import { FORMATS, PLATFORMS, REVIEW_STATUSES, SOURCE_ORIGINS, facetOf, taxonomy } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";

const TYPO_CONFLICT = [
  "person_single",
  "people_group",
  "ui_screenshot",
  "ui_closeup",
  "illustration",
  "render_3d",
  "editorial_photo",
];

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (trimmed && !out.includes(trimmed)) out.push(trimmed);
  }
  return out;
}

function integer(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isInteger(Number(value))) return Number(value);
  return null;
}

function boolean(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}

export function emptyAd(id: string): Ad {
  return {
    id,
    source: "added in Brandkin",
    sourceOrigin: "own_collection",
    sourceUrl: null,
    adPlatformUrl: null,
    linkedinAdId: null,
    platformAdId: null,
    sourceFile: null,
    storageKey: null,
    rightsNote: "Added in Brandkin. Rights stay with the advertiser.",
    trainingAllowed: false,
    company: "",
    platform: "LinkedIn",
    format: "single image",
    mediaType: "image",
    width: null,
    height: null,
    durationS: null,
    archetypeNo: null,
    archetypeConfidence: null,
    secondaryArchetype: null,
    hook: null,
    introText: null,
    cta: null,
    ocrText: null,
    visualDescription: null,
    visualElements: null,
    industry: null,
    notes: null,
    hookType: null,
    hookType2: null,
    offerType: null,
    funnelStage: null,
    layout: null,
    backgroundStyle: null,
    typographyStyle: null,
    textDensity: null,
    ctaType: null,
    industryCode: null,
    advertiserStage: null,
    videoStyle: null,
    aspectRatio: null,
    personaTags: [],
    proofTags: [],
    visualTags: [],
    colorTags: [],
    toneTags: [],
    qualityFlags: [],
    paletteHex: [],
    firstSeen: null,
    lastSeen: null,
    runDays: null,
    verifiedVisually: false,
    qualityScore: null,
    reviewStatus: "untagged",
    approvedBy: null,
    approvedAt: null,
    slopScore: null,
    slopTraits: [],
    taggedBy: "human",
    variantOf: null,
    dateAdded: new Date().toISOString().slice(0, 10),
    mediaAvailable: false,
  };
}

export function normalizeAd(input: Partial<Ad> & { id: string }): Ad {
  const base = emptyAd(input.id);
  const merged = { ...base, ...input, id: input.id };
  const ad: Ad = {
    ...merged,
    source: text(merged.source) ?? base.source,
    sourceOrigin: text(merged.sourceOrigin) ?? base.sourceOrigin,
    sourceUrl: text(merged.sourceUrl),
    adPlatformUrl: text(merged.adPlatformUrl),
    linkedinAdId: text(merged.linkedinAdId),
    platformAdId: text(merged.platformAdId),
    sourceFile: text(merged.sourceFile),
    storageKey: text(merged.storageKey),
    rightsNote: text(merged.rightsNote),
    trainingAllowed: boolean(merged.trainingAllowed, false),
    company: text(merged.company) ?? "",
    platform: text(merged.platform) ?? "LinkedIn",
    format: text(merged.format) ?? "single image",
    mediaType: text(merged.mediaType),
    width: integer(merged.width),
    height: integer(merged.height),
    durationS: typeof merged.durationS === "number" ? merged.durationS : null,
    archetypeNo: integer(merged.archetypeNo),
    archetypeConfidence: text(merged.archetypeConfidence),
    secondaryArchetype: integer(merged.secondaryArchetype),
    hook: text(merged.hook),
    introText: text(merged.introText),
    cta: text(merged.cta),
    ocrText: text(merged.ocrText),
    visualDescription: text(merged.visualDescription),
    visualElements: text(merged.visualElements),
    industry: text(merged.industry),
    notes: text(merged.notes),
    hookType: text(merged.hookType),
    hookType2: text(merged.hookType2),
    offerType: text(merged.offerType),
    funnelStage: text(merged.funnelStage),
    layout: text(merged.layout),
    backgroundStyle: text(merged.backgroundStyle),
    typographyStyle: text(merged.typographyStyle),
    textDensity: text(merged.textDensity),
    ctaType: text(merged.ctaType),
    industryCode: text(merged.industryCode),
    advertiserStage: text(merged.advertiserStage),
    videoStyle: text(merged.videoStyle),
    aspectRatio: text(merged.aspectRatio),
    personaTags: strings(merged.personaTags),
    proofTags: strings(merged.proofTags),
    visualTags: strings(merged.visualTags),
    colorTags: strings(merged.colorTags),
    toneTags: strings(merged.toneTags),
    qualityFlags: strings(merged.qualityFlags),
    paletteHex: strings(merged.paletteHex).map((hex) => hex.toLowerCase()),
    firstSeen: text(merged.firstSeen),
    lastSeen: text(merged.lastSeen),
    runDays: null,
    verifiedVisually: boolean(merged.verifiedVisually, false),
    qualityScore: integer(merged.qualityScore),
    reviewStatus: text(merged.reviewStatus) ?? "untagged",
    taggedBy: text(merged.taggedBy),
    variantOf: text(merged.variantOf),
    dateAdded: text(merged.dateAdded) ?? base.dateAdded,
    mediaAvailable: boolean(merged.mediaAvailable, false),
  };
  if (ad.firstSeen && ad.lastSeen) {
    const start = Date.parse(ad.firstSeen);
    const end = Date.parse(ad.lastSeen);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      ad.runDays = Math.round((end - start) / 86_400_000);
    }
  }
  return ad;
}

function known(facet: string, code: string): boolean {
  return Boolean(facetOf(facet)?.values.some((value) => value.code === code));
}

export function validateAd(ad: Ad): string[] {
  const errors: string[] = [];
  if (!ad.company) errors.push("Company is required.");
  if (!SOURCE_ORIGINS.includes(ad.sourceOrigin)) errors.push("Source origin is not in the vocabulary.");
  if (!(PLATFORMS as readonly string[]).includes(ad.platform)) errors.push("Platform must be LinkedIn, Meta, or other.");
  if (!FORMATS.includes(ad.format)) errors.push("Format is not in the vocabulary.");
  if (!REVIEW_STATUSES.includes(ad.reviewStatus)) errors.push("Review status is not in the vocabulary.");
  if (ad.qualityScore != null && (ad.qualityScore < 1 || ad.qualityScore > 5)) errors.push("Quality score is 1 to 5.");
  if (ad.archetypeNo != null && !taxonomy.archetypes.some((item) => item.no === ad.archetypeNo)) {
    errors.push("Archetype is not in the vocabulary.");
  }
  if (ad.secondaryArchetype != null && !taxonomy.archetypes.some((item) => item.no === ad.secondaryArchetype)) {
    errors.push("Secondary archetype is not in the vocabulary.");
  }
  if (ad.archetypeConfidence && !["high", "medium", "low"].includes(ad.archetypeConfidence)) {
    errors.push("Archetype confidence must be high, medium, or low.");
  }
  const singles: [string, string | null][] = [
    ["hook_type", ad.hookType],
    ["offer_type", ad.offerType],
    ["funnel_stage", ad.funnelStage],
    ["layout", ad.layout],
    ["background_style", ad.backgroundStyle],
    ["typography_style", ad.typographyStyle],
    ["text_density", ad.textDensity],
    ["cta_type", ad.ctaType],
    ["industry_code", ad.industryCode],
    ["advertiser_stage", ad.advertiserStage],
    ["video_style", ad.videoStyle],
    ["aspect_ratio", ad.aspectRatio],
    ["platform", ad.platform],
  ];
  for (const [facet, value] of singles) {
    if (value && !known(facet, value)) errors.push(`${facet} has an unknown value “${value}”.`);
  }
  if (ad.hookType2 && !known("hook_type", ad.hookType2)) errors.push(`hook_type_2 has an unknown value “${ad.hookType2}”.`);
  const multis: [string, string[]][] = [
    ["persona_tags", ad.personaTags],
    ["proof_tags", ad.proofTags],
    ["visual_tags", ad.visualTags],
    ["color_tags", ad.colorTags],
    ["tone_tags", ad.toneTags],
    ["quality_flags", ad.qualityFlags],
  ];
  for (const [facet, values] of multis) {
    const max = facetOf(facet)?.max_select;
    if (max && values.length > max) errors.push(`${facet} allows at most ${max} values.`);
    for (const value of values) {
      if (!known(facet, value)) errors.push(`${facet} has an unknown value “${value}”.`);
    }
  }
  if (ad.visualTags.includes("typography_only") && ad.visualTags.some((tag) => TYPO_CONFLICT.includes(tag))) {
    errors.push("Typography only cannot sit with a person, UI, illustration, or photo.");
  }
  for (const hex of ad.paletteHex) {
    if (!/^#[0-9a-f]{6}$/.test(hex)) errors.push(`Palette colour “${hex}” should look like #112233.`);
  }
  return errors;
}
