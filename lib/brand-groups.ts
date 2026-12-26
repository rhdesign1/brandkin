import { companyKey, type AdvertiserReview, type AdvertiserStatus } from "./advertisers";

export type BrandItem = { id: string; company: string; taste_score: number | null };

export type BrandGroup<T extends BrandItem = BrandItem> = {
  key: string;
  company: string;
  items: T[];
  taste: number | null;
  status: AdvertiserStatus;
};

const RANK: Record<AdvertiserStatus, number> = { block: 0, allow: 1, unknown: 2 };

/** One row per advertiser that still has ads in the loaded queue. */
export function groupBrands<T extends BrandItem>(items: T[], reviews: AdvertiserReview[]): BrandGroup<T>[] {
  const reviewByKey = new Map(reviews.map((review) => [review.company_key, review]));
  const groups = new Map<string, BrandGroup<T>>();
  for (const item of items) {
    const key = companyKey(item.company) || "unknown";
    const existing = groups.get(key);
    if (existing) existing.items.push(item);
    else {
      const review = reviewByKey.get(key);
      groups.set(key, {
        key,
        company: review?.company || item.company || "Unknown",
        items: [item],
        taste: null,
        status: review?.status ?? "unknown",
      });
    }
  }
  for (const group of groups.values()) {
    const scores = group.items.map((item) => item.taste_score).filter((score): score is number => score != null);
    group.taste = scores.length
      ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100) / 100
      : null;
  }
  return [...groups.values()].sort(
    (a, b) => RANK[a.status] - RANK[b.status] || b.items.length - a.items.length || a.company.localeCompare(b.company),
  );
}

export function blockedBrandMarks(reviews: AdvertiserReview[]): Record<string, "block"> {
  const marks: Record<string, "block"> = {};
  for (const review of reviews) {
    if (review.status === "block") marks[review.company_key] = "block";
  }
  return marks;
}
