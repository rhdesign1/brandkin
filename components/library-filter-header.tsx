"use client";

import { useRouter } from "next/navigation";
import { Chip, SegmentedControl } from "@wideset/react";
import { SearchBox } from "@/components/search-box";

export function LibraryFilterHeader({
  platform,
  platformHrefs,
  q,
  hidden,
  sorts,
}: {
  platform: "all" | "LinkedIn" | "Meta";
  platformHrefs: { all: string; LinkedIn: string; Meta: string };
  q: string;
  hidden: { name: string; value: string }[];
  sorts: { value: string; label: string; href: string; on: boolean }[];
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
      <div className="gap-ws-3 flex flex-wrap">
        {sorts.map((sort) => (
          <Chip key={sort.value} size="sm" variant={sort.on ? "primary" : "secondary"} style={sort.on ? "filled" : "border"}>
            <Chip.Action type="button" aria-pressed={sort.on} onClick={() => router.push(sort.href)}>
              <Chip.Label>{sort.label}</Chip.Label>
            </Chip.Action>
          </Chip>
        ))}
      </div>
    </div>
  );
}
