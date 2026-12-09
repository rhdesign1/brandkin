import Link from "next/link";
import { currentActor } from "@/lib/actor";
import { capabilities } from "@/lib/plan";
import { redirect } from "next/navigation";
import { InboxBoard } from "@/components/inbox-board";
import { AppShell, Crumb } from "@/components/app-shell";
import { buttonVariants } from "@/components/primitives";
import { clerkConfigured, supabaseConfigured } from "@/lib/auth";
import type { CandidateStatus } from "@/lib/candidates";
import { candidateCounts, listAdvertiserReviews, listCandidates } from "@/lib/inbox";
import type { ActiveFilter } from "@/components/active-filters";
import { ARCHETYPE_EN, ARCHETYPE_FULL } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUSES: CandidateStatus[] = ["pending", "approved", "rejected"];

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
      <div className="px-5 py-4">
        <h1 className="text-[32px] leading-none font-medium tracking-[-0.02em]">Inbox</h1>
        <p className="mt-1 mb-4 max-w-2xl text-sm text-muted-foreground">
          Candidates waiting for the library. Click a card to mark that brand, then approve those and reject every other ad still in this view.
        </p>
        {!configured ? (
          <p className="rounded-xl bg-card px-4 py-3 text-sm ring-1 ring-foreground/10">
            The inbox reads Supabase with the service role key. Add <span className="font-mono">SUPABASE_SERVICE_ROLE_KEY</span> and reload.
          </p>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {STATUSES.map((item) => (
                <Link key={item} href={href({ status: item })} data-on={status === item} className="rounded-full px-2.5 py-1 text-xs text-muted-foreground data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
                  {item} {counts ? counts[item] : ""}
                </Link>
              ))}
              <Link href={href({ plat: null })} data-on={!platform} className="rounded-full px-2.5 py-1 text-xs text-muted-foreground data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">Any platform</Link>
              {(["LinkedIn", "Meta"] as const).map((item) => (
                <Link key={item} href={href({ plat: item })} data-on={platform === item} className="rounded-full px-2.5 py-1 text-xs text-muted-foreground data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">{item}</Link>
              ))}
            </div>
            <div className="mb-4 flex flex-wrap gap-1.5">
              <Link href={href({ arch: null })} className={cn(buttonVariants({ size: "sm", variant: archetype ? "outline" : "secondary" }))}>Any archetype</Link>
              {Object.entries(ARCHETYPE_EN).map(([no, label]) => (
                <Link key={no} href={href({ arch: Number(no) })} title={ARCHETYPE_FULL[Number(no)]} className={cn(buttonVariants({ size: "sm", variant: archetype === Number(no) ? "default" : "outline" }))}>
                  {label}
                </Link>
              ))}
            </div>
            <InboxBoard
              candidates={candidates}
              reviews={reviews}
              status={status}
              serveMedia={configured}
              clearFiltersHref="/inbox"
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
