import type { BrandKit } from "@/lib/generate/types";

/**
 * What a new reading of the site may add to a brand: only what is still empty. Nothing the person wrote or answered is
 * changed, and the look (colours, fonts, logo) is left alone. An ad can say no more than the brand's profile knows, so a
 * profile with nothing in it gives ads that fit any company.
 */
export function fillProfile(base: BrandKit, fresh: BrandKit): { kit: BrandKit; filled: string[] } {
  const filled: string[] = [];
  const text = (name: string, own: string | null | undefined, read: string | null | undefined): string => {
    if (own?.trim()) return own;
    if (read?.trim()) filled.push(name);
    return read?.trim() ? read : own ?? "";
  };
  const list = <T,>(name: string, own: T[] | undefined, read: T[] | undefined): T[] => {
    if (own?.length) return own;
    if (read?.length) filled.push(name);
    return read?.length ? read : own ?? [];
  };
  // A first read without a browser kept the site's own description as the voice. A voice is how they write, not what they sell.
  const thin = base.source === "scraped" && Boolean(fresh.voice?.trim()) && fresh.summaryProvider !== "extracted";
  if (thin && fresh.voice !== base.voice) filled.push("voice");
  const business = {
    ...base.business,
    summary: text("what you do", base.business.summary, fresh.business.summary),
    sellsTo: base.business.sellsTo ?? fresh.business.sellsTo,
    products: list("products", base.business.products, fresh.business.products),
    buyers: list("buyers", base.business.buyers, fresh.business.buyers),
    positioning: text("positioning", base.business.positioning, fresh.business.positioning),
    problem: text("the problem you solve", base.business.problem, fresh.business.problem),
    edge: text("what only you do", base.business.edge, fresh.business.edge),
    customers: list("customers", base.business.customers, fresh.business.customers),
  };
  const kit: BrandKit = {
    ...base,
    business,
    audience: text("audience", base.audience, fresh.audience),
    category: text("category", base.category, fresh.category),
    tagline: text("tagline", base.tagline, fresh.tagline),
    claims: list("claims", base.claims, fresh.claims),
    ctas: list("buttons", base.ctas, fresh.ctas),
    headlines: list("headlines", base.headlines, fresh.headlines),
    proof: list("proof", base.proof, fresh.proof),
    quotes: list("quotes", base.quotes, fresh.quotes),
    voice: thin ? fresh.voice : base.voice || fresh.voice,
    ...(thin ? { source: "extracted" as const, summaryProvider: fresh.summaryProvider } : {}),
  };
  return { kit, filled };
}
