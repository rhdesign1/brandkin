import { supabaseConfigured } from "@/lib/auth";
import { coerceBrandKit, type BrandKit } from "@/lib/generate/types";
import { supabaseRest } from "@/lib/supabase-rest";

export async function saveBrandKit(userId: string, kit: BrandKit): Promise<void> {
  if (!supabaseConfigured() || !userId || userId === "local") return;
  await supabaseRest("brand_kits?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ user_id: userId, kit, updated_at: new Date().toISOString() }),
  });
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
