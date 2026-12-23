"use client";

import { AppShell, Crumb } from "@/components/app-shell";
import { FilterColumn, FilterPanelProvider } from "@/components/filter-panel";
import { GhostMasonry } from "@/components/ghost-card";

const ROW_WIDTHS = ["50%", "70%", "62%", "56%", "60%"];

/** The radar's chrome while its page loads, so the menu keeps the radar selected. */
export function RadarSkeleton({ clerk = false, showFilters = true }: { clerk?: boolean; showFilters?: boolean }) {
  return (
    <FilterPanelProvider initialOpen={showFilters}>
      <AppShell active="radar" clerk={clerk} scroll={false} crumb={<Crumb items={["Competition Radar"]} />}>
        <h1 className="sr-only">Competition Radar</h1>
        <div className="flex min-h-0 min-w-0 flex-1">
          <FilterColumn>
            <div aria-hidden className="flex w-full flex-col gap-ws-3 py-ws-4">
              {ROW_WIDTHS.map((width, index) => (
                <div key={index} className="flex animate-pulse items-center gap-ws-5 px-ws-2 py-ws-3 motion-reduce:animate-none">
                  <span className="size-ws-9 shrink-0 rounded-ws-control-sm bg-ws-static-background" />
                  <span className="h-ws-5 rounded-full bg-ws-static-background" style={{ width }} />
                </div>
              ))}
            </div>
          </FilterColumn>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-ws-9 overflow-auto px-ws-9 pt-ws-9 pb-ws-28">
            <div aria-hidden className="h-ws-forms-md w-full animate-pulse rounded-ws-control-md bg-ws-static-background motion-reduce:animate-none" />
            <GhostMasonry />
          </div>
        </div>
      </AppShell>
    </FilterPanelProvider>
  );
}
