import { currentActor } from "@/lib/actor";
import { capabilities } from "@/lib/plan";
import { redirect } from "next/navigation";
import { InboxBoard } from "@/components/inbox-board";
import { InboxFilters } from "@/components/inbox-filters";
import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured, supabaseConfigured } from "@/lib/auth";
import type { CandidateStatus } from "@/lib/candidates";
import { candidateCounts, listAdvertiserReviews, listCandidates } from "@/lib/inbox";
import type { ActiveFilter } from "@/components/active-filters";
import { ARCHETYPE_EN, ARCHETYPE_FULL } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await currentActor();
  if (!actor || !capabilities(actor.plan).inbox) redirect("/");
  const params = await searchParams;
  const status: CandidateStatus = params.status === "approved" || params.status === "rejected" ? params.status : "pending";
  const platform = typeof params.plat === "string" && (params.plat === "LinkedIn" || params.plat === "Meta") ? params.plat : null;
  const archetype = typeof params.arch === "string" && Number.isInteger(Number(params.arch)) ? Number(params.arch) : null;
  const configured = supabaseConfigured();
  const counts = configured ? await candidateCounts().catch(() => ({ pending: 0, approved: 0, rejected: 0 })) : null;
  const candidates = configured
    ? await listCandidates({ status, platform, archetype }).catch(() => [])
    : [];
  const reviews = configured ? await listAdvertiserReviews().catch(() => []) : [];

  function href(next: { status?: CandidateStatus; plat?: string | null; arch?: number | null }) {
    const search = new URLSearchParams();
    const nextStatus = next.status ?? status;
    if (nextStatus !== "pending") search.set("status", nextStatus);
    const nextPlatform = next.plat === undefined ? platform : next.plat;
    const nextArchetype = next.arch === undefined ? archetype : next.arch;
    if (nextPlatform) search.set("plat", nextPlatform);
    if (nextArchetype) search.set("arch", String(nextArchetype));
    const query = search.toString();
    return query ? `/inbox?${query}` : "/inbox";
  }

  return (
    <AppShell active="inbox" admin crumb={<Crumb items={["Inbox"]} />} clerk={clerkConfigured()} pending={counts?.pending ?? null}>
      <div className="flex min-h-full flex-col px-ws-9 py-ws-9">
        <h1 className="typography-title-md">Inbox</h1>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-2 mb-ws-8 max-w-2xl">
          Candidates waiting for the library. Click a card to mark that brand, then approve those and reject every other ad still in this view.
        </p>
        {!configured ? (
          <p className="rounded-xl bg-card px-4 py-3 text-sm ring-1 ring-foreground/10">
            The inbox reads Supabase with the service role key. Add <span className="font-mono">SUPABASE_SERVICE_ROLE_KEY</span> and reload.
          </p>
        ) : (
          <>
            <InboxFilters
              status={status}
              platform={platform}
              archetype={archetype}
              counts={counts}
              archetypes={Object.entries(ARCHETYPE_EN).map(([no, label]) => ({
                no: Number(no),
                label,
                title: ARCHETYPE_FULL[Number(no)] ?? label,
              }))}
            />
            <InboxBoard
              candidates={candidates}
              reviews={reviews}
              status={status}
              serveMedia={configured}
              filterChips={[
                ...(status !== "pending" ? [{ key: "status", label: status === "approved" ? "Approved" : "Rejected", href: href({ status: "pending" }) }] : []),
                ...(platform ? [{ key: "platform", label: `Platform: ${platform}`, href: href({ plat: null }) }] : []),
                ...(archetype ? [{ key: "archetype", label: `Archetype: ${ARCHETYPE_EN[archetype] ?? archetype}`, href: href({ arch: null }) }] : []),
              ] satisfies ActiveFilter[]}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
