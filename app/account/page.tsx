import { redirect } from "next/navigation";
import { AccountSettings } from "@/components/account-settings";
import { clerkConfigured } from "@/lib/auth";
import { currentActor } from "@/lib/actor";
import { quotaSnapshot } from "@/lib/generate/quota";
import { loadBrandKit } from "@/lib/generate/store";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  const stored = await loadBrandKit(actor.userId).catch(() => null);
  return (
    <AccountSettings
      clerk={clerkConfigured()}
      admin={actor.plan === "admin"}
      plan={actor.plan}
      userId={actor.userId}
      usage={quotaSnapshot(actor.userId, actor.plan)}
      stored={stored}
    />
  );
}
