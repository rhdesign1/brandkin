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
type Fill = { fill: string | null; text: string | null; treatment: string };

export function assignColors(input: { surfaces: Surface[]; fills: Fill[]; link: string | null }): KitColor[] {
  const out: KitColor[] = [];
  const seen = new Set<string>();
  function add(color: KitColor) {
    const key = `${color.role}:${color.usage}:${color.hex}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(color);
  }
  for (const surface of input.surfaces) {
    if (!/^#[0-9a-fA-F]{6}$/.test(surface.bg)) continue;
    add({
      hex: surface.bg,
      role: "background",
      surface: luminance(surface.bg) > 0.62 ? "light" : "dark",
      textOn: surface.text,
      usage: surface.where === "body" ? "page" : "section",
    });
  }
  const primary = input.fills.find((item) => item.treatment === "fill" && item.fill);
  if (primary?.fill) add({ hex: primary.fill, role: "accent", surface: null, textOn: primary.text, usage: "cta" });
  const secondary = input.fills.find((item) => item !== primary && (item.fill || item.text));
  if (secondary) add({ hex: secondary.fill || secondary.text || "#111111", role: "accent", surface: null, textOn: secondary.text, usage: "secondary" });
  if (input.link && /^#[0-9a-fA-F]{6}$/.test(input.link)) {
    add({ hex: input.link, role: "highlight", surface: null, textOn: null, usage: "link" });
  }
  return out.slice(0, 8);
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

export function assignButtons(raw: Array<{ fill: string | null; text: string | null; border: string | null; radius: number; padding: string; label: string; treatment: KitButton["treatment"]; hasIcon: boolean; casing: KitButton["casing"] }>): KitButton[] {
  const buttons: KitButton[] = [];
  const usable = raw.filter((item) => !/^skip to\b/i.test(item.label));
  const fills = usable.filter((item) => item.treatment === "fill");
  const callToAction = /get started|sign up|start free|book a|try |contact|request|join|demo|open app/i;
  const primary = fills.find((item) => callToAction.test(item.label) && item.radius > 2)
    ?? fills.find((item) => item.radius > 2)
    ?? fills[0]
    ?? usable[0];
  if (primary) buttons.push({ role: "primary", shape: shapeFromRadius(primary.radius), radiusPx: primary.radius, treatment: primary.treatment, fill: primary.fill, text: primary.text || "#111111", border: primary.border, padding: primary.padding || "10px 18px", casing: primary.casing, hasIcon: primary.hasIcon });
  const secondary = usable.find((item) => item !== primary && item.treatment !== primary?.treatment)
    ?? usable.find((item) => item !== primary);
  if (secondary) buttons.push({ role: "secondary", shape: shapeFromRadius(secondary.radius), radiusPx: secondary.radius, treatment: secondary.treatment, fill: secondary.fill, text: secondary.text || "#111111", border: secondary.border, padding: secondary.padding || "10px 18px", casing: secondary.casing, hasIcon: secondary.hasIcon });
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
