"use client";

import { useRouter } from "next/navigation";
import { FilterIcon } from "@hugeicons/core-free-icons";
import { Button, SegmentedControl } from "@wideset/react";
import { useFilterPanel } from "@/components/filter-panel";
import { hi } from "@/components/hugeicon";
import { SearchBox } from "@/components/search-box";
import { useFilterSelection } from "@/components/library-query";
import { facetSelected } from "@/lib/filters";
import type { SortKey } from "@/lib/types";

const FiltersIcon = hi(FilterIcon);
const FACETS = ["industry_code", "archetype", "hook_type", "format", "color_tags"];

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
    <SegmentedControl aria-label="Sort" size="sm" className="sort-subtle" value={current} onValueChange={(next) => {
      if (selection) selection.patch({ sort: next as SortKey });
      else router.push(hrefs[next as (typeof SORTS)[number][0]]);
    }}>
      {SORTS.map(([sort, label]) => (
        <SegmentedControl.Item key={sort} value={sort}>{label}</SegmentedControl.Item>
      ))}
    </SegmentedControl>
  );
}

/** Search over the grid, with the button that opens the filter column, as on the radar. */
export function LibrarySearchBar({ q, hidden }: { q: string; hidden: { name: string; value: string }[] }) {
  const selection = useFilterSelection();
  const panel = useFilterPanel();
  const filters = selection?.filters;
  const count = filters ? FACETS.reduce((total, facet) => total + facetSelected(filters, facet).length, 0) + (filters.untagged ? 1 : 0) : 0;
  return (
    <div className="flex items-center gap-ws-5">
      <div className="lib-search min-w-0 flex-1">
        <SearchBox q={filters?.q ?? q} hidden={hidden} onSearch={selection ? (query) => selection.patch({ q: query }) : undefined} />
      </div>
      {panel ? (
        <Button
          type="button"
          size="md"
          preset={panel.open ? "filled" : "border"}
          variant="secondary"
          aria-expanded={panel.open}
          aria-controls="library-filters"
          onClick={panel.toggle}
        >
          <Button.Icon icon={FiltersIcon} />
          {count ? `Filters ${count}` : "Filters"}
        </Button>
      ) : null}
    </div>
  );
}

export function LibraryFilterHeader({
  platform,
  platformHrefs,
}: {
  platform: "all" | "LinkedIn" | "Meta";
  platformHrefs: { all: string; LinkedIn: string; Meta: string };
}) {
  const router = useRouter();
  const selection = useFilterSelection();
  const current = selection
    ? selection.filters.platform.length === 1 && (selection.filters.platform[0] === "LinkedIn" || selection.filters.platform[0] === "Meta")
      ? selection.filters.platform[0]
      : "all"
    : platform;
  return (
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
  );
}
