import { redirect } from "next/navigation";
import { AppShell, Crumb } from "@/components/app-shell";
import { Evaluation } from "@/components/evaluation";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { evalOverview } from "@/lib/eval/overview";
import { capabilities } from "@/lib/plan";

export const dynamic = "force-dynamic";

export default async function EvaluatePage() {
  const actor = await currentActor();
  if (!actor || !capabilities(actor.plan).inbox) redirect("/");
  return (
    <AppShell admin crumb={<Crumb items={["Evaluation"]} />} clerk={clerkConfigured()}>
      <Evaluation first={await evalOverview(actor.userId)} />
    </AppShell>
  );
}
