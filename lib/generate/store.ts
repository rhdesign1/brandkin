import { supabaseConfigured } from "@/lib/auth";
import { coerceBrandKit, type BrandKit, type HouseStyle } from "@/lib/generate/types";
import { supabaseRest } from "@/lib/supabase-rest";

/** The look of the brand's own ads as it is stored, whatever the kit in hand says. */
async function storedHouse(userId: string): Promise<unknown> {
  const { data } = await supabaseRest<{ house: unknown }[]>(`brand_kits?user_id=eq.${encodeURIComponent(userId)}&select=house:kit->house&limit=1`);
  return data?.[0]?.house ?? undefined;
}

export async function saveBrandKit(userId: string, kit: BrandKit): Promise<void> {
  if (!supabaseConfigured() || !userId || userId === "local") return;
  // The look of the brand's own ads is read and kept by the server: a kit that comes without one keeps the stored one.
  const house = kit.house === undefined ? await storedHouse(userId).catch(() => undefined) : kit.house;
  await supabaseRest("brand_kits?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ user_id: userId, kit: house === undefined ? kit : { ...kit, house }, updated_at: new Date().toISOString() }),
  });
}

/** Keeps a newly read look on the kit as it is stored now, so nothing the person changed meanwhile is lost. */
export async function saveHouseStyle(userId: string, house: HouseStyle | null): Promise<void> {
  const kit = await loadBrandKit(userId);
  if (kit) await saveBrandKit(userId, { ...kit, house });
}

export async function loadBrandKit(userId: string): Promise<BrandKit | null> {
  if (!supabaseConfigured() || !userId || userId === "local") return null;
  const { data } = await supabaseRest<{ kit: unknown }[]>(
    `brand_kits?user_id=eq.${encodeURIComponent(userId)}&select=kit&limit=1`,
  );
  // Kits saved by older versions miss fields (logo, colors, ...); bring every one up to the current shape.
  const kit = coerceBrandKit(data?.[0]?.kit);
  if (kit && kit.brandId === "local") kit.brandId = userId;
  return kit;
}

/**
 * The kit a run is made from: the one saved on the server, never the one the browser sends. That one only counts where no
 * kit is saved for the account, which is a local copy of the app or a brand from before kits were saved.
 */
export async function runKit(userId: string, sent?: unknown): Promise<BrandKit | null> {
  return (await loadBrandKit(userId).catch((error) => { console.error("[kit] read failed:", error); return null; })) ?? coerceBrandKit(sent);
}
