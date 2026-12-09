import { redirect } from "next/navigation";
import { AdEditor } from "@/components/ad-editor";
import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured } from "@/lib/auth";
import { currentActor } from "@/lib/actor";
import { capabilities } from "@/lib/plan";
import { emptyAd } from "@/lib/validate";

export const dynamic = "force-dynamic";

export default async function NewAdPage() {
  const actor = await currentActor();
  if (!actor || !capabilities(actor.plan).inbox) redirect("/");
  const starter = emptyAd("new");
  starter.reviewStatus = "needs_review";
  starter.taggedBy = "human";
  starter.verifiedVisually = true;
  return (
    <AppShell active="library" admin crumb={<Crumb items={["Add ad"]} />} clerk={clerkConfigured()}>
      <div className="mx-auto max-w-3xl px-5 py-6">
        <h1 className="typography-title-md mb-ws-2">Add an ad</h1>
        <p className="typography-body-sm text-ws-static-subtle mb-ws-8">Upload the creative and tag it. It waits in the inbox until you approve it. Nothing is published from this form.</p>
        <AdEditor ad={starter} mode="create" />
      </div>
    </AppShell>
  );
}
