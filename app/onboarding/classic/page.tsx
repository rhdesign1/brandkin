import { OnboardingJourney } from "@/components/onboarding-journey";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { loadBrandKit } from "@/lib/generate/store";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * The setup that was in use until 31 Dec 2026, kept as it was. Nobody is sent here: it is reached by its address only, and
 * works exactly as it did. To make it the setup again, see lib/setup-choice.ts.
 */
export default async function ClassicOnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const preview = (await searchParams).preview === "1";
  if (!clerkConfigured()) {
    if (process.env.NODE_ENV === "production" || !preview) redirect("/sign-in");
    return <OnboardingJourney preview />;
  }
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  if (preview && actor.plan !== "admin") redirect("/");
  if (!preview) {
    const kit = await loadBrandKit(actor.userId).catch(() => null);
    if (kit) redirect("/brand");
  }
  return <OnboardingJourney preview={preview} clerk={clerkConfigured()} />;
}
