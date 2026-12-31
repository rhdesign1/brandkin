import { OnboardingJourney } from "@/components/onboarding-journey";
import { WelcomeFlow } from "@/components/welcome/welcome-flow";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { loadBrandKit } from "@/lib/generate/store";
import { SETUP } from "@/lib/setup-choice";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * The brand setup a new account lands on. Which one is chosen in lib/setup-choice.ts; the other is kept at its own address.
 * With ?preview=1 an admin walks through it without anything being saved; without it, it sets up a brand for an account
 * that has none.
 */
export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const preview = params.preview === "1";
  const classic = SETUP === "classic";
  if (!clerkConfigured()) {
    if (process.env.NODE_ENV === "production" || !preview) redirect("/sign-in");
    return classic ? <OnboardingJourney preview /> : <WelcomeFlow preview />;
  }
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  if (preview && actor.plan !== "admin") redirect("/");
  if (!preview) {
    const kit = await loadBrandKit(actor.userId).catch(() => null);
    if (kit) redirect("/brand");
  }
  return classic ? <OnboardingJourney preview={preview} clerk={clerkConfigured()} /> : <WelcomeFlow preview={preview} clerk />;
}
