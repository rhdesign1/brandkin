import { colorDistance, contrast, isChromatic } from "@/lib/generate/kit-shape";
import type { BrandKit, KitColor, KitGradient, KitPaint } from "@/lib/generate/types";

/**
 * One painted area as the crawl saw it. `image` is its gradient, null for a solid color; `base` the solid color, or the one under
 * the gradient. `width` and `height` are the element's own box, `seen` the part of it on the page.
 */
export type RawPaint = { image: string | null; base: string; width: number; height: number; seen: { x: number; y: number; w: number; h: number }; kind: "zone" | "button" };

type Rgba = { r: number; g: number; b: number; a: number };

const SAFE = /^(?:(?:repeating-)?(?:linear|radial|conic)-gradient\([a-z0-9#.,%()\s/-]*\)(?:\s*,\s*)?)+$/i;
const COLOR = /(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|#[0-9a-f]{3,8}\b|\btransparent\b/i;

/** Only gradients pass: this text ends up in a style attribute, so nothing that could load or close anything may be in it. */
export function safeGradient(value: unknown): string | null {
  return typeof value === "string" && value.length <= 1200 && SAFE.test(value.trim()) && !/url|expression|var|image\(/i.test(value) ? value.trim() : null;
}

/** Splits at commas outside brackets. */
function parts(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === "(") depth += 1;
    else if (text[index] === ")") depth -= 1;
    else if (text[index] === "," && depth === 0) {
      out.push(text.slice(from, index).trim());
      from = index + 1;
    }
  }
  out.push(text.slice(from).trim());
  return out.filter(Boolean);
}

function hex2(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
}

function parse(color: string): Rgba | null {
  const value = color.trim().toLowerCase();
  if (value === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const rgb = value.match(/^rgba?\(([^)]+)\)$/);
  if (rgb) {
    const [r, g, b, a = 1] = rgb[1].split(/[\s,/]+/).filter(Boolean).map((item) => (item.endsWith("%") ? Number.parseFloat(item) / 100 : Number.parseFloat(item)));
    return [r, g, b, a].every(Number.isFinite) ? { r, g, b, a } : null;
  }
  const short = value.match(/^#([0-9a-f]{3,4})$/);
  const full = short ? `#${[...short[1]].map((char) => char + char).join("")}` : value;
  const long = full.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/);
  if (!long) return null;
  const at = (start: number) => Number.parseInt(long[1].slice(start, start + 2), 16);
  return { r: at(0), g: at(2), b: at(4), a: long[2] ? Number.parseInt(long[2], 16) / 255 : 1 };
}

function over(top: Rgba, base: string): string {
  const under = parse(base) ?? { r: 255, g: 255, b: 255, a: 1 };
  const mix = (a: number, b: number) => a * top.a + b * (1 - top.a);
  return `#${hex2(mix(top.r, under.r))}${hex2(mix(top.g, under.g))}${hex2(mix(top.b, under.b))}`;
}

const percent = (px: number, of: number) => `${Math.round((px / Math.max(1, of)) * 1000) / 10}%`;

/** A color stop: its color, and its places in percent of the gradient's length. */
function stopOf(part: string, length: number): { color: string; at: number[] } | null {
  const color = part.match(COLOR)?.[0];
  if (!color) return null;
  const at = [...part.replace(color, " ").matchAll(/(-?[\d.]+)(px|%)/g)].map((match) => (match[2] === "%" ? Number(match[1]) : (Number(match[1]) / Math.max(1, length)) * 100));
  return { color, at };
}

/**
 * One layer of a background, sized in percent so it fits an ad of any size. Null for what is no ground: a grid or dot
 * pattern drawn with hard 1 px stops, a repeating pattern, or a color space this cannot read.
 */
function layerOf(layer: string, width: number, height: number): { css: string; colors: Rgba[] } | null {
  const match = layer.match(/^(linear|radial|conic)-gradient\((.*)\)$/i);
  if (!match) return null;
  const kind = match[1].toLowerCase();
  const list = parts(match[2]);
  const shape = COLOR.test(list[0] ?? "") ? null : list.shift() ?? null;
  const angle = shape?.match(/^(-?[\d.]+)deg$/)?.[1];
  const sideways = angle ? Math.abs(Math.sin((Number(angle) * Math.PI) / 180)) > 0.7 : /to (left|right)/.test(shape ?? "");
  const length = kind === "radial" ? Math.max(width, height) / 2 : sideways ? width : height;
  const stops = list.map((part) => stopOf(part, length));
  if (stops.length < 2 || stops.some((stop) => !stop || !parse(stop.color))) return null;
  if (kind !== "conic" && list.some((part) => /(?:^|\s)[\d.]+px/.test(part)) && Math.max(...stops.flatMap((stop) => stop!.at)) < 3) return null;
  let head = shape;
  if (kind === "radial" && shape) {
    const [size = "", place] = shape.split(/\s*\bat\b\s*/);
    const px = [...size.matchAll(/([\d.]+)px/g)].map((item) => Number(item[1]));
    const across = px.length ? `${percent(px[0], width)} ${percent(px[1] ?? px[0], height)}` : size.trim();
    const spot = place?.trim().split(/\s+/).map((item, index) => (item.endsWith("px") ? percent(Number.parseFloat(item), index ? height : width) : item)).join(" ");
    head = [across, spot ? `at ${spot}` : ""].filter(Boolean).join(" ");
  }
  const drawn = stops.map((stop) => [stop!.color, ...stop!.at.map((at) => `${Math.round(at * 10) / 10}%`)].join(" "));
  return { css: `${kind}-gradient(${[head, ...drawn].filter(Boolean).join(", ")})`, colors: visible(stops.map((stop) => ({ color: parse(stop!.color)!, at: stop!.at[0] ?? null }))) };
}

/** The colors that show between the start and the end: a stop past the edge only tints the way there. */
function visible(stops: { color: Rgba; at: number | null }[]): Rgba[] {
  const last = stops.length - 1;
  const placed = stops.map((stop, index) => ({ color: stop.color, at: stop.at ?? (index / Math.max(1, last)) * 100 }));
  return [0, 20, 40, 60, 80, 100].map((spot) => {
    const next = placed.findIndex((stop) => stop.at >= spot);
    if (next <= 0) return placed[next === 0 ? 0 : last].color;
    const [a, b] = [placed[next - 1], placed[next]];
    const t = b.at === a.at ? 1 : (spot - a.at) / (b.at - a.at);
    const alpha = a.color.a + (b.color.a - a.color.a) * t;
    // Mixed the way browsers do it, so a fade to "transparent" keeps its hue.
    const mix = (x: number, y: number) => (alpha ? (x * a.color.a * (1 - t) + y * b.color.a * t) / alpha : 0);
    return { r: mix(a.color.r, b.color.r), g: mix(a.color.g, b.color.g), b: mix(a.color.b, b.color.b), a: alpha };
  });
}

function spreadOf(colors: string[]): number {
  let widest = 0;
  for (const a of colors) for (const b of colors) widest = Math.max(widest, colorDistance(a, b));
  return widest;
}

/** White or near-black on a gradient: the one that reads on most of it, white when both do. A bright corner does not decide. */
function textFor(colors: string[]): string {
  const reads = (ink: string) => colors.filter((color) => contrast(color, ink) >= 3).length;
  return reads("#ffffff") >= reads("#111111") || reads("#ffffff") >= colors.length * 0.65 ? "#ffffff" : "#111111";
}

/** The site's gradient as an ad can use it, or null when the layers show no real change of a brand color. */
export function readGradient(raw: Pick<RawPaint, "image" | "base" | "width" | "height">): KitGradient | null {
  if (!raw.image || raw.image === "none") return null;
  const layers = parts(raw.image)
    .map((layer) => layerOf(layer, raw.width, raw.height))
    .filter((layer) => layer !== null)
    // A film of one color over a button is not a gradient, though it is written as one.
    .filter((layer) => new Set(layer.colors.map((color) => over(color, "#808080"))).size > 1);
  if (!layers.length) return null;
  // Layers are listed top first. Each is mixed over what shows under it, from the bottom up.
  let seen = [raw.base.toLowerCase()];
  let base = seen[0];
  for (const layer of [...layers].reverse()) {
    const colors = layer.colors;
    if (colors.every((color) => color.a > 0.98)) {
      seen = colors.map((color) => over(color, "#ffffff"));
      base = seen.filter(isChromatic).sort((a, b) => colorDistance(a, "#ffffff") - colorDistance(b, "#ffffff"))[Math.floor(seen.filter(isChromatic).length / 2)] ?? seen[0];
    } else {
      seen = [...seen, ...colors.filter((color) => color.a > 0.02).map((color) => over(color, base))];
    }
  }
  seen = Array.from(new Set(seen));
  if (!isChromatic(base)) base = seen.find(isChromatic) ?? base;
  if (seen.length < 2 || !isChromatic(base) || spreadOf(seen) < 36) return null;
  const css = safeGradient(layers.map((layer) => layer.css).join(", "));
  return css ? { css, base, colors: seen.slice(0, 6), text: textFor(seen) } : null;
}

const SCREEN = 1280 * 800;

const areaOf = (box: RawPaint["seen"]) => box.w * box.h;

/** The part of `a` that `b` covers, 0 to 1. */
function coverage(a: RawPaint["seen"], b: RawPaint["seen"]): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? (w * h) / Math.max(1, areaOf(a)) : 0;
}

/**
 * How the site paints: by gradient when its colored areas and buttons are mostly gradients, by solid color otherwise.
 * White, grey and black areas say nothing about it, so they do not count.
 */
export function readPaint(raw: RawPaint[]): KitPaint {
  const read = raw.map((area) => ({ area, gradient: readGradient(area) }));
  const gradientZones = read.filter((item) => item.gradient && item.area.kind === "zone").sort((a, b) => areaOf(b.area.seen) - areaOf(a.area.seen));
  let gradient = 0;
  let solid = 0;
  const counted: RawPaint[] = [];
  const found: { item: KitGradient; weight: number }[] = [];
  for (const { area, gradient: item } of [...gradientZones, ...read.filter((entry) => !gradientZones.includes(entry))]) {
    if (!item && (area.image || !isChromatic(area.base))) continue;
    // A button says as much as a tenth of a screen: small, but chosen with care.
    const weight = area.kind === "button" ? 0.1 : Math.min(areaOf(area.seen) / SCREEN, 1.5);
    // Layers over one another are one area: the color under a gradient, a glow over a glow, a wrapper in a wrapper.
    const again = area.kind === "zone" && counted.some((other) => other.kind === "zone" && coverage(area.seen, other.seen) > 0.6);
    if (!again) {
      if (item) gradient += weight;
      else solid += weight;
      counted.push(area);
    }
    if (!item) continue;
    // A pale tint is a backdrop, and a box far larger than what shows is cut: neither carries the look on its own.
    const strength = Math.min(1, spreadOf([...item.colors.filter(isChromatic), "#ffffff"]) / 220);
    const whole = areaOf(area.seen) / Math.max(1, area.width * area.height) > 0.7 ? 1 : 0.2;
    // One that fades into its own text color leaves a corner where the words get lost, so it comes last.
    const clear = item.colors.every((color) => contrast(color, item.text) >= 2.6) ? 1 : 0.05;
    found.push({ item, weight: weight * strength * whole * clear * (area.kind === "button" ? 0.5 : 1) });
  }
  found.sort((a, b) => b.weight - a.weight);
  const gradients: KitGradient[] = [];
  for (const { item } of found) {
    if (gradients.length >= 3) break;
    const alike = (kept: KitGradient) => kept.css === item.css || (colorDistance(kept.base, item.base) < 24 && Math.abs(spreadOf(kept.colors) - spreadOf(item.colors)) < 30);
    if (!gradients.some(alike)) gradients.push(item);
  }
  return { style: gradients.length && gradient > solid ? "gradient" : "solid", gradients };
}

export function asPaint(value: unknown): KitPaint | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Partial<KitPaint>;
  const hex = (item: unknown): item is string => typeof item === "string" && /^#[0-9a-f]{6}$/i.test(item);
  const gradients = (Array.isArray(raw.gradients) ? raw.gradients : []).flatMap((item): KitGradient[] => {
    const css = safeGradient(item?.css);
    if (!css || !hex(item?.base) || !hex(item?.text)) return [];
    return [{ css, base: item.base, colors: (Array.isArray(item.colors) ? item.colors : []).filter(hex).slice(0, 6), text: item.text }];
  }).slice(0, 3);
  return { style: raw.style === "gradient" && gradients.length ? "gradient" : "solid", gradients };
}

/** Colors Adkin made up when it could not read a site. They were never the brand's. */
const MADE_UP = new Set(["#f4efe6", "#1c2430", "#123047", "#e4572e"]);

export function madeUpColors(colors: Pick<KitColor, "hex">[]): boolean {
  return colors.length > 0 && colors.every((color) => MADE_UP.has(color.hex.toLowerCase()));
}

/** The gradients to use now: none when the site is mostly solid, or when the person moved the brand to other colors since. */
export function brandGradients(kit: Pick<BrandKit, "colors" | "paint"> | null): KitGradient[] {
  if (kit?.paint?.style !== "gradient") return [];
  const own = kit.colors.map((color) => color.hex).filter(isChromatic);
  return kit.paint.gradients.filter((item) => own.some((hex) => [item.base, ...item.colors].some((color) => colorDistance(color, hex) < 90)));
}
