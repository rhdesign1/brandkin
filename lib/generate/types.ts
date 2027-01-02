import type { AdIcon } from "@/lib/generate/ad-icons";
import type { AdLayout } from "@/lib/generate/layouts";
import type { AdDesign } from "@/lib/render/design";
import { asPaint } from "@/lib/generate/paint";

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
  /** Font files the person uploaded for it. Added when an ad is drawn, never saved here: they live among the brand's files. */
  files?: FontFace[];
};

export type FontFace = { src: string; weight: number; variable?: boolean };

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
  /** The logo for dark, colored and photo grounds: white, with the letters cut out when the mark is a filled shape. */
  light: string | null;
  /** The logo for light grounds, when the primary one is white. */
  dark: string | null;
  icon: string | null;
  /** Marks the picture `light` and `dark` were made from. When it is no longer the logo, they are out of date. */
  madeFrom?: string | null;
};

/** A gradient from the brand's site, sized in percent so it fits an ad. */
export type KitGradient = {
  /** The gradient layers, drawn over `base`. */
  css: string;
  base: string;
  /** The colors one sees in it. */
  colors: string[];
  text: string;
};

/** How the brand's site paints its colored areas and buttons. Missing until the site has been looked at. */
export type KitPaint = { style: "gradient" | "solid"; gradients: KitGradient[] };

/** An ad's colors. `ground` is a gradient from the brand's site for the ads set on a full color. */
export type AdColors = { bg: string; fg: string; accent: string; ground?: string; groundBase?: string; groundText?: string };

/** What one of the brand's own ads stands on: its light page, a full colour, a dark, or a photo edge to edge. */
export type HouseGround = "page" | "full" | "dark" | "photo";

/**
 * How the brand's own ads look, read from the ads it runs and the ones it uploaded. New ads take their look from it.
 * It holds no words, numbers or names from those ads. The server reads and keeps it: a save from the browser never changes it.
 */
export type HouseStyle = {
  /** The ground of each ad that was read. */
  grounds: HouseGround[];
  /** The colour most of the ads of one ground stand on, where they agree. */
  tones: { page?: string; full?: string; dark?: string };
  /** How most of them set their headline, when they agree. */
  align: "left" | "center" | null;
  /** Most of them set the headline in capitals. */
  upper: boolean;
  /** Most of them have a fine grid or dots on the ground. */
  grid: boolean;
  /** What most of them show beside the words. */
  picture: "product-ui" | "photography" | "illustration" | "none" | "mixed" | null;
  /** How much text they carry. */
  density: "low" | "medium" | "high" | null;
  /** One or two sentences on the look, without anything the ads say. */
  notes: string;
  /** Which ads it was read from, so a changed set is read again. */
  signature: string;
  readAt: string;
};

export type VisualStyle = {
  kind: "product-ui" | "photography" | "illustration" | "3d" | "mixed";
  notes: string;
  references: string[];
};

export type AdGoal = "leads" | "demos" | "signups" | "sales" | "awareness" | "events" | "hiring";

export const AD_GOALS: { id: AdGoal; label: string; detail: string }[] = [
  { id: "leads", label: "Leads", detail: "Forms, downloads, newsletter" },
  { id: "demos", label: "Demo calls", detail: "Book a call with sales" },
  { id: "signups", label: "Sign-ups", detail: "Trials and free accounts" },
  { id: "sales", label: "Sales", detail: "Paid plans and orders" },
  { id: "awareness", label: "Awareness", detail: "Get known in the category" },
  { id: "events", label: "Events", detail: "Webinars, launches, meetups" },
  { id: "hiring", label: "Hiring", detail: "Employer brand and roles" },
];

export type SellsTo = "b2b" | "b2c" | "both";

export type BusinessProduct = { name: string; detail: string; price: string };

export type BuyerSegment = { name: string; detail: string; share: number | null };

export type Competitor = {
  name: string;
  domain: string;
  reason: string;
  /** suggested by the model, added by the person, or a suggestion they turned down */
  state: "suggested" | "confirmed" | "rejected";
  origin: "suggested" | "added";
  /** Ads from this company in the Adkin library, counted when suggested. */
  libraryAds: number;
};

