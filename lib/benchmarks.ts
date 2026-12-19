/**
 * Advertisers Robin treats as good benchmarks. Their creatives are positive
 * (approved-side) examples for taste and slop scoring. Match is case-insensitive
 * on the whole company name.
 */
export const POSITIVE_BENCHMARKS = [
  "Mews",
  "Infisical",
  "Numeric",
  "Foundever",
  "Trustpilot",
  "Labelbox",
  "Conga",
  "Mailchimp",
  "HubSpot",
  "TrueLayer",
  "Expensify",
  "EBANX",
  "Rapyd",
  "Benchling",
  "Certara",
  "UiPath",
] as const;

const BENCHMARK_KEYS = new Set(POSITIVE_BENCHMARKS.map((name) => name.toLowerCase()));

export function isPositiveBenchmark(company: string | null | undefined): boolean {
  return BENCHMARK_KEYS.has((company ?? "").trim().toLowerCase());
}
