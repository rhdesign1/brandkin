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

export type KitColor = {
  hex: string;
  role: "background" | "accent" | "highlight";
  surface: "light" | "dark" | null;
  textOn: string | null;
  usage: "page" | "section" | "cta" | "secondary" | "link" | "highlight";
};

export type KitFont = {
  role: "display" | "text";
  family: string;
  weight: number;
  sizePx: number | null;
  letterSpacing: string | null;
  source: "google" | "adobe" | "self-hosted" | "system";
  cssUrl: string | null;
};

export type KitButton = {
  role: "primary" | "secondary";
  shape: "pill" | "rounded" | "square";
  radiusPx: number;
  treatment: "fill" | "outline" | "ghost";
  fill: string | null;
  text: string;
  border: string | null;
  padding: string;
  casing: "upper" | "lower" | "title" | "as-typed";
  hasIcon: boolean;
};

export type KitLogo = {
  primary: string | null;
  light: string | null;
  dark: string | null;
  icon: string | null;
};

export type VisualStyle = {
  kind: "product-ui" | "photography" | "illustration" | "3d" | "mixed";
  notes: string;
  references: string[];
};

export type BrandKit = {
  brandId: string;
  name: string;
  website: string;
  figmaUrl: string | null;
  colors: KitColor[];
  fonts: KitFont[];
  buttons: KitButton[];
  logo: KitLogo;
  visual: VisualStyle;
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
  source: "extracted" | "figma" | "scraped" | "mock";
  notes: string[];
};

export function emptyLogo(): KitLogo {
  return { primary: null, light: null, dark: null, icon: null };
}

export function emptyVisual(): VisualStyle {
  return { kind: "product-ui", notes: "", references: [] };
}

export function blankKitFields(): Pick<BrandKit, "colors" | "fonts" | "buttons" | "logo" | "visual" | "headlines" | "tagline" | "ctas" | "audience" | "category" | "claims" | "proof" | "pages" | "summaryProvider"> {
  return {
    colors: [],
    fonts: [],
    buttons: [],
    logo: emptyLogo(),
    visual: emptyVisual(),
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
  generationId?: string;
  logId?: string;
};

export type ProviderStatus = {
  copy: "anthropic" | "mock";
  image: "higgsfield" | "gemini" | "mock";
  critic: "anthropic" | "mock";
  missing: string[];
};

/** Header credit for one composer panel. The brand kit and the attachment step are not model calls. */
export function panelCredit(stage: string, providers: { copy: string; image: string }): string {
  const copy = providers.copy === "anthropic" ? "Claude" : "Mock copy";
  if (stage === "hooks") return copy;
  if (stage === "results" || stage === "editor") {
    const image = providers.image === "higgsfield" ? "Higgsfield image" : providers.image === "gemini" ? "Gemini image" : "Mock visual";
    return `${image} · ${copy}`;
  }
  return "";
}
