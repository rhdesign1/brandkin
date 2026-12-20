import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured } from "@/lib/auth";

export default function Loading() {
  return (
    <AppShell active="account" clerk={clerkConfigured()} crumb={<Crumb items={["Settings"]} />}>
      <h1 className="sr-only">Settings</h1>
    </AppShell>
  );
}
