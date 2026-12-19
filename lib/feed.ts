import { valueLabel } from "./taxonomy";

const NAMED_RATIOS: Record<string, number> = {
  "1:1": 1,
  "4:5": 4 / 5,
  "1.91:1": 1.91,
  "16:9": 16 / 9,
  "9:16": 9 / 16,
};

/** Width ÷ height. Pixel size wins. A named ratio is next. Format defaults are only the last resort. */
export function creativeRatio(ad: {
  width?: number | null;
  height?: number | null;
  aspectRatio?: string | null;
  format?: string | null;
  mediaType?: string | null;
}): number {
  if (ad.width && ad.height && ad.width > 0 && ad.height > 0) return ad.width / ad.height;
  const named = ad.aspectRatio ? NAMED_RATIOS[ad.aspectRatio] : undefined;
  if (named) return named;
  if (ad.mediaType === "video" || ad.format === "video") return 9 / 16;
  if (ad.format === "document") return 1.91;
  if (ad.format === "carousel") return 1;
  return 4 / 5;
}

/** Wider than 2.2:1 or taller than 1:2.2. Stitched carousels land here. Missing sizes are not odd. */
export function isOddAspect(width?: number | null, height?: number | null): boolean {
  if (!width || !height || width <= 0 || height <= 0) return false;
  const ratio = width / height;
  return ratio > 2.2 || ratio < 1 / 2.2;
}

export function appendAds<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  if (!incoming.length) return current;
  const seen = new Set(current.map((item) => item.id));
  const next = incoming.filter((item) => !seen.has(item.id));
  return next.length ? [...current, ...next] : current;
}

/** Hook line on a card. Untagged Drive ads have no hook yet, so the card shows the format instead. */
export function cardHeadline(hook: string | null | undefined, format: string | null | undefined): string {
  const text = hook?.trim();
  if (text) return text;
  const label = format?.trim();
  if (!label) return "Ad";
  return valueLabel("format", label);
}
