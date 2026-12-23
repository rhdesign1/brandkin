import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured } from "@/lib/auth";

export default function Loading() {
  return (
    <AppShell active="brand" clerk={clerkConfigured()} crumb={<Crumb items={["Brand"]} />}>
      <div className="page">
        <header className="page-head"><h1 className="page-title">Brand</h1></header>
        <div className="h-[40px] border-b border-ws-line" />
      </div>
    </AppShell>
  );
}
