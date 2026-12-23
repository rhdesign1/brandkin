import { iconPicture } from "@/lib/generate/ad-icon-art";
import type { AdIcon } from "@/lib/generate/ad-icons";
import { adLogo } from "@/lib/generate/ad-logo";
import { contrast, isChromatic, luminance } from "@/lib/generate/kit-shape";
import type { AdLayout } from "@/lib/generate/layouts";
import { brandGradients, madeUpColors, safeGradient } from "@/lib/generate/paint";
import type { AdColors, AdCopy, AdFormat, BrandKit, KitButton, KitFont } from "@/lib/generate/types";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

/**
 * The colors of one ad, taken from the kit the way the brand's site uses them. A site that paints with gradients gets its own
 * gradient on the ads set on a full color, and its light page on the rest; a site in solid colors gets solid colors only.
 */
export function palette(kit: BrandKit | null, index: number, layout?: AdLayout): AdColors {
  const known = kit && !madeUpColors(kit.colors) ? kit.colors : [];
  const backgrounds = known.filter((item) => item.role === "background");
  const light = backgrounds.find((item) => item.surface === "light") ?? backgrounds[0];
  const dark = backgrounds.find((item) => item.surface === "dark");
  const gradients = brandGradients(kit);
  const onDark = gradients.length ? false : layout === "stat" || (index % 2 === 1 && layout !== "type");
  const surface = onDark && dark ? dark : light;
  const cta = known.find((item) => item.usage === "cta") ?? known.find((item) => item.role === "accent");
  // A type ad is set on the accent. A brand whose buttons are black or white shows its color there instead.
  const hue = layout === "type" && cta && !isChromatic(cta.hex) ? known.find((item) => item.role === "accent" && isChromatic(item.hex)) : undefined;
  const bg = surface?.hex ?? "#f4efe6";
  // The site's own text color, unless it is the grey of its body copy: a headline needs the strong one.
  const own = surface?.textOn && contrast(bg, surface.textOn) >= 9 ? surface.textOn : null;
  const fg = own ?? (known.length ? (luminance(bg) > 0.55 ? "#111111" : "#ffffff") : "#1c2430");
  const accent = (hue ?? cta)?.hex ?? (known.length ? fg : "#e4572e");
  const ground = layout === "stat" ? gradients[1] ?? gradients[0] : gradients[0];
  return { bg, fg, accent, ...(ground ? { ground: ground.css, groundBase: ground.base, groundText: ground.text } : {}) };
}

/** Ads made before the brand's site was read were painted in made-up colors. They take the brand's real ones once those are known. */
export function drawnColors(colors: AdColors | null | undefined, kit: BrandKit | null, layout: AdLayout): AdColors {
  const real = kit && kit.colors.length > 0 && !madeUpColors(kit.colors);
  if (!colors) return palette(kit, 0, layout);
  return real && madeUpColors([{ hex: colors.bg }, { hex: colors.accent }]) ? palette(kit, 0, layout) : colors;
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
  colors: AdColors;
  imageUrl: string | null;
  icons?: AdIcon[];
  layout?: AdLayout;
  kit?: BrandKit | null;
}): string {
  const { copy, format, colors, imageUrl, kit } = input;
  const display = fontFace(kit ?? null, "display");
  const text = fontFace(kit ?? null, "text");
  const button = primaryButton(kit ?? null);
  const icons = input.icons?.length ? iconPicture(input.icons, colors) : null;
  const gradient = input.layout === "type" || input.layout === "stat" ? safeGradient(colors.ground) : null;
  const ink = gradient ? colors.groundText ?? "#ffffff" : colors.fg;
  const logo = adLogo(kit?.logo, luminance(ink) > 0.55);
  // On a gradient the button is the ink color, as the brand's own site does it: the accent would sink into the ground.
  const fill = gradient ? ink : button.treatment === "fill" ? (button.fill || colors.accent) : "transparent";
  const label = gradient ? (contrast(colors.accent, ink) >= 3 ? colors.accent : "#111111") : button.text || colors.bg;
  const radius = button.shape === "pill" ? 999 : button.radiusPx;
  const border = button.treatment === "outline" ? `1.5px solid ${button.border || label}` : "0";
  const transform = button.casing === "upper" ? "uppercase" : "none";
  const arrow = button.hasIcon ? " →" : "";
  // The visual is its own block between the copy and the button, not a wash behind the text that nobody could see.
  const bg = `background:${gradient ? `${gradient}, ${colors.groundBase ?? colors.accent}` : colors.bg};`;
  const fontLinks = [display?.cssUrl, text?.cssUrl].filter((item, index, list): item is string => Boolean(item) && list.indexOf(item) === index);
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(copy.headline)}</title>
${fontLinks.map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}" />`).join("\n")}
<style>
  html, body { margin: 0; }
  .ad { width: ${format.width}px; height: ${format.height}px; ${bg} color: ${ink}; font-family: ${fontStack(text, "Arial, sans-serif")}; box-sizing: border-box; padding: 8%; display: flex; flex-direction: column; }
  .logo { height: ${Math.round(format.width / 28)}px; width: auto; max-width: 42%; object-fit: contain; margin-bottom: 4%; ${logoPlacement(input.archetypeNo)} }
  h1 { font-family: ${fontStack(display, "Georgia, serif")}; font-weight: ${display?.weight ?? 500}; font-size: ${display?.sizePx ? Math.round(display.sizePx * (format.width / 1280)) : Math.round(format.width / 14)}px; letter-spacing: ${safeTracking(display) ?? "normal"}; line-height: 0.95; margin: 0; }
  p { font-weight: ${text?.weight ?? 400}; font-size: ${text?.sizePx ? Math.round(text.sizePx * (format.width / 1280)) : Math.round(format.width / 32)}px; letter-spacing: ${safeTracking(text) ?? "normal"}; line-height: 1.35; max-width: 34em; }
  .visual { flex: 1; min-height: 0; margin: 5% 0; border-radius: ${Math.round(format.width / 60)}px; background: center / cover no-repeat; }
  .cta { margin-top: auto; align-self: flex-start; background: ${fill}; color: ${label}; border: ${border}; font-size: ${Math.round(format.width / 36)}px; border-radius: ${radius}px; padding: ${button.padding}; text-transform: ${transform}; }
</style>
</head>
<body>
  <article class="ad">
    ${logo ? `<img class="logo" alt="" src="${escapeHtml(logo.src)}"${logo.chip ? ' style="background:#fff;padding:1%;border-radius:8px"' : ""} />` : ""}
    <h1>${escapeHtml(copy.headline)}</h1>
    <p>${escapeHtml(copy.body)}</p>
    ${icons ? `<div class="visual" style="position:relative;overflow:hidden;container-type:size;background:${escapeHtml(icons.background)}">${icons.markup}</div>` : imageUrl ? `<div class="visual" style="background-image:url('${escapeHtml(imageUrl)}')"></div>` : ""}
    <span class="cta">${escapeHtml(copy.cta)}${arrow}</span>
  </article>
</body>
</html>`;
}
