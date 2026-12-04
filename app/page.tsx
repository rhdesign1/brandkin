import { LibraryView } from "@/components/library-view";
import { supabaseConfigured } from "@/lib/auth";
import { parseFilters } from "@/lib/filters";
import { canOpenAd } from "@/lib/search";
import { getAd, queryLibrary } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseFilters(await searchParams);
  const result = await queryLibrary({ ...filters, page: 1 });
  const [loaded, similarTo] = await Promise.all([
    filters.ad ? getAd(filters.ad) : Promise.resolve(null),
    filters.similar ? getAd(filters.similar) : Promise.resolve(null),
  ]);
  const focus = loaded && canOpenAd(loaded, filters) ? loaded : null;
  const similar = similarTo && canOpenAd(similarTo, filters) ? similarTo : null;
  return (
    <LibraryView
      filters={filters}
      result={result}
      focus={focus}
      similarTo={similar}
      serveMedia={supabaseConfigured()}
    />
  );
}
