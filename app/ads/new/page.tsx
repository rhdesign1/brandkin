import { redirect } from "next/navigation";
import { AdEditor } from "@/components/ad-editor";
import { AppRail } from "@/components/app-rail";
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
    <>
      <AppRail />
      <div className="mx-auto max-w-3xl px-5 py-6 md:pl-20">
        <h1 className="mb-1 text-3xl tracking-tight">Add an ad</h1>
        <p className="mb-5 text-sm text-muted-foreground">Upload the creative and tag it. It waits in the inbox until you approve it. Nothing is published from this form.</p>
        <AdEditor ad={starter} mode="create" />
      </div>
    </>
  );
}
