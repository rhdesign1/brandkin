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
  summaryProvider: "gemini" | "anthropic" | "extracted";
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

function stringList(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string").slice(0, limit);
}

function asColors(value: unknown): KitColor[] {
  if (!Array.isArray(value)) return [];
  if (value.every((item) => typeof item === "string")) {
    return stringList(value, 8).map((hex, index) => ({
      hex,
      role: index === 0 ? "background" : "accent",
      surface: index === 0 ? "light" : null,
      textOn: null,
      usage: index === 0 ? "page" : "cta",
    }));
  }
  return value.filter((item): item is KitColor => {
    if (!item || typeof item !== "object") return false;
    const color = item as KitColor;
    return typeof color.hex === "string" && (color.role === "background" || color.role === "accent" || color.role === "highlight");
  }).slice(0, 8);
}

function asFonts(value: unknown): KitFont[] {
  if (!Array.isArray(value)) return [];
  if (value.every((item) => typeof item === "string")) {
    return stringList(value, 2).map((family, index) => ({
      role: index === 0 ? "display" : "text",
      family,
      weight: index === 0 ? 560 : 400,
      sizePx: null,
      letterSpacing: null,
      source: "system",
      cssUrl: null,
    }));
  }
  return value.filter((item): item is KitFont => {
    if (!item || typeof item !== "object") return false;
    const font = item as KitFont;
    return (font.role === "display" || font.role === "text") && typeof font.family === "string";
  }).slice(0, 4);
}

function asButtons(value: unknown): KitButton[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is KitButton => {
    if (!item || typeof item !== "object") return false;
    const button = item as KitButton;
    return (button.role === "primary" || button.role === "secondary") && typeof button.radiusPx === "number";
  }).slice(0, 4);
}

function asVisual(value: unknown): VisualStyle {
  const blank = emptyVisual();
  if (!value || typeof value !== "object") return blank;
  const visual = value as Partial<VisualStyle>;
  const kind = visual.kind === "photography" || visual.kind === "illustration" || visual.kind === "3d" || visual.kind === "mixed" || visual.kind === "product-ui"
    ? visual.kind
    : blank.kind;
  return {
    kind,
    notes: typeof visual.notes === "string" ? visual.notes : "",
    references: stringList(visual.references, 6),
  };
}

function asLogo(value: unknown, logoUrl: string | null): KitLogo {
  const logo = value && typeof value === "object" ? value as Partial<KitLogo> : {};
  const picture = (item: unknown) => (typeof item === "string" ? item : null);
  return {
    primary: picture(logo.primary) ?? logoUrl,
    light: picture(logo.light),
    dark: picture(logo.dark),
    icon: picture(logo.icon),
  };
}

/** Older saved kits stored colors and fonts as strings and had no button list. Fill the current shape so the brand kit page can render them. */
export function coerceBrandKit(value: unknown): BrandKit | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<BrandKit> & { logoUrl?: string | null };
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) return null;
  const blank = blankKitFields();
  const source = raw.source === "extracted" || raw.source === "figma" || raw.source === "scraped" || raw.source === "mock" ? raw.source : "mock";
  return {
    ...blank,
    brandId: typeof raw.brandId === "string" && raw.brandId ? raw.brandId : "local",
    name,
    website: typeof raw.website === "string" ? raw.website : "",
    figmaUrl: typeof raw.figmaUrl === "string" ? raw.figmaUrl : null,
    colors: asColors(raw.colors),
    fonts: asFonts(raw.fonts),
    buttons: asButtons(raw.buttons),
    logo: asLogo(raw.logo, typeof raw.logoUrl === "string" ? raw.logoUrl : null),
    visual: asVisual(raw.visual),
    headlines: stringList(raw.headlines, 8),
    tagline: typeof raw.tagline === "string" ? raw.tagline : "",
    ctas: stringList(raw.ctas, 6),
    audience: typeof raw.audience === "string" ? raw.audience : "",
    category: typeof raw.category === "string" ? raw.category : "",
    claims: stringList(raw.claims, 6),
    proof: stringList(raw.proof, 6),
    pages: stringList(raw.pages, 4),
    voice: typeof raw.voice === "string" ? raw.voice : "",
    summaryProvider: raw.summaryProvider === "gemini" || raw.summaryProvider === "anthropic" ? raw.summaryProvider : blank.summaryProvider,
    source,
    notes: stringList(raw.notes, 8),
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
  /** The library ad whose structure this variant follows. */
  basedOn?: VariantReference | null;
};

export type VariantReference = { id: string; company: string; thumb: string };

export type ProviderStatus = {
  copy: "gemini" | "anthropic" | "mock";
  image: "higgsfield" | "gemini" | "mock";
  critic: "gemini" | "anthropic" | "mock";
  missing: string[];
};

/** Header credit for one composer panel. The brand kit and the attachment step are not model calls. */
export function panelCredit(stage: string, providers: { copy: string; image: string }): string {
  const copy = providers.copy === "gemini" ? "Gemini" : providers.copy === "anthropic" ? "Claude" : "Mock copy";
  if (stage === "hooks") return copy;
  if (stage === "results" || stage === "editor") {
    const image = providers.image === "higgsfield" ? "Higgsfield image" : providers.image === "gemini" ? "Gemini image" : "Mock visual";
    return `${image} · ${copy}`;
  }
  return "";
}
