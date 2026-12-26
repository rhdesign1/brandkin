import { logoKey } from "@/lib/generate/ad-logo";
import { madeUpColors } from "@/lib/generate/paint";
import type { BrandKit, KitButton, KitColor, KitLogo, KitPaint } from "@/lib/generate/types";

/** What one look at the brand's homepage tells about its look. */
export type SiteLook = { colors: KitColor[]; buttons: KitButton[]; logo: KitLogo; paint: KitPaint };

/** Does the kit still need a look at the site? True for kits from before Adkin knew how a site paints. */
export function needsLook(kit: Pick<BrandKit, "website" | "paint"> | null): boolean {
  return Boolean(kit?.website && !kit.paint);
}

/**
 * Puts the site's look into a kit. What the person chose stays: the site's colors, buttons and logo go in only where the kit
 * has none of its own, or only the ones Adkin made up when it could not read the site.
 */
export function withLook(kit: BrandKit, look: SiteLook): BrandKit {
  const blank = !kit.colors.length || madeUpColors(kit.colors);
  const own = kit.logo.primary ?? kit.logo.icon;
  const fromLook = look.logo.primary ?? look.logo.icon;
  // The versions for dark and light grounds belong to one picture: they go in only when it is this kit's logo.
  // Versions it already has may be the person's own, so they stay.
  const versions = own && fromLook && look.logo.madeFrom === logoKey(own) && kit.logo.madeFrom !== logoKey(own);
  return {
    ...kit,
    paint: look.paint,
    colors: blank && look.colors.length ? look.colors : kit.colors,
    buttons: kit.buttons.length ? kit.buttons : look.buttons,
    logo: !own ? look.logo : versions ? { ...kit.logo, light: look.logo.light, dark: look.logo.dark, madeFrom: look.logo.madeFrom } : kit.logo,
  };
}
