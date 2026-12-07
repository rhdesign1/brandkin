import { supabaseConfigured } from "@/lib/auth";
import type { BrandKit } from "@/lib/generate/types";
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
  const { data } = await supabaseRest<{ kit: BrandKit }[]>(
    `brand_kits?user_id=eq.${encodeURIComponent(userId)}&select=kit&limit=1`,
  );
  const kit = data?.[0]?.kit;
  return kit?.name ? kit : null;
}
