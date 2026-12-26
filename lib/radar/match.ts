import type { ProviderAd } from "@/lib/radar/provider";
import { companyKey } from "@/lib/radar/display";

/**
 * Whether an ad from a keyword search belongs to the company. LinkedIn's keyword search also returns
 * ads that only mention the word, so keep an ad when its advertiser's name is the company's name or
 * a short form of it ("Cue" for Cuedesk), or when the ad links to the company's domain.
 */
export function fromCompany(ad: Pick<ProviderAd, "advertiserName" | "advertiserUrl" | "payerName" | "introText" | "headline">, company: { name: string; domain: string | null }): boolean {
  const names = [companyKey(company.name), company.domain ? companyKey(company.domain) : ""].filter((key) => key.length >= 2);
  for (const value of [ad.advertiserName, ad.payerName]) {
    const key = companyKey(value || "");
    if (!key) continue;
    if (names.some((name) => name === key || (key.length >= 3 && (name.startsWith(key) || key.startsWith(name))))) return true;
  }
  const domain = company.domain?.toLowerCase().replace(/^www\./, "");
  if (!domain) return false;
  return [ad.advertiserUrl, ad.introText, ad.headline].some((text) => (text || "").toLowerCase().includes(domain));
}
