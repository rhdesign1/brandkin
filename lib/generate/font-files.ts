import { assetSrc } from "@/lib/asset-src";
import { cleanFamily } from "@/lib/generate/font-stack";
import type { BrandKit, FontFace, KitFont } from "@/lib/generate/types";

/** Uploaded files go under a name of their own, so a brand font called Inter never takes the place of the app's Inter. */
const uploadedName = (family: string, role: KitFont["role"]) => `${cleanFamily(family)} uploaded${role === "text" ? " text" : ""}`;

/** The brand's fonts as ads use them: with the files the person uploaded, where there are any. */
export function withFontFiles(kit: Pick<BrandKit, "fonts" | "business"> | null): KitFont[] {
  if (!kit) return [];
  const filesOf = (role: KitFont["role"]) => kit.business.assets.filter((asset) => asset.kind === "font" && asset.font?.role === role);
  return kit.fonts.map((font) => {
    // One family for headlines and text needs its files only once.
    const role = [font, ...kit.fonts.filter((item) => item !== font && cleanFamily(item.family) === cleanFamily(font.family))].find((item) => filesOf(item.role).length)?.role;
    if (!role) return font;
    return { ...font, family: uploadedName(font.family, role), files: filesOf(role).map((asset): FontFace => ({ src: assetSrc(asset.key), weight: asset.font?.weight ?? 400, ...(asset.font?.variable ? { variable: true } : {}) })) };
  });
}

export type UploadedFace = { family: string; weight: string; src: string };

/**
 * Uploaded files as font faces. The only file of a family sets every weight, so a browser never draws a false bold from it;
 * with more files each stands for its own weight.
 */
export function uploadedFaces(fonts: Pick<KitFont, "family" | "files">[]): UploadedFace[] {
  return fonts.filter((font, index) => fonts.findIndex((item) => item.family === font.family) === index)
    .flatMap(({ family, files = [] }) => files.map(({ src, weight, variable }) => ({ family, src, weight: variable || files.length === 1 ? "100 900" : String(weight) })));
}

const WEIGHTS: [RegExp, number][] = [
  [/thin|hairline/i, 100], [/(extra|ultra)[-_ ]?light/i, 200], [/(semi|demi)[-_ ]?bold/i, 600], [/(extra|ultra)[-_ ]?bold|heavy/i, 800],
  [/black/i, 900], [/light/i, 300], [/medium/i, 500], [/bold/i, 700], [/regular|book|roman|normal/i, 400],
];

/** What a font file is, by its name: "Satoshi-SemiBold.woff2" is Satoshi at 600. */
export function readFontName(filename: string): { family: string; weight: number | null; variable: boolean } {
  const stem = filename.replace(/\.[a-z0-9]+$/i, "");
  const variable = /variable|\[[a-z,]+\]|VF($|[-_ ])/.test(stem);
  const weight = variable ? null : WEIGHTS.find(([pattern]) => pattern.test(stem))?.[1] ?? null;
  const family = stem
    .replace(/\[[^\]]*\]/g, " ").replace(/VF$/, "")
    .replace(/[-_ ]*(variable|(^|(?<=[-_ ]))vf\b|web|trial|(extra|ultra|semi|demi)[-_ ]?(light|bold)|thin|hairline|light|regular|book|roman|normal|medium|bold|black|heavy|italic|font)+$/gi, "")
    .replace(/[-_]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim();
  return { family, weight, variable };
}

const TYPES: Record<string, string> = { woff2: "font/woff2", otf: "font/otf", ttf: "font/ttf" };

/** Browsers name font files in many ways or not at all, so the ending decides. */
export function fontMime(filename: string): string | null {
  return TYPES[filename.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}
