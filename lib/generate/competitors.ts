import { composeText, copyBackend } from "@/lib/generate/providers";
import type { BrandKit, Competitor } from "@/lib/generate/types";
import type { Ad } from "@/lib/types";

const SUGGEST_PROMPT = [
  "You name the direct competitors of one company, for a B2B ad tool that will show the person their competitors' ads.",
  "A direct competitor sells a product that the same buyer would compare when choosing. Skip marketplaces, agencies and tools that only sit next to the product.",
  "Prefer companies that advertise on LinkedIn or Meta. Use real companies with their real primary domain. If you are not sure a company exists, leave it out.",
  "Give 10 to 12, the closest first, each with one short reason a buyer would compare them.",
  'JSON only: {"competitors":[{"name":"","domain":"example.com","reason":""}]}',
].join("\n");

/** Lowercase name without legal suffixes, punctuation or a domain ending, for matching library companies. */
export function nameKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\.(com|io|ai|co|app|so|dev|net|org|cz|de|uk|us)(\/.*)?$/, "")
    .replace(/\b(inc|ltd|llc|gmbh|s\.r\.o|sro|corp|corporation|hq|technologies|labs)\b\.?/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

/** How many library ads each competitor has. A company matches on its name or its domain without the ending. */
export function countLibraryAds(ads: Pick<Ad, "company">[], competitors: { name: string; domain: string }[]): number[] {
  const counts = new Map<string, number>();
  for (const ad of ads) {
    const key = nameKey(ad.company || "");
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return competitors.map((item) => {
    const keys = [nameKey(item.name), nameKey(item.domain)].filter(Boolean);
    return Math.max(0, ...keys.map((key) => counts.get(key) ?? 0));
  });
}

export function profileBrief(kit: BrandKit): string {
  const business = kit.business;
  return [
    `Company: ${kit.name} (${kit.website.replace(/^https?:\/\//, "").replace(/\/$/, "")})`,
    business.summary ? `What it is: ${business.summary}` : "",
    kit.category ? `Category: ${kit.category}` : "",
    business.sellsTo ? `Sells to: ${business.sellsTo}` : "",
    business.products.length ? `Products: ${business.products.map((item) => `${item.name}${item.detail ? ` (${item.detail})` : ""}`).join("; ")}` : "",
    business.buyers.length ? `Buyers: ${business.buyers.map((item) => item.name).join("; ")}` : kit.audience ? `Buyers: ${kit.audience}` : "",
    business.positioning ? `Positioning: ${business.positioning}` : "",
    business.problem ? `Problem: ${business.problem}` : "",
  ].filter(Boolean).join("\n");
}

export function domainName(domain: string): string {
  const host = domain.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  const base = host.split(".")[0] || host;
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : domain;
}

/** The same question, for the first few only: a short answer that comes back fast, to show while the whole list is still on its way. */
const FIRST_PROMPT = SUGGEST_PROMPT
  .replace("Give 10 to 12, the closest first, each with one short reason a buyer would compare them.", "Give only the 4 closest, the closest first. Leave the reason out: only the name and the domain.")
  .replace('JSON only: {"competitors":[{"name":"","domain":"example.com","reason":""}]}', 'JSON only: {"competitors":[{"name":"","domain":"example.com"}]}');

/**
 * Ask the copy model for competitors. Returns an empty list when no model is configured, never invented placeholders.
 * `first` asks for the four closest only, with little thinking, so they can be shown at once.
 */
export async function suggestCompetitors(kit: BrandKit, first = false): Promise<{ competitors: Omit<Competitor, "libraryAds">[]; provider: string }> {
  // Thinking tokens count against the output budget, so leave room for them and the list. The first few get 45 s in
  // all: of any limit, 20 s are kept back for the fallback model, and with less the first model was cut off after 5 s.
  const composed = await composeText(first ? FIRST_PROMPT : SUGGEST_PROMPT, profileBrief(kit), first ? { json: true, maxOutputTokens: 4096, thinking: "LOW", timeoutMs: 45_000 } : { json: true, maxOutputTokens: 16384 }).catch(() => null);
  // "mock" only when no model is configured; a configured model that failed is "error".
  if (!composed?.text || composed.provider === "mock") return { competitors: [], provider: copyBackend() === "mock" ? "mock" : "error" };
  try {
    const text = composed.text;
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { competitors?: { name?: string; domain?: string; reason?: string }[] };
    const own = nameKey(kit.name);
    const ownDomain = nameKey(kit.website);
    const seen = new Set<string>();
    const competitors = (parsed.competitors ?? []).flatMap((item) => {
      const name = String(item.name ?? "").trim().slice(0, 80);
      const domain = String(item.domain ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").slice(0, 120);
      const key = nameKey(name);
      if (!name || !key || key === own || key === ownDomain || seen.has(key)) return [];
      seen.add(key);
      return [{ name, domain, reason: String(item.reason ?? "").trim().slice(0, 240), state: "suggested" as const, origin: "suggested" as const }];
    }).slice(0, first ? 4 : 12);
    return { competitors, provider: composed.provider };
  } catch {
    return { competitors: [], provider: composed.provider };
  }
}
