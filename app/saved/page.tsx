import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LibrarySkeleton } from "@/components/library-skeleton";
import { LibraryView } from "@/components/library-view";
import { currentActor } from "@/lib/actor";
import { clerkConfigured, supabaseConfigured } from "@/lib/auth";
import { defaultFilters, parseFilters } from "@/lib/filters";
import { capabilities, type Plan } from "@/lib/plan";
import { canOpenAd, queryAds } from "@/lib/search";
import { listSaved } from "@/lib/saved";
import { getAd, loadAds } from "@/lib/store";
import { FILTER_PANEL_COOKIE, filterPanelOpen } from "@/lib/filter-panel-state";
import type { FacetKey } from "@/lib/types";

export const dynamic = "force-dynamic";

const SAVED_FACETS: FacetKey[] = ["industry_code", "archetype", "hook_type", "format", "color_tags"];

export default async function SavedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  const params = await searchParams;
  const open = filterPanelOpen((await cookies()).get(FILTER_PANEL_COOKIE)?.value);
  const caps = capabilities(actor.plan);
  return (
    <Suspense fallback={<LibrarySkeleton admin={actor.plan === "admin"} clerk={clerkConfigured()} showFilters={caps.filters && open} generate={caps.generate} />}>
      <SavedRoute plan={actor.plan} userId={actor.userId} params={params} />
    </Suspense>
  );
}

async function SavedRoute({
  plan,
  userId,
  params,
}: {
  plan: Plan;
  userId: string;
  params: Record<string, string | string[] | undefined>;
}) {
  const caps = capabilities(plan);
  const requested = parseFilters(params);
  const filters = caps.filters && caps.search ? requested : { ...defaultFilters(), ad: requested.ad };
  const [{ ads, mode }, ids, loaded] = await Promise.all([
    loadAds(),
    listSaved(userId).catch(() => [] as string[]),
    requested.ad ? getAd(requested.ad) : Promise.resolve(null),
  ]);
  const byId = new Map(ads.map((ad) => [ad.id, ad]));
  const saved = ids.flatMap((id) => {
    const ad = byId.get(id);
    return ad ? [ad] : [];
  });
  const result = queryAds(saved, filters, mode, { all: true, facets: SAVED_FACETS });
  const focus = loaded && canOpenAd(loaded, filters) && ids.includes(loaded.id) ? loaded : null;
  return (
    <LibraryView
      filters={filters}
      result={result}
      focus={focus}
      similarTo={null}
      serveMedia={supabaseConfigured()}
      plan={plan}
      pendingCount={caps.inbox ? undefined : null}
      catalog={saved}
      path="/saved"
      active="saved"
      onlySaved
    />
  );
}
