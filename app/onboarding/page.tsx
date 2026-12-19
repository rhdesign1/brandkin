import { OnboardingJourney } from "@/components/onboarding-journey";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { loadBrandKit } from "@/lib/generate/store";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const preview = params.preview === "1";
  if (!clerkConfigured()) {
    if (process.env.NODE_ENV === "production" || !preview) redirect("/sign-in");
    return <OnboardingJourney preview />;
  }
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  if (preview && actor.plan !== "admin") redirect("/");
  if (!preview) {
    const kit = await loadBrandKit(actor.userId).catch(() => null);
    if (kit) redirect("/account/brand-kit");
  }
  return <OnboardingJourney preview={preview} clerk={clerkConfigured()} admin={actor.plan === "admin"} />;
}
