import { redirect } from "next/navigation";
import { AgentView } from "@/components/agent/agent-view";
import { OnboardingGate } from "@/components/onboarding-gate";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { pendingCandidateCount } from "@/lib/inbox";
import { capabilities } from "@/lib/plan";

export const dynamic = "force-dynamic";

export const metadata = { title: "Agent · Adkin" };

/** The Agent: every chat with Adkin, and the place to start a new one. */
export default async function AgentPage() {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  const caps = capabilities(actor.plan);
  const pending = caps.inbox ? await pendingCandidateCount().catch(() => null) : null;
  return (
    <>
      <AgentView admin={caps.inbox} pending={pending} clerk={clerkConfigured()} />
      <OnboardingGate />
    </>
  );
}
