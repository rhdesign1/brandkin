import { cookies } from "next/headers";
import { RadarSkeleton } from "@/components/radar/radar-skeleton";
import { clerkConfigured } from "@/lib/auth";
import { FILTER_PANEL_COOKIE, filterPanelOpen } from "@/lib/filter-panel-state";

export default async function Loading() {
  const open = filterPanelOpen((await cookies()).get(FILTER_PANEL_COOKIE)?.value);
  return <RadarSkeleton clerk={clerkConfigured()} showFilters={open} />;
}
