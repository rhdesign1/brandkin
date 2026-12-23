import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured } from "@/lib/auth";

export default function Loading() {
  return (
    <AppShell active="brand" clerk={clerkConfigured()} crumb={<Crumb items={["Brand"]} />}>
      <h1 className="sr-only">Brand</h1>
    </AppShell>
  );
}
