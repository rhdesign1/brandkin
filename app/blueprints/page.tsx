import { redirect } from "next/navigation";
import { AppShell, Crumb } from "@/components/app-shell";
import { BlueprintReview } from "@/components/blueprint-review";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { blueprintOverview } from "@/lib/blueprint/overview";
import { capabilities } from "@/lib/plan";

export const dynamic = "force-dynamic";

export default async function BlueprintsPage() {
  const actor = await currentActor();
  if (!actor || !capabilities(actor.plan).inbox) redirect("/");
  return (
    <AppShell admin crumb={<Crumb items={["Blueprints"]} />} clerk={clerkConfigured()}>
      <BlueprintReview first={await blueprintOverview(actor.userId)} />
    </AppShell>
  );
}
