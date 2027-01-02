const SERIF = /serif(?! *sans)|times|georgia|garamond|baskerville|caslon|playfair|merriweather|lora|libre bodoni|bodoni|tiempos|freight|canela|ogg|domaine|reckless|editorial|fraunces|newsreader|spectral|crimson|cormorant|noto serif|pt serif|source serif|ibm plex serif|dm serif/i;
/** Fonts every computer has, or names that are only a fallback: nothing to load for them. */
const SYSTEM = /^(arial|helvetica( neue)?|georgia|times( new roman)?|verdana|tahoma|trebuchet ms|courier( new)?|menlo|monaco|consolas|segoe ui|system-ui|-apple-system|blinkmacsystemfont|sf pro.*|ui-.*|sans-serif|serif|monospace|inherit)$/i;

/** A font name as it may stand in a style: no quotes, brackets or anything that ends a value. */
export function cleanFamily(family: string | null | undefined): string {
  return (family || "").replace(/[^\p{L}\p{N} ._+&-]/gu, "").trim().slice(0, 80);
}

export const isSystemFont = (family: string) => SYSTEM.test(cleanFamily(family));

/** What stands in for a font nobody has a file of. The same free one in the preview and in the exported file. */
export function fallbackFamily(family: string | null | undefined): "Inter" | "Source Serif 4" {
  const name = cleanFamily(family);
  return SERIF.test(name) && !/sans/i.test(name) ? "Source Serif 4" : "Inter";
}

/** The brand's family first; where it cannot be loaded, a sans or a serif like it, never the browser's Times. */
export function fontStack(family: string | null | undefined): string | undefined {
  const name = cleanFamily(family);
  if (!name) return undefined;
  const fallback = fallbackFamily(name);
  const generic = fallback === "Inter" ? "ui-sans-serif, system-ui, sans-serif" : "ui-serif, Georgia, serif";
  return [...new Set([name, googleFamily(name), fallback])].map((item) => `"${item}"`).join(", ") + `, ${generic}`;
}

/**
 * The name Google Fonts knows a site's family by. Framer and others name their copies "Inter Display", "Inter Variable"
 * or "… Placeholder"; Google has one Inter with an optical-size axis.
 */
export function googleFamily(family: string): string {
  const base = family.replace(/\s+(variable|placeholder)\b.*$/i, "").trim();
  if (/^inter( display| tight)?$/i.test(base)) return /tight/i.test(base) ? "Inter Tight" : "Inter";
  return base;
}

/** Stylesheets to ask Google for, the fullest first: it answers 400 when a family lacks one of the weights, or is not there. */
export function googleSheets(family: string, weight: number): string[] {
  const name = encodeURIComponent(googleFamily(cleanFamily(family))).replace(/%20/g, "+");
  const own = Math.min(900, Math.max(100, Math.round((weight || 400) / 100) * 100));
  const sheet = (weights: number[]) => `https://fonts.googleapis.com/css2?family=${name}:wght@${[...new Set(weights)].sort((a, b) => a - b).join(";")}&display=swap`;
  return [...new Set([sheet([400, 500, 600, 700, own]), sheet([400, own]), sheet([400, 700]), `https://fonts.googleapis.com/css2?family=${name}&display=swap`])];
}
