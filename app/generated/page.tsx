import { redirect } from "next/navigation";
import { LibraryView } from "@/components/library-view";
import { currentActor } from "@/lib/actor";
import { supabaseConfigured } from "@/lib/auth";
import { defaultFilters } from "@/lib/filters";
import { capabilities } from "@/lib/plan";
import { queryAds } from "@/lib/search";

export const dynamic = "force-dynamic";

/** The ads generated in this browser session, without the library around them. */
export default async function GeneratedPage() {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  if (!capabilities(actor.plan).generate) redirect("/");
  const filters = defaultFilters();
  const result = queryAds([], filters, "json", { all: true, facets: [] });
  return (
    <LibraryView
      filters={filters}
      result={result}
      focus={null}
      similarTo={null}
      serveMedia={supabaseConfigured()}
      plan={actor.plan}
      pendingCount={capabilities(actor.plan).inbox ? undefined : null}
      catalog={[]}
      path="/generated"
      active="generated"
    />
  );
}
