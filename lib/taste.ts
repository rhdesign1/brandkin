/** Labels needed on each side before pending ads sort by taste. */
export const TASTE_MIN_EACH = 4;

export function tasteReady(positive: number, negative: number): boolean {
  return positive >= TASTE_MIN_EACH && negative >= TASTE_MIN_EACH;
}

/**
 * Taste is similarity to the nearest approved example minus similarity to the
 * nearest rejected example. Both inputs are cosine similarities in [-1, 1].
 */
export function tasteScore(bestPositive: number | null, bestNegative: number | null): number | null {
  if (bestPositive == null || bestNegative == null) return null;
  const score = bestPositive - bestNegative;
  return Math.round(Math.min(1, Math.max(-1, score)) * 1000) / 1000;
}
