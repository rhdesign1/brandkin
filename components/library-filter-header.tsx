"use client";

import { useRouter } from "next/navigation";
import { SegmentedControl } from "@wideset/react";
import { SearchBox } from "@/components/search-box";
import { useFilterSelection } from "@/components/library-query";
import type { SortKey } from "@/lib/types";

const SORTS = [
  ["relevance", "Relevance"],
  ["quality", "Quality"],
  ["run_days", "Longest"],
  ["newest", "Newest"],
] as const;

export function LibrarySort({ value, hrefs }: { value: string; hrefs: Record<(typeof SORTS)[number][0], string> }) {
  const router = useRouter();
  const selection = useFilterSelection();
  const current = selection?.filters.sort ?? value;
  return (
    <SegmentedControl aria-label="Sort" size="sm" value={current} onValueChange={(next) => {
      if (selection) selection.patch({ sort: next as SortKey });
      else router.push(hrefs[next as (typeof SORTS)[number][0]]);
    }}>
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
  const selection = useFilterSelection();
  const current = selection
    ? selection.filters.platform.length === 1 && (selection.filters.platform[0] === "LinkedIn" || selection.filters.platform[0] === "Meta")
      ? selection.filters.platform[0]
      : "all"
    : platform;
  return (
    <div className="gap-ws-6 flex flex-col">
      <SegmentedControl
        aria-label="Platform"
        size="sm"
        variant="fullWidth"
        value={current}
        onValueChange={(value) => {
          if (selection) selection.patch({ platform: value === "all" ? [] : [value] });
          else router.push(platformHrefs[value as "all" | "LinkedIn" | "Meta"]);
        }}
      >
        <SegmentedControl.Item value="all">All</SegmentedControl.Item>
        <SegmentedControl.Item value="LinkedIn">LinkedIn</SegmentedControl.Item>
        <SegmentedControl.Item value="Meta">Meta</SegmentedControl.Item>
      </SegmentedControl>
      <SearchBox q={selection?.filters.q ?? q} hidden={hidden} onSearch={selection ? (query) => selection.patch({ q: query }) : undefined} />
    </div>
  );
}
