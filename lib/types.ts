export type FacetMode = "any" | "all" | "none";
export type BinaryMode = "any" | "none";
export type SortKey = "relevance" | "quality" | "run_days" | "newest";
export type SimilarAxis = "visual" | "structure" | "text";

export type Ad = {
  id: string;
  source: string;
  sourceOrigin: string;
  sourceUrl: string | null;
  adPlatformUrl: string | null;
  linkedinAdId: string | null;
  platformAdId: string | null;
  sourceFile: string | null;
  storageKey: string | null;
  rightsNote: string | null;
  trainingAllowed: boolean;
  company: string;
  platform: string;
  format: string;
  mediaType: string | null;
  width: number | null;
  height: number | null;
  /** Source pixels of a uniform solid border, trimmed in the detail card. */
  cropTop?: number | null;
  cropRight?: number | null;
  cropBottom?: number | null;
  cropLeft?: number | null;
  durationS: number | null;
  archetypeNo: number | null;
  archetypeConfidence: string | null;
  secondaryArchetype: number | null;
  hook: string | null;
  introText: string | null;
  cta: string | null;
  ocrText: string | null;
  visualDescription: string | null;
  visualElements: string | null;
  industry: string | null;
  notes: string | null;
  hookType: string | null;
  hookType2: string | null;
  offerType: string | null;
  funnelStage: string | null;
  layout: string | null;
  backgroundStyle: string | null;
  typographyStyle: string | null;
  textDensity: string | null;
  ctaType: string | null;
  industryCode: string | null;
  advertiserStage: string | null;
  videoStyle: string | null;
  aspectRatio: string | null;
  personaTags: string[];
  proofTags: string[];
  visualTags: string[];
  colorTags: string[];
  toneTags: string[];
  qualityFlags: string[];
  paletteHex: string[];
  firstSeen: string | null;
  lastSeen: string | null;
  runDays: number | null;
  verifiedVisually: boolean;
  qualityScore: number | null;
  reviewStatus: string;
  /** Set only by an inbox approval. Empty for the original adsboard export. */
  approvedBy: string | null;
  approvedAt: string | null;
  slopScore: number | null;
  slopTraits: string[];
  taggedBy: string | null;
  variantOf: string | null;
  dateAdded: string;
  mediaAvailable: boolean;
};

export type LibraryAd = Ad & { variantCount?: number };

export type Filters = {
  q: string;
  archetype: number[];
  archetypeMode: BinaryMode;
  hook: string[];
  hookMode: BinaryMode;
  industry: string[];
  industryMode: BinaryMode;
  platform: string[];
  platformMode: BinaryMode;
  format: string[];
  formatMode: BinaryMode;
  layout: string[];
  layoutMode: BinaryMode;
  offer: string[];
  offerMode: BinaryMode;
  funnel: string[];
  funnelMode: BinaryMode;
  cta: string[];
  ctaMode: BinaryMode;
  background: string[];
  backgroundMode: BinaryMode;
  typography: string[];
  typographyMode: BinaryMode;
  density: string[];
  densityMode: BinaryMode;
  video: string[];
  videoMode: BinaryMode;
  aspect: string[];
  aspectMode: BinaryMode;
  stage: string[];
  stageMode: BinaryMode;
  visual: string[];
  visualMode: FacetMode;
  tone: string[];
  toneMode: FacetMode;
  proof: string[];
  proofMode: FacetMode;
  persona: string[];
  personaMode: FacetMode;
  color: string[];
  colorMode: FacetMode;
  flag: string[];
  flagMode: FacetMode;
  minRun: number | null;
  minQuality: number | null;
  company: string;
  includeFlagged: boolean;
  /** When true, ads at or above the slop threshold stay in the gallery. */
  includeSlop: boolean;
  untagged: string | null;
  review: string[];
  sort: SortKey;
  collapse: boolean;
  maxPerCompany: number | null;
  page: number;
  brief: boolean;
  ad: string | null;
  similar: string | null;
  axis: SimilarAxis;
};

export type FacetCount = { value: string; n: number };

export type QueryResult = {
  total: number;
  matchCount: number;
  page: number;
  pageSize: number;
  ads: LibraryAd[];
  counts: Record<string, FacetCount[]>;
  untagged: Record<string, number>;
  mode: "json" | "postgres" | "supabase";
};

export const PAGE_SIZE = 36;

export const FACET_KEYS = [
  "archetype",
  "hook_type",
  "industry_code",
  "platform",
  "format",
  "visual_tags",
  "offer_type",
  "persona_tags",
  "proof_tags",
  "layout",
  "background_style",
  "color_tags",
  "tone_tags",
  "typography_style",
  "text_density",
  "cta_type",
  "funnel_stage",
  "aspect_ratio",
  "video_style",
  "advertiser_stage",
  "quality_flags",
] as const;

export type FacetKey = (typeof FACET_KEYS)[number];
