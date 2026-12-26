import { supabaseRest } from "@/lib/supabase-rest";
import { invalidateCache } from "@/lib/store";

export const LIBRARY_REMOVAL_NOTE = "Removed from the library as slop.";

export function scoutCandidateId(adId: string): string | null {
  if (!adId.startsWith("scout-")) return null;
  const id = adId.slice("scout-".length);
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
}

export function isAdsboardExport(ad: { sourceOrigin: string }): boolean {
  return ad.sourceOrigin === "adsboard_export";
}

export async function removeFromLibrary(ids: string[], actor: string): Promise<string> {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  const { data } = await supabaseRest<string>("rpc/remove_from_library", {
    method: "POST",
    body: JSON.stringify({ ad_ids: unique, note: LIBRARY_REMOVAL_NOTE, actor }),
  });
  invalidateCache();
  if (!data) throw new Error("Could not remove the ads.");
  return data;
}

export async function undoLibraryRemoval(removalId: string): Promise<void> {
  await supabaseRest("rpc/undo_library_removal", {
    method: "POST",
    body: JSON.stringify({ removal_id: removalId }),
  });
  invalidateCache();
}
