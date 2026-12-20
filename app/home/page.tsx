import { redirect } from "next/navigation";
import { HomeView } from "@/components/home/home-view";
import { OnboardingGate } from "@/components/onboarding-gate";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { pendingCandidateCount } from "@/lib/inbox";
import { capabilities } from "@/lib/plan";

export const dynamic = "force-dynamic";

export const metadata = { title: "Home · Adkin" };

/** Home is where a run starts: a prompt, the ads someone likes, and what it will cost. */
export default async function HomePage() {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  const caps = capabilities(actor.plan);
  const pending = caps.inbox ? await pendingCandidateCount().catch(() => null) : null;
  return (
    <>
      <HomeView admin={caps.inbox} pending={pending} clerk={clerkConfigured()} />
      <OnboardingGate />
    </>
  );
}
