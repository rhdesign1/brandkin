import { BrandKitAccount } from "@/components/brand-kit-account";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { loadBrandKit } from "@/lib/generate/store";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function BrandKitPage() {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  const stored = await loadBrandKit(actor.userId).catch(() => null);
  return <BrandKitAccount stored={stored} clerk={clerkConfigured()} admin={actor.plan === "admin"} />;
}
