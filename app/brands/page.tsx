import { redirect } from "next/navigation";
import { BrandsView } from "@/components/brands-view";
import { currentActor } from "@/lib/actor";
import { clerkConfigured, supabaseConfigured } from "@/lib/auth";
import { libraryBrands } from "@/lib/brands";
import { defaultFilters } from "@/lib/filters";
import { pendingCandidateCount } from "@/lib/inbox";
import { capabilities } from "@/lib/plan";
import { queryLibrary } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Every brand in the library with a few of its ads; the library's brand strip leads here from "All brands". */
export default async function BrandsPage() {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  const caps = capabilities(actor.plan);
  const [result, pending] = await Promise.all([
    queryLibrary(defaultFilters(), { all: true, counts: false }),
    caps.inbox ? pendingCandidateCount() : Promise.resolve(null),
  ]);
  return (
    <BrandsView
      brands={libraryBrands(result.ads)}
      serveMedia={supabaseConfigured()}
      admin={caps.inbox}
      pending={pending}
      clerk={clerkConfigured()}
    />
  );
}
