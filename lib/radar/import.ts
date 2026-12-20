import { nameKey } from "@/lib/generate/competitors";
import { loadBrandKit, saveBrandKit } from "@/lib/generate/store";
import type { BrandKit } from "@/lib/generate/types";
import type { Plan } from "@/lib/plan";
import { radarProvider } from "@/lib/radar/provider";
import { ensureCompetitor, listWatched, radarStorage, shouldSync, startSync, watchCompetitor } from "@/lib/radar/store";
import { competitorLimit, type RadarCompetitor } from "@/lib/radar/types";

export type KitCompany = { name: string; domain: string | null };

/** The competitors a brand kit has confirmed, closest first. */
export function confirmedCompetitors(kit: BrandKit | null): KitCompany[] {
  return (kit?.business.competitors ?? [])
    .filter((item) => item.state === "confirmed" && item.name.trim())
    .map((item) => ({ name: item.name.trim().slice(0, 80), domain: item.domain?.trim().toLowerCase().slice(0, 120) || null }));
}

/**
 * Watch the competitors confirmed in onboarding, up to the plan's limit, and start reading the ads of
 * any the radar has not read recently. Ones already watched are left alone. Returns the watched list.
 */
export async function watchKitCompetitors(userId: string, plan: Plan, companies: KitCompany[]): Promise<RadarCompetitor[]> {
  if (!radarStorage() || !userId || userId === "local") return [];
  const watched = await listWatched(userId);
  const limit = competitorLimit(plan);
  const seen = new Set(watched.map((item) => nameKey(item.name)));
  const provider = radarProvider();
  let count = watched.length;
  for (const company of companies) {
    if (count >= limit) break;
    const key = nameKey(company.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const row = await ensureCompetitor(company);
    if (watched.some((item) => item.id === row.id)) continue;
    await watchCompetitor(userId, row.id, "brand_kit");
    count += 1;
    if (provider.configured() && shouldSync(row, false)) await startSync(provider, row).catch(() => undefined);
  }
  return count === watched.length ? watched : listWatched(userId);
}

/** Add competitors confirmed elsewhere (a kit saved only in the browser) to the stored kit, as confirmed. */
export async function confirmInKit(userId: string, companies: KitCompany[]): Promise<void> {
  const kit = await loadBrandKit(userId).catch(() => null);
  if (!kit || !companies.length) return;
  const list = [...(kit.business.competitors ?? [])];
  let changed = false;
  for (const company of companies) {
    const key = nameKey(company.name);
    const index = list.findIndex((item) => nameKey(item.name) === key || (company.domain && item.domain === company.domain));
    if (index >= 0) {
      if (list[index].state !== "confirmed") {
        list[index] = { ...list[index], state: "confirmed" };
        changed = true;
      }
    } else {
      list.push({ name: company.name, domain: company.domain ?? "", reason: "", state: "confirmed", origin: "added", libraryAds: 0 });
      changed = true;
    }
  }
  if (!changed) return;
  kit.business.competitors = list.slice(0, 24);
  await saveBrandKit(userId, kit);
}