/** `photo` and `illustration` are the brand's own pictures an ad may show: a product photo, a hero picture, a drawing. */
export type BrandAssetKind = "manual" | "ad" | "screenshot" | "customer-logo" | "partner-logo" | "person" | "font" | "photo" | "illustration";

/** All of a brand's files together. */
export const MAX_BRAND_FILES = 80;

export type BrandAsset = {
  key: string;
  kind: BrandAssetKind;
  name: string;
  mime: string;
  size: number;
  addedAt: string;
  /** What it shows: the feature on a screenshot, the partner, the person's name and role. */
  label?: string;
  /** Pixels of a picture. */
  width?: number;
  height?: number;
  /** The detail of a screenshot an ad may show alone, as shares of the picture. */
  focus?: { x: number; y: number; w: number; h: number };
  /** Which texts an uploaded font sets. */
  font?: { role: "display" | "text"; weight: number; /** One file for every weight. */ variable?: boolean };
  /** Read off the brand's site, or added by the person. Older files have neither and are the person's. */
  source?: "website" | "upload";
  /** The address a website picture was found at. */
  sourceUrl?: string;
  /** A picture read off the site waits for the person's yes before any ad shows it. Left out means yes. */
  verified?: boolean;
  /** The part of the product a picture shows, in a word or two. */
  feature?: string;
  /** What the picture stands on: a light or a dark ground, or none of its own. */
  tone?: "light" | "dark" | "transparent";
  /** Words are set into the picture itself, so no headline goes over it. */
  bakedText?: boolean;
  /** How good a picture it is for an ad, 1 to 10, as the reader of the site judged it. */
  quality?: number;
};

/** What a brand manual says, read once by the model when the PDF is added. */
export type ManualReading = {
  key: string;
  summary: string;
  voice: string;
  dos: string[];
  donts: string[];
  colors: string[];
  fonts: string[];
};

/** Everything about the company beyond its look: what it sells, to whom, why, against whom, and the files it gave us. */
export type BusinessProfile = {
  goals: AdGoal[];
  platforms: Platform[];
  sellsTo: SellsTo | null;
  summary: string;
  products: BusinessProduct[];
  buyers: BuyerSegment[];
  positioning: string;
  problem: string;
  edge: string;
  customers: string[];
  competitors: Competitor[];
  assets: BrandAsset[];
  figmaLinks: string[];
  /** Links to ads the person runs now: an ad library page, a drive folder, a board. */
  adLinks: string[];
  /** The person turned off "new ads follow the look of my ads". */
  houseOff?: boolean;
  /** Where the person says they heard of Adkin, asked once in the setup. For us to read; no ad is made from it. */
  heardFrom?: string;
  manual: ManualReading | null;
  /** Pasted text the site doesn't show: legal lines, product claims, do's and don'ts. */
  notes: string;
  confirmedAt: string | null;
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
  business: BusinessProfile;
  /** Customer quotes printed on the brand's own site, word for word, with who said them. Older kits have none. */
  quotes?: KitQuote[];
  paint?: KitPaint;
  /** The look of the brand's own ads. Missing: never read. Null: read, and there was nothing to go by. */
  house?: HouseStyle | null;
};

export type KitQuote = { text: string; name: string; role: string; company: string };

