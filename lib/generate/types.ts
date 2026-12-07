export type Platform = "Meta" | "LinkedIn";

export type AdFormat = {
  id: string;
  platform: Platform;
  label: string;
  width: number;
  height: number;
};

export const AD_FORMATS: AdFormat[] = [
  { id: "meta-1-1", platform: "Meta", label: "1:1", width: 1080, height: 1080 },
  { id: "meta-4-5", platform: "Meta", label: "4:5", width: 1080, height: 1350 },
  { id: "meta-9-16", platform: "Meta", label: "9:16", width: 1080, height: 1920 },
  { id: "li-1-2-1", platform: "LinkedIn", label: "1.2:1", width: 1200, height: 1000 },
  { id: "li-1-1", platform: "LinkedIn", label: "1:1", width: 1080, height: 1080 },
];

export function formatById(id: string): AdFormat {
  return AD_FORMATS.find((item) => item.id === id) ?? AD_FORMATS[0];
}

export type PaletteStop = {
  hex: string;
  role: "primary" | "accent" | "background" | "text" | "other";
  count: number;
};

export type BrandKit = {
  brandId: string;
  name: string;
  website: string;
  figmaUrl: string | null;
  logoUrl: string | null;
  colors: string[];
  palette: PaletteStop[];
  fonts: string[];
  screenshots: string[];
  headlines: string[];
  tagline: string;
  ctas: string[];
  audience: string;
  category: string;
  claims: string[];
  proof: string[];
  pages: string[];
  voice: string;
  summaryProvider: "anthropic" | "extracted";
  source: "extracted" | "scraped" | "mock";
  notes: string[];
};

export function blankKitFields(): Pick<BrandKit, "palette" | "headlines" | "tagline" | "ctas" | "audience" | "category" | "claims" | "proof" | "pages" | "summaryProvider"> {
  return {
    palette: [],
    headlines: [],
    tagline: "",
    ctas: [],
    audience: "",
    category: "",
    claims: [],
    proof: [],
    pages: [],
    summaryProvider: "extracted",
  };
}

export type HookIdea = {
  id: string;
  hook: string;
  archetypeNo: number;
  archetype: string;
  example: { company: string; hook: string } | null;
};

export type AdCopy = {
  headline: string;
  body: string;
  cta: string;
};

export type GeneratedVariant = AdCopy & {
  id: string;
  hook: string;
  archetypeNo: number;
  archetype: string;
  score: number;
  critique: string;
  format: AdFormat;
  colors: { bg: string; fg: string; accent: string };
  imagePrompt: string;
  imageUrl: string | null;
  providers: { copy: string; image: string; critic: string };
};

export type ProviderStatus = {
  copy: "anthropic" | "mock";
  image: "higgsfield" | "mock";
  critic: "anthropic" | "mock";
  missing: string[];
};

/** Header credit for one composer panel. The brand kit and the attachment step are not model calls. */
export function panelCredit(stage: string, providers: { copy: string; image: string }): string {
  const copy = providers.copy === "anthropic" ? "Claude" : "Mock copy";
  if (stage === "hooks") return copy;
  if (stage === "results" || stage === "editor") {
    const image = providers.image === "higgsfield" ? "Higgsfield image" : "Mock visual";
    return `${image} · ${copy}`;
  }
  return "";
}
