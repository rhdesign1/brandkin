import { domainName, nameKey } from "@/lib/generate/competitors";
import { loadBrandKit, saveBrandKit } from "@/lib/generate/store";
import type { Competitor } from "@/lib/generate/types";
import { linkedinSlug } from "@/lib/radar/apify";

/** What the person typed to add a competitor: a LinkedIn company page, a website or a name. */
export function parseCompetitorInput(raw: string): { name: string; domain: string | null; linkedinSlug: string | null } | null {
  const text = raw.trim().slice(0, 200);
  if (!text) return null;
  if (/linkedin\.com\//i.test(text)) {
    const slug = linkedinSlug(text);
    if (!slug) return null;
    const name = slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    return { name, domain: null, linkedinSlug: slug };
  }
  const bare = text.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/i.test(bare)) {
    const domain = bare.toLowerCase().replace(/\/.*$/, "");
    return { name: domainName(domain), domain, linkedinSlug: null };
  }
  return { name: text.slice(0, 80), domain: null, linkedinSlug: null };
}

/**
 * Keep the brand kit's competitor list in step with the radar: watching marks a competitor
 * confirmed (and adds one the person typed), unwatching returns it to a suggestion.
 * Without a stored kit there is nothing to update.
 */
export async function markKitCompetitor(
  userId: string,
  company: { name: string; domain: string | null },
  state: Competitor["state"],
): Promise<void> {
  const kit = await loadBrandKit(userId).catch(() => null);
  if (!kit) return;
  const key = nameKey(company.name);
  const list = kit.business.competitors ?? [];
  const index = list.findIndex((item) => nameKey(item.name) === key || (company.domain && item.domain === company.domain));
  if (index >= 0) {
    if (list[index].state === state) return;
    list[index] = { ...list[index], state };
  } else if (state === "confirmed") {
    list.push({ name: company.name, domain: company.domain ?? "", reason: "", state, origin: "added", libraryAds: 0 });
  } else {
    return;
  }
  kit.business.competitors = list;
  await saveBrandKit(userId, kit);
}
