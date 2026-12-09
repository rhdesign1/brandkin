import Link from "next/link";
import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import { AdEditor } from "@/components/ad-editor";
import { Creative } from "@/components/creative";
import { AppShell, Crumb } from "@/components/app-shell";
import { currentActor } from "@/lib/actor";
import { clerkConfigured, supabaseConfigured } from "@/lib/auth";
import { capabilities } from "@/lib/plan";
import { getAd, loadAds } from "@/lib/store";
import { buttonVariants } from "@/components/primitives";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TagPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await currentActor();
  if (!actor || !capabilities(actor.plan).inbox) redirect("/");
  const params = await searchParams;
  const queueName = params.queue === "review" ? "review" : "untagged";
  const requested = typeof params.id === "string" ? params.id : Array.isArray(params.id) ? params.id[0] : "";
  const { ads } = await loadAds();
  const queue = ads
    .filter((ad) => (queueName === "review" ? ad.reviewStatus === "needs_review" : ad.reviewStatus === "untagged"))
    .sort((a, b) => a.id.localeCompare(b.id));
  const index = requested ? queue.findIndex((ad) => ad.id === requested) : 0;
  const current = requested && index === -1 ? await getAd(requested) : queue[Math.max(0, index)] ?? null;
  if (requested && !current) notFound();
  const cursor = index >= 0 ? index : 0;
  const prev = queue[cursor - 1];
  const next = queue[cursor + 1];
  const prefix = queueName === "review" ? "/tag?queue=review&id=" : "/tag?id=";

  return (
    <AppShell active="tag" admin crumb={<Crumb items={["Tag"]} />} clerk={clerkConfigured()}>
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div>
          <div className="mb-3 flex gap-2 text-sm">
            <Link href="/tag" className={cn(buttonVariants({ size: "sm", variant: queueName === "untagged" ? "default" : "outline" }))}>Untagged</Link>
            <Link href="/tag?queue=review" className={cn(buttonVariants({ size: "sm", variant: queueName === "review" ? "default" : "outline" }))}>Needs review</Link>
          </div>
          {current ? (
            <>
              <Creative ad={current} serveMedia={supabaseConfigured()} />
              <p className="mt-2 text-xs text-muted-foreground">
                {queue.length === 0 ? "Opened from a link." : `${Math.min(cursor + 1, queue.length)} of ${queue.length}`}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">This queue is empty.</p>
          )}
        </div>
        {current ? (
          <AdEditor
            ad={current}
            mode="queue"
            remaining={Math.max(queue.length - cursor - 1, 0)}
            prevHref={prev ? `${prefix}${prev.id}` : undefined}
            nextHref={next ? `${prefix}${next.id}` : undefined}
          />
        ) : null}
      </div>
    </AppShell>
  );
}
