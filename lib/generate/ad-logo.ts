import type { BrandKit, KitLogo } from "@/lib/generate/types";

export type AdLogo = {
  src: string;
  /** Nobody knows how the picture looks on this ground, so it stands on a white chip. */
  chip: boolean;
};

/** A short mark of a logo picture, so a kit does not carry the picture twice. */
export function logoKey(src: string): string {
  return src.length <= 300 ? src : `${src.length}:${src.slice(-48)}`;
}

/** An inline SVG taken from a page often lacks its namespace, and a browser then refuses to show it as a picture. */
function drawable(src: string): string {
  if (!src.startsWith("data:image/svg+xml") || src.includes(";base64") || /xmlns(%3D|=)/i.test(src)) return src;
  return src.replace(/(%3C|<)svg/i, `$1svg${encodeURIComponent(' xmlns="http://www.w3.org/2000/svg"')}`);
}

/** The logo to print on a ground: the white version where the words are white, the brand's own elsewhere. */
export function adLogo(logo: KitLogo | null | undefined, onDark: boolean): AdLogo | null {
  const own = logo?.primary ?? logo?.icon ?? null;
  if (!logo || !own) return null;
  const current = logo.madeFrom === logoKey(own);
  if (onDark) return current && logo.light ? { src: logo.light, chip: false } : { src: drawable(own), chip: true };
  return { src: current && logo.dark ? logo.dark : drawable(own), chip: false };
}

/** The logo an ad prints: the brand's as it is now, so ads made before the logo was known have it too. `kept` is the one saved with the ad. */
export function cardLogo(kit: BrandKit | null, kept?: string | null): KitLogo | null {
  if (kit?.logo.primary || kit?.logo.icon) return kit.logo;
  return kept ? { primary: kept, light: null, dark: null, icon: null } : null;
}
