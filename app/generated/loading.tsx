import { LibrarySkeleton } from "@/components/library-skeleton";
import { clerkConfigured } from "@/lib/auth";

export default function Loading() {
  return <LibrarySkeleton active="generated" clerk={clerkConfigured()} showFilters={false} />;
}
