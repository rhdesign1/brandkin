import { redirect } from "next/navigation";
import { WelcomeFlow } from "@/components/welcome/welcome-flow";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { loadBrandKit } from "@/lib/generate/store";
import { SETUP } from "@/lib/setup-choice";

export const dynamic = "force-dynamic";

/**
 * The centred setup at the address it was built on. While it is the setup in use this only leads to /onboarding, so old
 * links keep working; were the classic one brought back (lib/setup-choice.ts), it would stand here beside it again.
 */
export default async function NextOnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const preview = (await searchParams).preview === "1";
  if (SETUP === "new") redirect(preview ? "/onboarding?preview=1" : "/onboarding");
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
