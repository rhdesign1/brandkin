import { AppShell, Crumb } from "@/components/app-shell";
import { StatusBadge } from "@wideset/react";
import { clerkConfigured } from "@/lib/auth";
import { currentActor } from "@/lib/actor";
import { capabilities } from "@/lib/plan";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const actor = await currentActor();
  if (!actor) redirect("/sign-in");
  if (!capabilities(actor.plan).inbox) redirect("/");
  return (
    <AppShell active="account" admin crumb={<Crumb items={["Account"]} />} clerk={clerkConfigured()}>
      <main className="mx-auto max-w-lg px-ws-9 py-ws-16">
        <h1 className="typography-title-md">Account</h1>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-4">Signed-in admin. Use the id below in ADMIN_USER_IDS if you want this login to stay an admin without a stored plan.</p>
        <dl className="mt-ws-12 gap-ws-8 typography-body-sm flex flex-col">
          <div>
            <dt className="typography-label-sm text-ws-static-subtle">User id</dt>
            <dd className="typography-body-sm mt-ws-2 font-mono break-all">{actor.userId}</dd>
          </div>
          <div>
            <dt className="typography-label-sm text-ws-static-subtle">Plan</dt>
            <dd className="mt-ws-2"><StatusBadge size="sm" shape="rounded">{actor.plan}</StatusBadge></dd>
          </div>
        </dl>
      </main>
    </AppShell>
  );
}
