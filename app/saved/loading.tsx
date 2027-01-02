import { cookies } from "next/headers";
import { LibrarySkeleton } from "@/components/library-skeleton";
import { clerkConfigured } from "@/lib/auth";
import { FILTER_PANEL_COOKIE, filterPanelOpen } from "@/lib/filter-panel-state";

export default async function Loading() {
  const open = filterPanelOpen((await cookies()).get(FILTER_PANEL_COOKIE)?.value);
  return <LibrarySkeleton active="saved" clerk={clerkConfigured()} showFilters={open} />;
}
