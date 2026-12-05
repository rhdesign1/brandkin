/** Cosine similarity at or above this is the same advertiser or the same template. */
export const SIMILARITY_MIN = 0.84;

export function isSimilar(similarity: number): boolean {
  return similarity >= SIMILARITY_MIN;
}
