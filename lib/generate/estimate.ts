/**
 * What one generation run costs us, before it runs.
 *
 * These are list prices per call, in US dollars, as the providers publish them. They are estimates:
 * the real bill depends on prompt length, retries and which image backend is set. Change a price here
 * and every estimate in the app follows.
 */

/** Ads made per send. The composer always asks for four variants. */
export const VARIANTS_PER_RUN = 4;

/** One 1024px image from gemini-2.5-flash-image (about 1,290 output tokens at $30 per million). */
export const IMAGE_PRICE = 0.039;

/** Copy for one variant: brief, headline and critic pass on the copy model, a few thousand tokens in and out. */
export const COPY_PRICE = 0.008;

/** Reading one uploaded image or library ad as a reference (about 1,300 input tokens on a vision model). */
export const REFERENCE_PRICE = 0.004;

/** A video reference is read as a handful of frames, so it costs several images. */
export const VIDEO_REFERENCE_PRICE = 0.02;

export type CostLine = { label: string; amount: number };
export type CostEstimate = { total: number; lines: CostLine[]; variants: number };

export function estimateRun({ images = 0, videos = 0, variants = VARIANTS_PER_RUN }: { images?: number; videos?: number; variants?: number }): CostEstimate {
  const lines: CostLine[] = [
    { label: `${variants} images`, amount: variants * IMAGE_PRICE },
    { label: `Copy for ${variants} ads`, amount: variants * COPY_PRICE },
  ];
  if (images > 0) lines.push({ label: `Reading ${images} ${images === 1 ? "image" : "images"}`, amount: images * REFERENCE_PRICE });
  if (videos > 0) lines.push({ label: `Reading ${videos} ${videos === 1 ? "video" : "videos"}`, amount: videos * VIDEO_REFERENCE_PRICE });
  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  return { total, lines, variants };
}

/** Dollars to two decimals, and never "$0.00" for a cost that is not zero. */
export function formatCost(amount: number): string {
  if (amount > 0 && amount < 0.01) return "<$0.01";
  return `$${amount.toFixed(2)}`;
}
