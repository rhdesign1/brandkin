import type { CollageAd } from "@/components/auth-collage";
import { defaultFilters } from "@/lib/filters";
import { queryLibrary } from "@/lib/store";

export async function loadCollage(): Promise<CollageAd[]> {
  const result = await queryLibrary({ ...defaultFilters(), page: 1 }, { counts: false, pageSize: 9 }).catch(() => null);
  return (result?.ads ?? []).slice(0, 9).map((ad) => ({
    id: ad.id,
    company: ad.company,
    hook: ad.hook,
    platform: ad.platform,
    format: ad.format,
    mediaType: ad.mediaType,
  }));
}
