"use client";

import { useRouter } from "next/navigation";
import { Chip, SegmentedControl, Tabs } from "@wideset/react";
import type { CandidateStatus } from "@/lib/candidates";

type Counts = { pending: number; approved: number; rejected: number } | null;

function href(current: { status: CandidateStatus; platform: string | null; archetype: number | null }, next: { status?: CandidateStatus; plat?: string | null; arch?: number | null }) {
  const search = new URLSearchParams();
  const nextStatus = next.status ?? current.status;
  if (nextStatus !== "pending") search.set("status", nextStatus);
  const nextPlatform = next.plat === undefined ? current.platform : next.plat;
  const nextArchetype = next.arch === undefined ? current.archetype : next.arch;
  if (nextPlatform) search.set("plat", nextPlatform);
  if (nextArchetype) search.set("arch", String(nextArchetype));
  const query = search.toString();
  return query ? `/inbox?${query}` : "/inbox";
}

export function InboxFilters({
  status,
  platform,
  archetype,
  counts,
  archetypes,
}: {
  status: CandidateStatus;
  platform: string | null;
  archetype: number | null;
  counts: Counts;
  archetypes: { no: number; label: string; title: string }[];
}) {
  const router = useRouter();
  const current = { status, platform, archetype };
  function go(next: { status?: CandidateStatus; plat?: string | null; arch?: number | null }) {
    router.push(href(current, next));
  }

  return (
    <div className="mb-ws-8 flex flex-col items-start gap-ws-6">
      <Tabs
        value={status}
        activationMode="manual"
        onValueChange={(value) => {
          if (value === "pending" || value === "approved" || value === "rejected") go({ status: value });
        }}
      >
        <Tabs.List>
          {(["pending", "approved", "rejected"] as const).map((item) => (
            <Tabs.Item key={item} value={item}>
              <Tabs.Label>{item[0].toUpperCase() + item.slice(1)}</Tabs.Label>
              {counts ? <Tabs.Count>{counts[item]}</Tabs.Count> : null}
            </Tabs.Item>
          ))}
        </Tabs.List>
      </Tabs>
      <SegmentedControl
        aria-label="Platform"
        size="sm"
        value={platform ?? "any"}
        onValueChange={(value) => go({ plat: value === "any" ? null : value })}
      >
        <SegmentedControl.Item value="any">Any platform</SegmentedControl.Item>
        <SegmentedControl.Item value="LinkedIn">LinkedIn</SegmentedControl.Item>
        <SegmentedControl.Item value="Meta">Meta</SegmentedControl.Item>
      </SegmentedControl>
      <div className="flex flex-wrap gap-ws-4">
        <Chip size="sm" variant="secondary" style={archetype ? "border" : "filled"}>
          <Chip.Action aria-pressed={archetype == null} onClick={() => go({ arch: null })}>
            <Chip.Label>Any archetype</Chip.Label>
          </Chip.Action>
        </Chip>
        {archetypes.map((item) => (
          <Chip key={item.no} size="sm" variant="secondary" style={archetype === item.no ? "filled" : "border"}>
            <Chip.Action aria-pressed={archetype === item.no} title={item.title} onClick={() => go({ arch: item.no })}>
              <Chip.Label>{item.label}</Chip.Label>
            </Chip.Action>
          </Chip>
        ))}
      </div>
    </div>
  );
}
