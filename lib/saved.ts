import { supabaseConfigured } from "@/lib/auth";
import { supabaseRest } from "@/lib/supabase-rest";

function cleanId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 200) return null;
  return trimmed;
}

/** Newest first, then any local-only ids that are not on the server yet. */
export function mergeSaved(server: string[], local: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of [...server, ...local]) {
    const clean = cleanId(id);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export async function listSaved(userId: string): Promise<string[]> {
  if (!supabaseConfigured()) return [];
  const { data } = await supabaseRest<{ ad_id: string }[]>(
    `saved_ads?user_id=eq.${encodeURIComponent(userId)}&select=ad_id&order=created_at.desc`,
  );
  return data.map((row) => row.ad_id).filter((id) => cleanId(id));
}

export async function setSaved(userId: string, adId: string, saved: boolean): Promise<void> {
  const id = cleanId(adId);
  if (!id || !supabaseConfigured()) return;
  if (saved) {
    await supabaseRest("saved_ads?on_conflict=user_id,ad_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ user_id: userId, ad_id: id }),
    });
    return;
  }
  await supabaseRest(
    `saved_ads?user_id=eq.${encodeURIComponent(userId)}&ad_id=eq.${encodeURIComponent(id)}`,
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
}

/** Keep server rows, and insert bookmarks that exist only in this browser. */
export async function absorbSaved(userId: string, local: string[]): Promise<string[]> {
  const server = await listSaved(userId);
  const have = new Set(server);
  const extras = local.map(cleanId).filter((id): id is string => Boolean(id && !have.has(id)));
  if (extras.length && supabaseConfigured()) {
    await supabaseRest("saved_ads", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(extras.map((ad_id) => ({ user_id: userId, ad_id }))),
    });
  }
  return mergeSaved(server, extras);
}
