import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured } from "@/lib/auth";

export default function Loading() {
  return (
    <AppShell active="inbox" admin clerk={clerkConfigured()} crumb={<Crumb items={["Inbox"]} />}>
      <h1 className="sr-only">Inbox</h1>
    </AppShell>
  );
}