/** A quote is used only as the site printed it: text kept whole, at most four, each with a person or a company. */
export function asQuotes(value: unknown): KitQuote[] {
  if (!Array.isArray(value)) return [];
  const clean = (item: unknown, max: number) => (typeof item === "string" ? item.replace(/\s+/g, " ").trim().slice(0, max) : "");
  return value
    .map((item) => {
      const raw = (item ?? {}) as Partial<KitQuote>;
      const text = clean(raw.text, 400).replace(/^[“"„']+|[”"“']+$/g, "").trim();
      return { text, name: clean(raw.name, 80), role: clean(raw.role, 80), company: clean(raw.company, 80) };
    })
    .filter((item) => item.text.length >= 20 && (item.name || item.company))
    .slice(0, 4);
}

/** "Name, Role, Company", leaving out what is missing or repeated. */
export function quoteByline(quote: KitQuote): string {
  const parts = [quote.name, quote.role, quote.company].filter(Boolean);
  return parts.filter((part, index) => parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) === index).join(", ");
}

export function emptyBusiness(): BusinessProfile {
  return {
    goals: [],
    platforms: [],
    sellsTo: null,
    summary: "",
    products: [],
    buyers: [],
    positioning: "",
    problem: "",
    edge: "",
    customers: [],
    competitors: [],
    assets: [],
    figmaLinks: [],
    adLinks: [],
    manual: null,
    notes: "",
    confirmedAt: null,
  };
}

function text(value: unknown, limit: number): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function records<T>(value: unknown, limit: number, read: (item: Record<string, unknown>) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  const out: T[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const parsed = read(item as Record<string, unknown>);
    if (parsed) out.push(parsed);
    if (out.length >= limit) break;
  }
  return out;
}

const GOAL_IDS = new Set<string>(AD_GOALS.map((goal) => goal.id));
const ASSET_KINDS = new Set<string>(["manual", "ad", "screenshot", "customer-logo", "partner-logo", "person", "font", "photo", "illustration"]);

/** What the person said about a file, kept only when it is whole. */
function assetNotes(item: Record<string, unknown>): Pick<BrandAsset, "label" | "width" | "height" | "focus" | "font" | "source" | "sourceUrl" | "verified" | "feature" | "tone" | "bakedText" | "quality"> {
  const share = (value: unknown) => (typeof value === "number" && value >= 0 && value <= 1 ? value : null);
  const pixels = (value: unknown) => (typeof value === "number" && value > 0 && value < 30_000 ? Math.round(value) : null);
  const label = text(item.label, 90);
  const width = pixels(item.width);
  const height = pixels(item.height);
  const raw = (item.focus ?? {}) as Record<string, unknown>;
  const [x, y, w, h] = [share(raw.x), share(raw.y), share(raw.w), share(raw.h)];
  const font = (item.font ?? {}) as Record<string, unknown>;
  const weight = typeof font.weight === "number" && font.weight >= 100 && font.weight <= 900 ? Math.round(font.weight) : null;
  return {
    ...(label ? { label } : {}),
    ...(width && height ? { width, height } : {}),
    ...(x !== null && y !== null && w && h && x + w <= 1.001 && y + h <= 1.001 ? { focus: { x, y, w, h } } : {}),
    ...(weight && (font.role === "display" || font.role === "text") ? { font: { role: font.role, weight, ...(font.variable === true ? { variable: true } : {}) } } : {}),
    ...(item.source === "website" || item.source === "upload" ? { source: item.source } : {}),
    ...(typeof item.sourceUrl === "string" && /^https?:\/\//.test(item.sourceUrl) ? { sourceUrl: item.sourceUrl.slice(0, 600) } : {}),
    ...(typeof item.verified === "boolean" ? { verified: item.verified } : {}),
    ...(text(item.feature, 60) ? { feature: text(item.feature, 60) } : {}),
    ...(item.tone === "light" || item.tone === "dark" || item.tone === "transparent" ? { tone: item.tone } : {}),
    ...(item.bakedText === true ? { bakedText: true } : {}),
    ...(typeof item.quality === "number" && item.quality >= 1 && item.quality <= 10 ? { quality: Math.round(item.quality) } : {}),
  };
}

/** Bring a stored or posted business profile to the current shape. Unknown keys are dropped. */
export function coerceBusiness(value: unknown): BusinessProfile {
  const blank = emptyBusiness();
  if (!value || typeof value !== "object") return blank;
  const raw = value as Record<string, unknown>;
  const manual = raw.manual && typeof raw.manual === "object" ? raw.manual as Record<string, unknown> : null;
  return {
    goals: stringList(raw.goals, 7).filter((goal): goal is AdGoal => GOAL_IDS.has(goal)).slice(0, 3),
    platforms: stringList(raw.platforms, 2).filter((item): item is Platform => item === "Meta" || item === "LinkedIn"),
    sellsTo: raw.sellsTo === "b2b" || raw.sellsTo === "b2c" || raw.sellsTo === "both" ? raw.sellsTo : null,
    summary: text(raw.summary, 600),
    products: records(raw.products, 12, (item) => {
      const name = text(item.name, 80);
      return name ? { name, detail: text(item.detail, 240), price: text(item.price, 60) } : null;
    }),
    buyers: records(raw.buyers, 6, (item) => {
      const name = text(item.name, 80);
      const share = typeof item.share === "number" && Number.isFinite(item.share) ? Math.max(0, Math.min(100, Math.round(item.share))) : null;
      return name ? { name, detail: text(item.detail, 240), share } : null;
    }),
    positioning: text(raw.positioning, 400),
    problem: text(raw.problem, 400),
    edge: text(raw.edge, 400),
    customers: stringList(raw.customers, 16).map((item) => item.trim().slice(0, 60)).filter(Boolean),
    competitors: records(raw.competitors, 24, (item) => {
      const name = text(item.name, 80);
      if (!name) return null;
      const state = item.state === "confirmed" || item.state === "rejected" ? item.state : "suggested";
      return {
        name,
        domain: text(item.domain, 120).replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase(),
        reason: text(item.reason, 240),
        state,
        origin: item.origin === "added" ? "added" : "suggested",
        libraryAds: typeof item.libraryAds === "number" && item.libraryAds > 0 ? Math.round(item.libraryAds) : 0,
      };
    }),
    assets: records(raw.assets, MAX_BRAND_FILES, (item) => {
      const key = text(item.key, 200);
      const kind = typeof item.kind === "string" && ASSET_KINDS.has(item.kind) ? item.kind as BrandAssetKind : null;
      if (!key || !kind) return null;
      return {
        key,
        kind,
        name: text(item.name, 140) || key.split("/").pop() || "File",
        mime: text(item.mime, 80),
        size: typeof item.size === "number" && item.size > 0 ? Math.round(item.size) : 0,
        addedAt: text(item.addedAt, 40),
        ...assetNotes(item),
      };
    }),
    figmaLinks: stringList(raw.figmaLinks, 6).map((item) => item.trim()).filter((item) => /^https:\/\/(www\.)?figma\.com\//.test(item)),
    adLinks: stringList(raw.adLinks, 12).map((item) => item.trim()).filter((item) => /^https:\/\/[^\s]+$/.test(item)).map((item) => item.slice(0, 500)),
    ...(raw.houseOff === true ? { houseOff: true } : {}),
    ...(typeof raw.heardFrom === "string" && raw.heardFrom.trim() ? { heardFrom: text(raw.heardFrom, 40) } : {}),
    manual: manual && typeof manual.key === "string"
      ? {
          key: manual.key,
          summary: text(manual.summary, 800),
          voice: text(manual.voice, 400),
          dos: stringList(manual.dos, 8).map((item) => item.slice(0, 200)),
          donts: stringList(manual.donts, 8).map((item) => item.slice(0, 200)),
          colors: stringList(manual.colors, 10).map((item) => item.slice(0, 60)),
          fonts: stringList(manual.fonts, 6).map((item) => item.slice(0, 60)),
        }
      : null,
    notes: text(raw.notes, 4000),
    confirmedAt: text(raw.confirmedAt, 40) || null,
  };
}

export function emptyLogo(): KitLogo {
  return { primary: null, light: null, dark: null, icon: null };
}

export function emptyVisual(): VisualStyle {
  return { kind: "product-ui", notes: "", references: [] };
}

export function blankKitFields(): Pick<BrandKit, "colors" | "fonts" | "buttons" | "logo" | "visual" | "headlines" | "tagline" | "ctas" | "audience" | "category" | "claims" | "proof" | "pages" | "summaryProvider" | "business"> {
  return {
    business: emptyBusiness(),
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
    ...(picture(logo.madeFrom) ? { madeFrom: picture(logo.madeFrom) } : {}),
  };
}

/** Older saved kits stored colors and fonts as strings and had no button list. Fill the current shape so the brand kit page can render them. */
export function coerceBrandKit(value: unknown): BrandKit | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<BrandKit> & { logoUrl?: string | null };
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) return null;
  const blank = blankKitFields();
  const paint = asPaint(raw.paint);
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
    business: coerceBusiness(raw.business),
    quotes: asQuotes(raw.quotes),
    ...(paint ? { paint } : {}),
    ...(raw.house === undefined ? {} : { house: asHouse(raw.house) }),
  };
}

