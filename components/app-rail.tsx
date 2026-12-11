import { PageRail } from "@/components/filter-rail";
import { clerkConfigured } from "@/lib/auth";
import { pendingCandidateCount } from "@/lib/inbox";

export async function AppRail() {
  const pending = await pendingCandidateCount();
  return <PageRail pending={pending} clerk={clerkConfigured()} />;
}
