import { drawnColors, fontFace, primaryButton } from "@/lib/generate/templates";
import { cardLogo } from "@/lib/generate/ad-logo";
import type { AdIcon } from "@/lib/generate/ad-icons";
import type { AdColors, BrandKit, GeneratedVariant, KitButton, KitFont, KitLogo } from "@/lib/generate/types";
import type { Box } from "@/lib/blueprint/shape";
import { defaultParams, isFamily, type FamilyId, type RenderParams } from "@/lib/render/families";
import { asLayout, type ZoneLayout } from "@/lib/render/layout";

/** What one ad says and how it is drawn, apart from the brand it is drawn for. Kept with the ad, so it always comes back the same. */

export type Side = { label: string; lines: string[] };
export type TableRow = { label: string; us: string; them: string };
export type Message = { from: "them" | "us"; name: string; text: string };

/** The parts of an ad beyond headline, body and button. A layout reads only its own. */
export type AdExtras = {
  eyebrow?: string;
  stat?: { figure: string; label: string; source: string };
  quote?: { name: string; role: string; company: string };
  items?: string[];
  details?: { title: string; detail: string }[];
  before?: Side;
  after?: Side;
  table?: { us: string; them: string; rows: TableRow[] };
  messages?: Message[];
  event?: { title: string; when: string; where: string };
  post?: { name: string; role: string };
  note?: { title: string; detail: string };
  /**
   * A line chart drawn from one true number: the brand's line goes up or down to it, beside the way things were, which
   * stays level. No other value is on it, so it shows nothing the number does not say.
   */
  chart?: Chart;
};
export type Chart = { /** The number at the end of the brand's line, as the fact gives it. */ figure: string; /** What it measures. */ label: string; /** What the level line is: how it was before. */ base: string; shape: "up" | "down" };

export type Screen = { src: string; width: number; height: number; focus: Box | null };
/** Pictures the brand gave us. The generated one stays in the ad's imageUrl. */
export type AdMedia = { screen?: Screen; person?: string; partner?: string; customers?: string[]; /** The point of the ad's picture that stays in view when it is cropped, as shares of the picture. */ focal?: { x: number; y: number }; /** The ad's picture is one object on a calm ground of its own, light or dark: the words stand on it as they are, with no veil over the picture. */ plain?: "light" | "dark" };

export type AdDesign = {
  family: FamilyId;
  params: RenderParams;
  extras: AdExtras;
  media: AdMedia;
  /** Proofs the ad stands on. */
  proofs?: string[];
  /** Where the followed ad has its parts. With it the ad is drawn in those places; without it, as its family. */
  layout?: ZoneLayout;
};

export type AdSpec = AdDesign & {
  headline: string;
  body: string;
  cta: string;
  image: string | null;
  icons: AdIcon[];
  colors: AdColors;
  brand: { name: string; site: string; logo: KitLogo | null; display: KitFont | null; text: KitFont | null; button: KitButton };
};

/** Ads made before the families were kept named one of six layouts. */
const OLD: Record<string, FamilyId> = { photo: "photo_overlay", type: "poster", split: "split", stat: "stat", quote: "quote", stack: "stack" };

export function asFamily(value: unknown): FamilyId | null {
  if (isFamily(value)) return value;
  return typeof value === "string" && Object.hasOwn(OLD, value) ? OLD[value] : null;
}

/** A leading figure ("62%", "3x", "£1,200+") split from the words after it. */
export function splitFigure(line: string): { figure: string; label: string } | null {
  const match = line.match(/^\s*([$€£]?\d[\d.,]*(?:\s?(?:%|x|×|k|K|m|M|bn|h|hrs?|min|s)(?![\p{L}\p{N}]))?\+?)\s*(.*)$/u);
  return match ? { figure: match[1].trim(), label: match[2].trim() } : null;
}

export const siteOf = (kit: BrandKit | null) => (kit?.website ?? "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");

