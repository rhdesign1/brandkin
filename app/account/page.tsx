import { redirect } from "next/navigation";
import { AccountSettings } from "@/components/account-settings";
import { clerkConfigured } from "@/lib/auth";
import { currentActor } from "@/lib/actor";
import { quotaSnapshot } from "@/lib/generate/quota";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  return (
    <AccountSettings
      clerk={clerkConfigured()}
      admin={actor.plan === "admin"}
      plan={actor.plan}
      userId={actor.userId}
      usage={await quotaSnapshot(actor.userId, actor.plan)}
    />
  );
}
