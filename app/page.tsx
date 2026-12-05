import { LibraryView } from "@/components/library-view";
import { currentActor } from "@/lib/actor";
import { supabaseConfigured } from "@/lib/auth";
import { defaultFilters, parseFilters } from "@/lib/filters";
import { capabilities } from "@/lib/plan";
import { canOpenAd } from "@/lib/search";
import { getAd, queryLibrary } from "@/lib/store";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  const caps = capabilities(actor.plan);
  const requested = parseFilters(await searchParams);
  const filters = caps.filters && caps.search ? requested : { ...defaultFilters(), ad: requested.ad };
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
      plan={actor.plan}
    />
  );
}