/** An older ad keeps no design; what it was is worked out from its layout, headline and byline. */
function oldDesign(variant: GeneratedVariant): AdDesign {
  const family = asFamily(variant.layout) ?? "stack";
  const figure = family === "stat" ? splitFigure(variant.headline) : null;
  if (family === "stat" && !figure) return { family: "poster", params: defaultParams("poster"), extras: {}, media: {} };
  const [name = "", ...rest] = (variant.quoteBy ?? "").split(", ");
  return {
    family,
    params: defaultParams(family),
    extras: { ...(figure ? { stat: { ...figure, source: "" } } : {}), ...(variant.quoteBy ? { quote: { name, role: rest.slice(0, -1).join(", "), company: rest.at(-1) ?? "" } } : {}) },
    media: {},
  };
}

export function designOf(variant: GeneratedVariant): AdDesign {
  return variant.design ?? oldDesign(variant);
}

/** One ad for one brand, ready to be drawn. The same for the preview and the exported file. */
export function adSpec(variant: GeneratedVariant, kit: BrandKit | null, keptLogo?: string | null): AdSpec {
  const design = designOf(variant);
  return {
    ...design,
    // Read the same way a file's are: while a row is being typed, the preview shows what the file will.
    extras: asExtras(design.extras),
    headline: variant.headline,
    body: variant.body,
    cta: variant.cta,
    image: variant.imageUrl,
    icons: variant.icons ?? [],
    colors: drawnColors(variant.colors, kit, design.params.ground),
    brand: { name: kit?.name ?? "", site: siteOf(kit), logo: cardLogo(kit, keptLogo), display: fontFace(kit, "display"), text: fontFace(kit, "text"), button: primaryButton(kit) },
  };
}

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const rows = (value: unknown, max: number): Record<string, unknown>[] => (Array.isArray(value) ? value : []).filter((item) => item && typeof item === "object").slice(0, max) as Record<string, unknown>[];
const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
const num = (value: unknown, low: number, high: number, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback);
const one = <T extends string>(value: unknown, values: readonly T[], fallback: T): T => (values.includes(value as T) ? (value as T) : fallback);

/** Extras as a model wrote them or a browser sent them, cut to what a layout can hold. Parts that are not whole are left out. */
export function asExtras(value: unknown): AdExtras {
  const raw = record(value) ?? {};
  const out: AdExtras = {};
  const eyebrow = line(raw.eyebrow, 40);
  if (eyebrow) out.eyebrow = eyebrow;
  const stat = record(raw.stat);
  if (stat && line(stat.figure, 16)) out.stat = { figure: line(stat.figure, 16), label: line(stat.label, 120), source: line(stat.source, 120) };
  const quote = record(raw.quote);
  if (quote && (line(quote.name, 80) || line(quote.company, 80))) out.quote = { name: line(quote.name, 80), role: line(quote.role, 80), company: line(quote.company, 80) };
  const items = (Array.isArray(raw.items) ? raw.items : []).map((item) => line(item, 90)).filter(Boolean).slice(0, 6);
  if (items.length >= 2) out.items = items;
  const details = rows(raw.details, 4).map((item) => ({ title: line(item.title, 50), detail: line(item.detail, 110) })).filter((item) => item.title);
  if (details.length >= 2) out.details = details;
  const side = (item: unknown): Side | null => {
    const found = record(item);
    const lines = (Array.isArray(found?.lines) ? found.lines : []).map((entry) => line(entry, 70)).filter(Boolean).slice(0, 4);
    return found && lines.length ? { label: line(found.label, 30), lines } : null;
  };
  const before = side(raw.before);
  const after = side(raw.after);
  if (before && after) Object.assign(out, { before, after });
  const table = record(raw.table);
  const tableRows = rows(table?.rows, 5).map((item) => ({ label: line(item.label, 50), us: line(item.us, 40), them: line(item.them, 40) })).filter((item) => item.label && item.us && item.them);
  if (table && tableRows.length >= 2) out.table = { us: line(table.us, 40), them: line(table.them, 40) || "The usual way", rows: tableRows };
  const messages = rows(raw.messages, 4).map((item): Message => ({ from: item.from === "us" ? "us" : "them", name: line(item.name, 40), text: line(item.text, 160) })).filter((item) => item.text);
  if (messages.length >= 2) out.messages = messages;
  const event = record(raw.event);
  if (event && (line(event.title, 90) || line(event.when, 60))) out.event = { title: line(event.title, 90), when: line(event.when, 60), where: line(event.where, 60) };
  const post = record(raw.post);
  if (post && line(post.name, 60)) out.post = { name: line(post.name, 60), role: line(post.role, 80) };
  const note = record(raw.note);
  if (note && line(note.title, 60)) out.note = { title: line(note.title, 60), detail: line(note.detail, 90) };
  const chart = record(raw.chart);
  if (chart && line(chart.figure, 16)) out.chart = { figure: line(chart.figure, 16), label: line(chart.label, 60), base: line(chart.base, 40), shape: chart.shape === "down" ? "down" : "up" };
  return out;
}

