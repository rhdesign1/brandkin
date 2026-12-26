import type { KitButton, KitColor, KitFont, VisualStyle } from "@/lib/generate/types";

export function luminance(hex: string): number {
  const raw = hex.replace("#", "");
  if (raw.length < 6) return 0.2;
  const channel = (start: number) => parseInt(raw.slice(start, start + 2), 16) / 255;
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

export function shapeFromRadius(radius: number): KitButton["shape"] {
  if (radius >= 100) return "pill";
  if (radius <= 2) return "square";
  return "rounded";
}

export function figmaFileKey(url: string): string | null {
  const match = url.match(/figma\.com\/(?:file|design|board|proto)\/([A-Za-z0-9]+)/i);
  return match?.[1] ?? null;
}

type Surface = { bg: string; text: string | null; where: string };
type Fill = { fill: string | null; text: string | null; treatment: string; label?: string; top?: number; header?: boolean };
type Weighted = { hex: string; count: number; uses?: number };
type Token = { name: string; hex: string };

const HEX6 = /^#[0-9a-fA-F]{6}$/;
/** Colors a browser paints when the site sets none: unvisited, visited and active links, and native button faces. */
const BROWSER_DEFAULTS = new Set(["#0000ee", "#551a8b", "#ee0000", "#efefef", "#f0f0f0", "#e9e9ed"]);
/** Controls that are site chrome, not the brand's buttons: consent banners, menus, language pickers. */
export const NOT_A_BUTTON = /^(cookies?|cookie settings|accept( all)?( cookies)?|allow( all)?( cookies)?|decline|reject( all)?|deny|preferences|manage( preferences| cookies)?|settings|close|menu|open menu|toggle menu|english|en|search)$/i;
const CALL_TO_ACTION = /get started|sign up|start free|book a|try |contact|request|join|demo|open app/i;

function rgb(hex: string): [number, number, number] | null {
  if (!HEX6.test(hex)) return null;
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

export function isBrowserDefault(hex: string | null | undefined): boolean {
  return !!hex && BROWSER_DEFAULTS.has(hex.toLowerCase());
}

/** A color with a hue: not white, near-white, near-black, grey or slate, and not a browser default. */
export function isChromatic(hex: string | null | undefined): boolean {
  if (!hex || isBrowserDefault(hex)) return false;
  const value = rgb(hex);
  if (!value) return false;
  const max = Math.max(...value) / 255;
  const min = Math.min(...value) / 255;
  const chroma = max - min;
  const lightness = (max + min) / 2;
  const saturation = chroma / (1 - Math.abs(2 * lightness - 1) || 1);
  return chroma >= 40 / 255 && max >= 60 / 255 && min <= 225 / 255 && saturation >= 0.25;
}

/** Euclidean distance in RGB: rough, but enough to tell two accents apart. */
export function colorDistance(a: string, b: string): number {
  const x = rgb(a);
  const y = rgb(b);
  if (!x || !y) return Infinity;
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

function relativeLuminance(hex: string): number {
  const value = rgb(hex);
  if (!value) return 0;
  const [r, g, b] = value.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const x = relativeLuminance(a);
  const y = relativeLuminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The text color to put on a fill: the one the site uses when it reads, else white or near-black. */
export function readableOn(bg: string, preferred: string | null | undefined, min = 3): string {
  if (preferred && HEX6.test(preferred) && !isBrowserDefault(preferred) && contrast(bg, preferred) >= min) return preferred.toLowerCase();
  return contrast(bg, "#ffffff") >= contrast(bg, "#111111") ? "#ffffff" : "#111111";
}

/** Rank design-token colors: names with brand count most, then cta and accent, then primary; a hex shared by many tokens wins. */
function rankTokens(tokens: Token[], pattern: RegExp, skip?: RegExp): string[] {
  const score = new Map<string, number>();
  for (const token of tokens) {
    if (!pattern.test(token.name) || skip?.test(token.name) || !isChromatic(token.hex)) continue;
    const weight = /brand/i.test(token.name) ? 3 : /cta|accent/i.test(token.name) ? 2 : 1;
    const hex = token.hex.toLowerCase();
    score.set(hex, (score.get(hex) ?? 0) + weight);
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
}

/**
 * Turn what the crawl saw into the kit palette. Accents come, in order, from a visible call-to-action with a hue
 * (header and hero first), the site's brand tokens, then the hue used on the most elements. White, black and greys
 * are used as accents only when the page has no color with a hue at all.
 */
export function assignColors(input: { surfaces: Surface[]; fills: Fill[]; link: string | null; links?: Weighted[]; palette?: Weighted[]; tokens?: Token[] }): KitColor[] {
  const valid = (hex: string | null | undefined): hex is string => typeof hex === "string" && HEX6.test(hex);
  const weightOf = (hex: string) => input.palette?.find((item) => item.hex.toLowerCase() === hex.toLowerCase())?.count ?? 0;

  // The page color is the body's, unless another surface clearly covers more of the page (a dark site on a white body).
  const surfaces = input.surfaces.filter((item) => valid(item.bg)).map((item) => ({ ...item, bg: item.bg.toLowerCase() }));
  const body = surfaces.find((item) => item.where === "body");
  const dominant = [...surfaces].sort((a, b) => weightOf(b.bg) - weightOf(a.bg))[0];
  const pageSurface = body && dominant && dominant.bg !== body.bg && weightOf(dominant.bg) > 1.5 * weightOf(body.bg) && !isChromatic(dominant.bg) ? dominant : body;
  const ordered = pageSurface ? [pageSurface, ...surfaces.filter((item) => item !== pageSurface)] : surfaces;
  const backgrounds: KitColor[] = [];
  for (const surface of ordered) {
    if (backgrounds.length >= 4) break;
    if (backgrounds.some((item) => colorDistance(item.hex, surface.bg) < 32)) continue;
    const text = surface === pageSurface ? surface.text ?? surfaces.find((item) => item.bg === surface.bg && item.text)?.text : surface.text;
    backgrounds.push({
      hex: surface.bg,
      role: "background",
      surface: luminance(surface.bg) > 0.62 ? "light" : "dark",
      textOn: readableOn(surface.bg, text, 2.5),
      usage: surface === pageSurface ? "page" : "section",
    });
  }
  const page = backgrounds.find((item) => item.usage === "page")?.hex ?? backgrounds[0]?.hex ?? "#ffffff";

  const fills = input.fills.map((item, index) => ({ ...item, index })).filter((item) => item.treatment === "fill" && valid(item.fill) && !isBrowserDefault(item.fill));
  const score = (item: (typeof fills)[number]) => (CALL_TO_ACTION.test(item.label ?? "") ? 4 : 0) + (item.header ? 3 : 0) + (item.top != null && item.top < 900 ? 2 : 0) - item.index * 0.01;
  const chromaticFills = fills.filter((item) => isChromatic(item.fill)).sort((a, b) => score(b) - score(a));
  const prominent = chromaticFills.filter((item) => item.header || (item.top != null && item.top < 1200));
  const brandTokens = rankTokens(input.tokens ?? [], /brand|accent|primary|cta/i, /link/i);
  const linkTokens = rankTokens(input.tokens ?? [], /link/i);
  // Frequent beats large: a hue on many elements says more about the brand than one big illustration.
  const palette = (input.palette ?? [])
    .filter((item) => valid(item.hex) && isChromatic(item.hex))
    .map((item) => ({ hex: item.hex.toLowerCase(), rank: Math.max(1, item.uses ?? 1) * Math.sqrt(item.count) }))
    .sort((a, b) => b.rank - a.rank);
  const links = (input.links?.length ? input.links : input.link ? [{ hex: input.link, count: 1 }] : [])
    .filter((item) => valid(item.hex) && !isBrowserDefault(item.hex) && contrast(page, item.hex) >= 2);
  const anyChromatic = chromaticFills.length > 0 || brandTokens.length > 0 || palette.length > 0 || links.some((item) => isChromatic(item.hex)) || backgrounds.some((item) => isChromatic(item.hex));

  const accents: KitColor[] = [];
  let cta: string | null = null;
  const ctaFill = prominent[0];
  if (ctaFill?.fill) {
    cta = ctaFill.fill.toLowerCase();
    accents.push({ hex: cta, role: "accent", surface: null, textOn: readableOn(cta, ctaFill.text), usage: "cta" });
  } else {
    const fromPage = brandTokens[0] ?? chromaticFills[0]?.fill?.toLowerCase() ?? palette[0]?.hex ?? backgrounds.find((item) => isChromatic(item.hex))?.hex ?? null;
    if (fromPage) {
      cta = fromPage;
      const sameFill = chromaticFills.find((item) => item.fill?.toLowerCase() === cta);
      accents.push({ hex: cta, role: "accent", surface: null, textOn: readableOn(cta, sameFill?.text), usage: "cta" });
    } else if (!anyChromatic) {
      const neutral = fills.find((item) => contrast(page, item.fill!) >= 1.5) ?? fills[0];
      if (neutral?.fill) {
        cta = neutral.fill.toLowerCase();
        accents.push({ hex: cta, role: "accent", surface: null, textOn: readableOn(cta, neutral.text), usage: "cta" });
      }
    }
  }

  const used = () => [...accents.map((item) => item.hex), ...backgrounds.map((item) => item.hex)];
  const distinct = (hex: string, min: number) => !!cta && colorDistance(hex, cta) >= min;
  const fillPool = chromaticFills.map((item) => ({ hex: item.fill!.toLowerCase(), text: item.text }));
  const tokenPool = brandTokens.map((hex) => ({ hex, text: null as string | null }));
  const pagePool = [...tokenPool, ...palette.map((item) => ({ hex: item.hex, text: null as string | null }))];
  // Another button color or declared brand token first, then a frequent hue that is clearly not the CTA's, then a shade of it.
  const secondChoice = fillPool.find((item) => distinct(item.hex, 32))
    ?? tokenPool.find((item) => distinct(item.hex, 40))
    ?? pagePool.find((item) => distinct(item.hex, 64))
    ?? [...fillPool, ...pagePool].find((item) => distinct(item.hex, 20));
  if (secondChoice) {
    accents.push({ hex: secondChoice.hex, role: "accent", surface: null, textOn: readableOn(secondChoice.hex, secondChoice.text), usage: "secondary" });
  } else if (!anyChromatic) {
    const neutral = input.fills.find((item) => {
      const hex = item.fill || item.text;
      return valid(hex) && !isBrowserDefault(hex) && hex.toLowerCase() !== cta && contrast(page, hex) >= 1.5;
    });
    const hex = neutral ? (neutral.fill || neutral.text)!.toLowerCase() : null;
    if (hex) accents.push({ hex, role: "accent", surface: null, textOn: readableOn(hex, neutral!.text), usage: "secondary" });
  }

  const chromaticLink = [...links].filter((item) => isChromatic(item.hex)).sort((a, b) => b.count - a.count)[0]?.hex;
  const tokenLink = linkTokens.find((hex) => contrast(page, hex) >= 2);
  const link = chromaticLink
    ?? tokenLink
    ?? (!anyChromatic ? links[0]?.hex : palette.find((item) => !used().includes(item.hex) && contrast(page, item.hex) >= 2)?.hex)
    ?? null;
  if (link) accents.push({ hex: link.toLowerCase(), role: "highlight", surface: null, textOn: null, usage: "link" });

  return [...backgrounds, ...accents].slice(0, 8);
}

export function fontSource(family: string, links: string[]): { source: KitFont["source"]; cssUrl: string | null } {
  const name = family.toLowerCase().split(",")[0]?.trim() ?? "";
  const google = links.find((href) => /fonts\.google/i.test(href) && decodeURIComponent(href).toLowerCase().includes(name.split(" ")[0] || name));
  if (google) return { source: "google", cssUrl: google };
  const adobe = links.find((href) => /typekit|fonts\.adobe|fontshare/i.test(href));
  if (adobe) return { source: "adobe", cssUrl: adobe };
  if (links.some((href) => /\.woff|\/fonts\//i.test(href))) return { source: "self-hosted", cssUrl: null };
  return { source: "system", cssUrl: null };
}

export function assignFonts(display: Omit<KitFont, "role" | "source" | "cssUrl"> | null, text: Omit<KitFont, "role" | "source" | "cssUrl"> | null, links: string[]): KitFont[] {
  const fonts: KitFont[] = [];
  if (display?.family) {
    const source = fontSource(display.family, links);
    fonts.push({ role: "display", ...display, ...source });
  }
  if (text?.family) {
    const source = fontSource(text.family, links);
    fonts.push({ role: "text", ...text, ...source });
  }
  return fonts;
}

export function assignButtons(raw: Array<{ fill: string | null; text: string | null; border: string | null; radius: number; padding: string; label: string; treatment: KitButton["treatment"]; hasIcon: boolean; casing: KitButton["casing"]; on?: string | null }>): KitButton[] {
  const buttons: KitButton[] = [];
  const usable = raw.filter((item) => !/^skip to\b/i.test(item.label) && !NOT_A_BUTTON.test(item.label.trim()) && !isBrowserDefault(item.fill));
  const fills = usable.filter((item) => item.treatment === "fill");
  const branded = fills.filter((item) => isChromatic(item.fill));
  const primary = branded.find((item) => CALL_TO_ACTION.test(item.label) && item.radius > 2)
    ?? branded.find((item) => item.radius > 2)
    ?? fills.find((item) => CALL_TO_ACTION.test(item.label) && item.radius > 2)
    ?? fills.find((item) => item.radius > 2)
    ?? branded[0]
    ?? fills[0]
    ?? usable[0];
  const textFor = (item: (typeof usable)[number]) => (item.fill ? readableOn(item.fill, item.text, 2) : item.text && !isBrowserDefault(item.text) ? item.text : "#111111");
  if (primary) buttons.push({ role: "primary", shape: shapeFromRadius(primary.radius), radiusPx: primary.radius, treatment: primary.treatment, fill: primary.fill, text: textFor(primary), border: primary.border, padding: primary.padding || "10px 18px", casing: primary.casing, hasIcon: primary.hasIcon });
  // The secondary sits next to the primary: same backdrop first, so a link in a dark announcement bar does not stand in for it.
  const others = usable.filter((item) => item !== primary);
  const sameGround = (item: (typeof usable)[number]) => !primary?.on || !item.on || item.on === primary.on;
  const secondary = others.find((item) => item.treatment !== primary?.treatment && sameGround(item))
    ?? others.find((item) => item.treatment !== primary?.treatment)
    ?? others.find(sameGround)
    ?? others[0];
  if (secondary) buttons.push({ role: "secondary", shape: shapeFromRadius(secondary.radius), radiusPx: secondary.radius, treatment: secondary.treatment, fill: secondary.fill, text: textFor(secondary), border: secondary.border, padding: secondary.padding || "10px 18px", casing: secondary.casing, hasIcon: secondary.hasIcon });
  return buttons;
}

export function guessVisual(headlines: string[]): VisualStyle["kind"] {
  const text = headlines.join(" ");
  if (/3d|render/i.test(text)) return "3d";
  if (/illustrat/i.test(text)) return "illustration";
  if (/photo|photography/i.test(text)) return "photography";
  if (/dashboard|platform|product|software|app/i.test(text)) return "product-ui";
  return "mixed";
}

export function visualPrompt(kind: VisualStyle["kind"], notes: string, archetype: string): string {
  return `Supporting visual for a B2B ad, ${kind.replace("-", " ")} style, ${archetype}. ${notes}. No text, no letters, no logo, no watermark.`;
}