const HEX = /^#[0-9a-f]{6}$/i;
const oneOf = <T extends string>(value: unknown, list: readonly T[]): T | null => (list.includes(value as T) ? (value as T) : null);

/** A stored house style in its current shape, or null when it holds no ad. */
export function asHouse(value: unknown): HouseStyle | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<HouseStyle>;
  const grounds = (Array.isArray(raw.grounds) ? raw.grounds : []).flatMap((item) => oneOf(item, ["page", "full", "dark", "photo"] as const) ?? []).slice(0, 24);
  if (!grounds.length) return null;
  const tones = (raw.tones ?? {}) as Record<string, unknown>;
  const tone = (key: "page" | "full" | "dark") => (typeof tones[key] === "string" && HEX.test(tones[key] as string) ? { [key]: (tones[key] as string).toLowerCase() } : {});
  return {
    grounds,
    tones: { ...tone("page"), ...tone("full"), ...tone("dark") },
    align: oneOf(raw.align, ["left", "center"] as const),
    upper: raw.upper === true,
    grid: raw.grid === true,
    picture: oneOf(raw.picture, ["product-ui", "photography", "illustration", "none", "mixed"] as const),
    density: oneOf(raw.density, ["low", "medium", "high"] as const),
    notes: typeof raw.notes === "string" ? raw.notes.replace(/\s+/g, " ").trim().slice(0, 280) : "",
    signature: typeof raw.signature === "string" ? raw.signature.slice(0, 80) : "",
    readAt: typeof raw.readAt === "string" ? raw.readAt.slice(0, 40) : "",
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
  format: AdFormat;
  /** Every size the ad was asked for, `format` first. Left out when it is one size. */
  formats?: AdFormat[];
  colors: AdColors;
  imagePrompt: string;
  imageUrl: string | null;
  /** Who wrote the copy and made the picture: the ones that answered, not the ones first in line. */
  providers: { copy: string; image: string };
  generationId?: string;
  logId?: string;
  /** The library ad whose structure this variant follows. */
  basedOn?: VariantReference | null;
  /** How the ad is built and what its layout says beyond headline, body and button. Older ads have only `layout`. */
  design?: AdDesign;
  /** The layout's name. The same as in `design`; the only one older ads have. */
  layout?: AdLayout;
  /** The channels or tools the ad names, drawn in place of a picture. */
  icons?: AdIcon[];
  /** Who said the quote, when a quote card prints a customer's words from the brand's site. */
  quoteBy?: string;
  /** Other headlines written for this ad that may be printed as well. */
  lines?: string[];
  /** The one thing the ad was planned to say, when the set was planned. */
  angle?: string;
  /** What a brief gives to post with the ad: the text over it, the line under it and the platform's button. Not drawn on the ad. */
  post?: { caption: string; headline: string; button: string };
};

/** What the checks said about an ad before it was shown. Kept in the log, never shown as a grade. */
export type AdCheck = {
  passed: boolean;
  /** Nothing about it is wrong, whatever the critic thought of it. */
  safe: boolean;
  /** The critic's average from 1 to 5. Null when only code looked at it. */
  score: number | null;
  scores?: Record<string, number>;
  notes: string[];
  revised: boolean;
  usd: number;
  ms: number;
};

export type VariantReference = {
  id: string;
  company: string;
  thumb: string;
  /** Where "Based on" leads. Library ads open in the library; a competitor's ad opens in the Radar. */
  href?: string;
  /** Why a competitor's ad was picked, e.g. "Running 94 days, still active". */
  why?: string;
};

export type ProviderStatus = {
  copy: "openai" | "gemini" | "anthropic" | "mock";
  image: "higgsfield" | "gemini" | "mock";
  missing: string[];
};
