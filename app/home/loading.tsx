import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured } from "@/lib/auth";

export default function Loading() {
  return (
    <AppShell active="home" crumb={<Crumb items={["Home"]} />} clerk={clerkConfigured()}>
      <div className="flex min-h-full flex-col items-center px-ws-9 py-ws-20">
        <div className="flex w-full max-w-2xl flex-col items-center">
          <div className="size-ws-18 animate-pulse rounded-ws-container-md bg-ws-static-background" />
          <div className="mt-ws-9 h-ws-12 w-2/3 animate-pulse rounded-ws-control-sm bg-ws-static-background" />
          <div className="mt-ws-5 h-ws-9 w-1/2 animate-pulse rounded-ws-control-sm bg-ws-static-background" />
          <div className="mt-ws-14 h-ws-28 w-full animate-pulse rounded-ws-container-lg bg-ws-static-background" />
        </div>
      </div>
    </AppShell>
  );
}
