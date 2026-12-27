import { withFontFiles } from "@/lib/generate/font-files";
import { contrast, isChromatic, luminance } from "@/lib/generate/kit-shape";
import { apart, houseOf } from "@/lib/generate/house";
import { brandGradients, madeUpColors } from "@/lib/generate/paint";
import type { AdColors, BrandKit, KitButton, KitFont } from "@/lib/generate/types";

/** What an ad stands on: the brand's light page, its dark surface, or its full colour. */
export type Ground = "page" | "dark" | "full";

/**
 * The colors of one ad, taken from the kit the way the brand's site uses them. A site that paints with gradients gets its own
 * gradient on the ads set on a full color, and its light page on the rest; a site in solid colors gets solid colors only.
 */
export function palette(kit: BrandKit | null, ground: Ground): AdColors {
  const known = kit && !madeUpColors(kit.colors) ? kit.colors : [];
  const backgrounds = known.filter((item) => item.role === "background");
  const light = backgrounds.find((item) => item.surface === "light") ?? backgrounds[0];
  const dark = backgrounds.find((item) => item.surface === "dark");
  const [gradient] = brandGradients(kit);
  const surface = ground === "dark" && dark ? dark : light;
  const cta = known.find((item) => item.usage === "cta") ?? known.find((item) => item.role === "accent");
  // An ad set on the brand's full colour shows its hue: where the buttons are black or white, the other accent has it.
  const hue = ground === "full" && cta && !isChromatic(cta.hex) ? known.find((item) => item.role === "accent" && isChromatic(item.hex)) : undefined;
  const bg = surface?.hex ?? "#f4efe6";
  // The site's own text color, unless it is the grey of its body copy: a headline needs the strong one.
  const own = surface?.textOn && contrast(bg, surface.textOn) >= 9 ? surface.textOn : null;
  const fg = own ?? (known.length ? (luminance(bg) > 0.55 ? "#111111" : "#ffffff") : "#1c2430");
  const accent = (hue ?? cta)?.hex ?? (known.length ? fg : "#e4572e");
  const colors: AdColors = { bg, fg, accent, ...(gradient ? { ground: gradient.css, groundBase: gradient.base, groundText: gradient.text } : {}) };
  return inHouseTone(colors, houseOf(kit)?.tones[ground] ?? null, ground);
}

/** Black or white, whichever reads better on a colour. */
const inkOn = (colour: string) => (contrast(colour, "#111111") >= contrast(colour, "#ffffff") ? "#111111" : "#ffffff");

/**
 * Where the brand's own ads agree on the colour they stand on and it is not the site's, new ads stand on that colour.
 * A colour close to the site's own changes nothing, so the site's gradient and text colour stay.
 */
function inHouseTone(colors: AdColors, tone: string | null, ground: Ground): AdColors {
  if (!tone) return colors;
  if (ground === "full") {
    if (apart(tone, colors.groundBase ?? colors.accent) < 30) return colors;
    // One flat colour, so the site's gradient goes.
    return { bg: colors.bg, fg: colors.fg, accent: colors.accent, groundBase: tone, groundText: inkOn(tone) };
  }
  if (apart(tone, ground === "dark" ? darkGround(colors) : colors.bg) < 30) return colors;
  // A button in the ground's own colour would vanish on it.
  return { ...colors, bg: tone, fg: inkOn(tone), accent: apart(colors.accent, tone) < 60 ? inkOn(tone) : colors.accent };
}

export const INK = "#111216";

/** The dark an ad stands on: the brand's own darkest colour, or a plain ink where it has none. */
export function darkGround(colors: Pick<AdColors, "bg" | "fg" | "accent">): string {
  return [colors.bg, colors.fg, colors.accent].find((color) => luminance(color) < 0.3) ?? INK;
}

/** Ads made before the brand's site was read were painted in made-up colors. They take the brand's real ones once those are known. */
export function drawnColors(colors: AdColors | null | undefined, kit: BrandKit | null, ground: Ground): AdColors {
  const real = kit && kit.colors.length > 0 && !madeUpColors(kit.colors);
  if (!colors) return palette(kit, ground);
  return real && madeUpColors([{ hex: colors.bg }, { hex: colors.accent }]) ? palette(kit, ground) : colors;
}

export function fontFace(kit: BrandKit | null, role: "display" | "text"): KitFont | null {
  const fonts = withFontFiles(kit);
  return fonts.find((item) => item.role === role) ?? fonts[0] ?? null;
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
