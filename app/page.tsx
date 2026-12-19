import { Suspense } from "react";
import { cookies } from "next/headers";
import { LibrarySkeleton } from "@/components/library-skeleton";
import { LibraryView } from "@/components/library-view";
import { currentActor } from "@/lib/actor";
import { clerkConfigured, supabaseConfigured } from "@/lib/auth";
import { defaultFilters, parseFilters } from "@/lib/filters";
import { pendingCandidateCount } from "@/lib/inbox";
import { capabilities, type Plan } from "@/lib/plan";
import { canOpenAd } from "@/lib/search";
import { getAd, queryLibrary } from "@/lib/store";
import { FILTER_PANEL_COOKIE, filterPanelOpen } from "@/lib/filter-panel-state";
import type { FacetKey } from "@/lib/types";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const LIBRARY_FACETS: FacetKey[] = ["industry_code", "archetype", "hook_type", "format", "color_tags"];

export default async function Page({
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
      <LibraryRoute plan={actor.plan} params={params} />
    </Suspense>
  );
}

async function LibraryRoute({
  plan,
  params,
}: {
  plan: Plan;
  params: Record<string, string | string[] | undefined>;
}) {
  const caps = capabilities(plan);
  const requested = parseFilters(params);
  const filters = caps.filters && caps.search ? requested : { ...defaultFilters(), ad: requested.ad };
  const [result, pending, loaded, similarTo] = await Promise.all([
    queryLibrary({ ...filters, page: 1 }, { facets: LIBRARY_FACETS }),
    caps.inbox ? pendingCandidateCount() : Promise.resolve(null),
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
      plan={plan}
      pendingCount={pending}
    />
  );
}
