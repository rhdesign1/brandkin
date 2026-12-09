"use client";

import { useRouter } from "next/navigation";
import { SegmentedControl } from "@wideset/react";
import { SearchBox } from "@/components/search-box";

const SORTS = [
  ["relevance", "Relevance"],
  ["quality", "Quality"],
  ["run_days", "Longest"],
  ["newest", "Newest"],
] as const;

export function LibrarySort({ value, hrefs }: { value: string; hrefs: Record<(typeof SORTS)[number][0], string> }) {
  const router = useRouter();
  return (
    <SegmentedControl aria-label="Sort" size="sm" value={value} onValueChange={(next) => router.push(hrefs[next as (typeof SORTS)[number][0]])}>
      {SORTS.map(([sort, label]) => (
        <SegmentedControl.Item key={sort} value={sort}>{label}</SegmentedControl.Item>
      ))}
    </SegmentedControl>
  );
}

export function LibraryFilterHeader({
  platform,
  platformHrefs,
  q,
  hidden,
}: {
  platform: "all" | "LinkedIn" | "Meta";
  platformHrefs: { all: string; LinkedIn: string; Meta: string };
  q: string;
  hidden: { name: string; value: string }[];
}) {
  const router = useRouter();
  return (
    <div className="gap-ws-6 flex flex-col">
      <SegmentedControl
        aria-label="Platform"
        size="sm"
        variant="fullWidth"
        value={platform}
        onValueChange={(value) => router.push(platformHrefs[value as "all" | "LinkedIn" | "Meta"])}
      >
        <SegmentedControl.Item value="all">All</SegmentedControl.Item>
        <SegmentedControl.Item value="LinkedIn">LinkedIn</SegmentedControl.Item>
        <SegmentedControl.Item value="Meta">Meta</SegmentedControl.Item>
      </SegmentedControl>
      <SearchBox q={q} hidden={hidden} />
    </div>
  );
}