/** Addresses an ad may show a picture from: the person's own files, the web, or the picture itself. */
export function asPicture(value: unknown): string | null {
  return typeof value === "string" && (/^\/api\/brand\/assets\/[^\s"'<>]+$/.test(value) || /^https:\/\/[^\s"'<>]+$/.test(value) || /^data:image\/[a-z+.-]+[;,]/i.test(value)) ? value : null;
}

function asBox(value: unknown): Box | null {
  const raw = record(value);
  if (!raw) return null;
  const box = { x: num(raw.x, 0, 0.95, 0), y: num(raw.y, 0, 0.95, 0), w: num(raw.w, 0.05, 1, 1), h: num(raw.h, 0.05, 1, 1) };
  return { ...box, w: Math.min(box.w, 1 - box.x), h: Math.min(box.h, 1 - box.y) };
}

function asMedia(value: unknown): AdMedia {
  const raw = record(value) ?? {};
  const screen = record(raw.screen);
  const src = asPicture(screen?.src);
  const person = asPicture(raw.person);
  const partner = asPicture(raw.partner);
  const customers = (Array.isArray(raw.customers) ? raw.customers : []).flatMap((item) => asPicture(item) ?? []).slice(0, 9);
  const point = record(raw.focal);
  const focal = point && typeof point.x === "number" && typeof point.y === "number" && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1 ? { x: point.x, y: point.y } : null;
  return {
    ...(screen && src ? { screen: { src, width: num(screen.width, 1, 20_000, 1600), height: num(screen.height, 1, 20_000, 1000), focus: asBox(screen.focus) } } : {}),
    ...(person ? { person } : {}),
    ...(partner ? { partner } : {}),
    ...(customers.length ? { customers } : {}),
    ...(focal ? { focal } : {}),
    ...(raw.plain === "light" || raw.plain === "dark" ? { plain: raw.plain } : {}),
  };
}

export function asParams(value: unknown, family: FamilyId): RenderParams {
  const base = defaultParams(family);
  const raw = record(value) ?? {};
  return {
    align: one(raw.align, ["left", "center"], base.align),
    anchor: one(raw.anchor, ["top", "middle", "bottom"], base.anchor),
    ground: one(raw.ground, ["page", "dark", "full"], base.ground),
    side: one(raw.side, ["start", "end"], base.side),
    scale: num(raw.scale, 0.7, 1.4, base.scale),
    share: num(raw.share, 0.3, 0.7, base.share),
    frame: one(raw.frame, ["none", "card", "browser", "phone"], base.frame),
    upper: typeof raw.upper === "boolean" ? raw.upper : base.upper,
    decoration: one(raw.decoration, ["none", "grid", "rings"], base.decoration),
  };
}

/** A design read back from the log, or sent by a browser for an export. */
export function asDesign(value: unknown): AdDesign | null {
  const raw = record(value);
  const family = asFamily(raw?.family);
  if (!raw || !family) return null;
  const proofs = (Array.isArray(raw.proofs) ? raw.proofs : []).map((item) => line(item, 60)).filter(Boolean).slice(0, 8);
  const layout = asLayout(raw.layout);
  return { family, params: asParams(raw.params, family), extras: asExtras(raw.extras), media: asMedia(raw.media), ...(proofs.length ? { proofs } : {}), ...(layout ? { layout } : {}) };
}
