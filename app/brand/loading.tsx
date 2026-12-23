import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured } from "@/lib/auth";

export default function Loading() {
  return (
    <AppShell clerk={clerkConfigured()} crumb={<Crumb items={["Brand kit"]} />}>
      <h1 className="sr-only">Brand kit</h1>
    </AppShell>
  );
}
