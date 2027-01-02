import raw from "@/data/company-stages.json";
import { companyKey } from "@/lib/advertisers";

/**
 * How large the company behind an ad is. It is a fact about the company, not about one ad, so it is kept once per company
 * in data/company-stages.json and every ad of that company takes it:
 *
 * - seed_early: up to Series A and under about 100 people.
 * - scaleup: private and growing, Series B or later, or about 100 to 1,000 people.
 * - enterprise: 1,000 people or more, public, or part of a large corporation.
 *
 * A company that is not in the file has no stage; its ads stay out of the Stage filter until it is added.
 */
export type CompanyStage = "seed_early" | "scaleup" | "enterprise";

const BY_COMPANY = new Map<string, CompanyStage>();
for (const [stage, names] of Object.entries(raw as Record<CompanyStage, string[]>)) {
  for (const name of names) BY_COMPANY.set(companyKey(name), stage as CompanyStage);
}

export function stageOf(company: string | null | undefined): CompanyStage | null {
  return BY_COMPANY.get(companyKey(company)) ?? null;
}

/** Every company with a stage, as the backfill and the tests read it. */
export function companyStages(): [string, CompanyStage][] {
  return [...BY_COMPANY];
}
