import { AppShell, Crumb } from "@/components/app-shell";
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
      <main className="mx-auto max-w-lg px-5 py-10">
        <h1 className="text-[32px] font-medium tracking-[-0.02em]">Account</h1>
        <p className="mt-2 text-sm text-muted-foreground">Signed-in admin. Use the id below in ADMIN_USER_IDS if you want this login to stay an admin without a stored plan.</p>
        <dl className="mt-8 space-y-4 text-sm">
          <div>
            <dt className="text-xs tracking-widest text-muted-foreground uppercase">User id</dt>
            <dd className="mt-1 font-mono break-all">{actor.userId}</dd>
          </div>
          <div>
            <dt className="text-xs tracking-widest text-muted-foreground uppercase">Plan</dt>
            <dd className="mt-1 capitalize">{actor.plan}</dd>
          </div>
        </dl>
      </main>
    </AppShell>
  );
}
