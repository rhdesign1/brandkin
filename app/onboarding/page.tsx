import { OnboardingJourney } from "@/components/onboarding-journey";
import { loadCollage } from "@/lib/collage";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const preview = params.preview === "1";
  const collage = await loadCollage();
  if (!clerkConfigured()) {
    if (process.env.NODE_ENV === "production" || !preview) redirect("/sign-in");
    return <OnboardingJourney preview collage={collage} />;
  }
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  if (preview && actor.plan !== "admin") redirect("/");
  return <OnboardingJourney preview={preview} collage={collage} />;
}
