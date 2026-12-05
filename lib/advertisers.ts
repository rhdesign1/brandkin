import { POSITIVE_BENCHMARKS, isPositiveBenchmark } from "./benchmarks";

export type AdvertiserStatus = "allow" | "block" | "unknown";

export type AdvertiserReview = {
  company_key: string;
  company: string;
  status: AdvertiserStatus;
};

const BLOCKED_ADVERTISERS = ["GitGuardian", "SS&C Blue Prism", "MoEngage"] as const;

const BLOCKED_KEYS = new Set(BLOCKED_ADVERTISERS.map((name) => name.toLowerCase()));

export function companyKey(company: string | null | undefined): string {
  return (company ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function advertiserStatus(company: string | null | undefined): AdvertiserStatus {
  const key = companyKey(company);
  if (BLOCKED_KEYS.has(key)) return "block";
  if (isPositiveBenchmark(company)) return "allow";
  return "unknown";
}

/** Allow sorts and flags the candidate. Block drops it at ingest. Neither publishes or rejects. */
export function ingestDecision(company: string | null | undefined): { drop: boolean; fastTrack: boolean } {
  const status = advertiserStatus(company);
  if (status === "block") return { drop: true, fastTrack: false };
  if (status === "allow") return { drop: false, fastTrack: true };
  return { drop: false, fastTrack: false };
}

export const ALLOWED_ADVERTISERS = POSITIVE_BENCHMARKS;
