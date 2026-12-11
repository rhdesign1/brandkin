import type { AdCopy, AdFormat, BrandKit, KitButton, KitFont } from "@/lib/generate/types";
import { luminance } from "@/lib/generate/kit-shape";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

export function palette(kit: BrandKit | null, index: number): { bg: string; fg: string; accent: string } {
  const backgrounds = kit?.colors.filter((item) => item.role === "background") ?? [];
  const light = backgrounds.find((item) => item.surface === "light") ?? backgrounds[0];
  const dark = backgrounds.find((item) => item.surface === "dark");
  const surface = index % 2 === 1 && dark ? dark : light;
  const accent = kit?.colors.find((item) => item.usage === "cta") ?? kit?.colors.find((item) => item.role === "accent");
  const bg = surface?.hex ?? "#f4efe6";
  const fg = surface?.textOn ?? (luminance(bg) > 0.6 ? "#1c2430" : "#f7f4ee");
  return { bg, fg, accent: accent?.hex ?? "#e4572e" };
}

export function fontFace(kit: BrandKit | null, role: "display" | "text"): KitFont | null {
  return kit?.fonts.find((item) => item.role === role) ?? kit?.fonts[0] ?? null;
}

/**
 * The brand site's tracking, made safe for a headline at another size. Sites often give it in px for a 64 px display face;
 * applied as is to a smaller line it eats the spaces and words run together. Keep em values within a sane range, turn px into em
 * against the size it was measured at, and drop anything else.
 */
export function safeTracking(font: KitFont | null): string | undefined {
  const raw = font?.letterSpacing?.trim();
  if (!raw || raw === "normal") return undefined;
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return undefined;
  let em: number | null = null;
  if (raw.endsWith("em")) em = value;
  else if (raw.endsWith("px") && font?.sizePx) em = value / font.sizePx;
  if (em == null) return undefined;
  return `${Math.min(0.08, Math.max(-0.03, em)).toFixed(3)}em`;
}

export function primaryButton(kit: BrandKit | null): KitButton {
  return kit?.buttons.find((item) => item.role === "primary") ?? kit?.buttons[0] ?? {
    role: "primary",
    shape: "pill",
    radiusPx: 999,
    treatment: "fill",
    fill: "#111111",
    text: "#ffffff",
    border: null,
    padding: "0.7em 1.2em",
    casing: "as-typed",
    hasIcon: false,
  };
}

function fontStack(font: KitFont | null, fallback: string): string {
  return font?.family ? `"${font.family}", ${fallback}` : fallback;
}

function logoPlacement(archetypeNo: number): string {
  if (archetypeNo === 3) return "align-self:flex-end;";
  if (archetypeNo === 10) return "order:2;margin-top:12px;";
  return "align-self:flex-start;";
}

/** Text, button, and logo come from the kit. The image model only supplies a background. */
export function archetypeHtml(input: {
  archetypeNo: number;
  copy: AdCopy;
  format: AdFormat;
  colors: { bg: string; fg: string; accent: string };
  imageUrl: string | null;
  kit?: BrandKit | null;
}): string {
  const { copy, format, colors, imageUrl, kit } = input;
  const display = fontFace(kit ?? null, "display");
  const text = fontFace(kit ?? null, "text");
  const button = primaryButton(kit ?? null);
  const logo = kit?.logo.primary || kit?.logo.icon;
  const fill = button.treatment === "fill" ? (button.fill || colors.accent) : "transparent";
  const label = button.text || colors.bg;
  const radius = button.shape === "pill" ? 999 : button.radiusPx;
  const border = button.treatment === "outline" ? `1.5px solid ${button.border || label}` : "0";
  const transform = button.casing === "upper" ? "uppercase" : "none";
  const arrow = button.hasIcon ? " →" : "";
  // The visual is its own block between the copy and the button, not a wash behind the text that nobody could see.
  const bg = `background:${colors.bg};`;
  const fontLinks = [display?.cssUrl, text?.cssUrl].filter((item, index, list): item is string => Boolean(item) && list.indexOf(item) === index);
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(copy.headline)}</title>
${fontLinks.map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}" />`).join("\n")}
<style>
  html, body { margin: 0; }
  .ad { width: ${format.width}px; height: ${format.height}px; ${bg} color: ${colors.fg}; font-family: ${fontStack(text, "Arial, sans-serif")}; box-sizing: border-box; padding: 8%; display: flex; flex-direction: column; }
  .logo { height: ${Math.round(format.width / 28)}px; width: auto; max-width: 42%; object-fit: contain; margin-bottom: 4%; ${logoPlacement(input.archetypeNo)} }
  h1 { font-family: ${fontStack(display, "Georgia, serif")}; font-weight: ${display?.weight ?? 500}; font-size: ${display?.sizePx ? Math.round(display.sizePx * (format.width / 1280)) : Math.round(format.width / 14)}px; letter-spacing: ${safeTracking(display) ?? "normal"}; line-height: 0.95; margin: 0; }
  p { font-weight: ${text?.weight ?? 400}; font-size: ${text?.sizePx ? Math.round(text.sizePx * (format.width / 1280)) : Math.round(format.width / 32)}px; letter-spacing: ${safeTracking(text) ?? "normal"}; line-height: 1.35; max-width: 34em; }
  .visual { flex: 1; min-height: 0; margin: 5% 0; border-radius: ${Math.round(format.width / 60)}px; background: center / cover no-repeat; }
  .cta { margin-top: auto; align-self: flex-start; background: ${fill}; color: ${label}; border: ${border}; font-size: ${Math.round(format.width / 36)}px; border-radius: ${radius}px; padding: ${button.padding}; text-transform: ${transform}; }
</style>
</head>
<body>
  <article class="ad">
    ${logo ? `<img class="logo" alt="" src="${escapeHtml(logo)}" />` : ""}
    <h1>${escapeHtml(copy.headline)}</h1>
    <p>${escapeHtml(copy.body)}</p>
    ${imageUrl ? `<div class="visual" style="background-image:url('${escapeHtml(imageUrl)}')"></div>` : ""}
    <span class="cta">${escapeHtml(copy.cta)}${arrow}</span>
  </article>
</body>
</html>`;
}
