import { BrandKitAccount } from "@/components/brand-kit-account";
import { currentActor } from "@/lib/actor";
import { clerkConfigured } from "@/lib/auth";
import { asBrandTab } from "@/lib/brand-strength";
import { loadBrandKit } from "@/lib/generate/store";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function BrandPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  const [{ tab }, stored] = await Promise.all([searchParams, loadBrandKit(actor.userId).catch(() => null)]);
  return <BrandKitAccount stored={stored} clerk={clerkConfigured()} admin={actor.plan === "admin"} tab={asBrandTab(tab)} />;
}
