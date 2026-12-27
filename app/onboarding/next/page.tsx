import { redirect } from "next/navigation";
import { WelcomeFlow } from "@/components/welcome/welcome-flow";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { loadBrandKit } from "@/lib/generate/store";

export const dynamic = "force-dynamic";

/**
 * The new setup, beside the one in use at /onboarding. Nobody is sent here yet: it is reached by its address only.
 * With ?preview=1 an admin walks through it without anything being saved; without it, it sets up a brand for an
 * account that has none, exactly as the setup in use does.
 */
export default async function NextOnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const preview = (await searchParams).preview === "1";
  if (!clerkConfigured()) {
    if (process.env.NODE_ENV === "production" || !preview) redirect("/sign-in");
    return <WelcomeFlow preview />;
  }
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  if (preview && actor.plan !== "admin") redirect("/");
  if (!preview) {
    const kit = await loadBrandKit(actor.userId).catch(() => null);
    if (kit) redirect("/brand");
  }
  return <WelcomeFlow preview={preview} clerk />;
}
