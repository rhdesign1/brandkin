import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured } from "@/lib/auth";

export default function Loading() {
  return (
    <AppShell active="account" clerk={clerkConfigured()} crumb={<Crumb items={["Settings"]} />}>
      <div className="page"><header className="page-head"><h1 className="page-title">Settings</h1></header></div>
    </AppShell>
  );
}
