"use client";

import { useRouter } from "next/navigation";
import { FilterIcon } from "@hugeicons/core-free-icons";
import { Accordion, Button, RadioButton, SegmentedControl, Tabs } from "@wideset/react";
import { FilterColumn, useFilterPanel } from "@/components/filter-panel";
import { FACET_ICON, FILTER_TRIGGER, FilterChevron } from "@/components/filter-column-icons";
import { hi } from "@/components/hugeicon";
import type { CandidateStatus } from "@/lib/candidates";

const FiltersIcon = hi(FilterIcon);

type Counts = { pending: number; approved: number; rejected: number } | null;
type Current = { status: CandidateStatus; platform: string | null; archetype: number | null };
type Next = { status?: CandidateStatus; plat?: string | null; arch?: number | null };

function href(current: Current, next: Next) {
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

function useGo(current: Current) {
  const router = useRouter();
  return (next: Next) => router.push(href(current, next));
}

/** The status tabs, with the button that opens the filter column on the left. */
export function InboxTabs({ status, platform, archetype, counts }: Current & { counts: Counts }) {
  const go = useGo({ status, platform, archetype });
  const panel = useFilterPanel();
  const active = (platform ? 1 : 0) + (archetype ? 1 : 0);
  return (
    <div className="mb-ws-8 flex items-end gap-ws-5 border-b border-ws-static-subtle">
      <Tabs
        value={status}
        activationMode="manual"
        className="min-w-0 flex-1"
        onValueChange={(value) => {
          if (value === "pending" || value === "approved" || value === "rejected") go({ status: value });
        }}
      >
        <Tabs.List className="scroll-hide max-w-full overflow-x-auto border-b-0">
          {(["pending", "approved", "rejected"] as const).map((item) => (
            <Tabs.Item key={item} value={item}>
              <Tabs.Label>{item[0].toUpperCase() + item.slice(1)}</Tabs.Label>
              {counts ? <Tabs.Count>{counts[item]}</Tabs.Count> : null}
            </Tabs.Item>
          ))}
        </Tabs.List>
      </Tabs>
      {panel ? (
        <Button
          type="button"
          size="sm"
          preset={panel.open ? "filled" : "ghost"}
          variant="secondary"
          className={`mb-ws-3 shrink-0 ${panel.open ? "" : "text-ws-static-subtle"}`}
          aria-expanded={panel.open}
          aria-controls="library-filters"
          onClick={panel.toggle}
        >
          <Button.Icon icon={FiltersIcon} />
          {active ? `Filters ${active}` : "Filters"}
        </Button>
      ) : null}
    </div>
  );
}

/** Platform and archetype, in the left column the Filters button opens. */
export function InboxFilterColumn({
  status,
  platform,
  archetype,
  archetypes,
}: Current & { archetypes: { no: number; label: string; title: string }[] }) {
  const go = useGo({ status, platform, archetype });
  const ArchetypeIcon = FACET_ICON.archetype;
  return (
    <FilterColumn>
      <div className="flex flex-col gap-ws-5">
        <SegmentedControl
          aria-label="Platform"
          size="sm"
          variant="fullWidth"
          value={platform ?? "all"}
          onValueChange={(value) => go({ plat: value === "all" ? null : value })}
        >
          <SegmentedControl.Item value="all">All</SegmentedControl.Item>
          <SegmentedControl.Item value="LinkedIn">LinkedIn</SegmentedControl.Item>
          <SegmentedControl.Item value="Meta">Meta</SegmentedControl.Item>
        </SegmentedControl>
        {platform || archetype ? (
          <Button type="button" preset="ghost" variant="secondary" size="sm" className="self-start px-ws-0" onClick={() => go({ plat: null, arch: null })}>
            Clear filters
          </Button>
        ) : null}
        <Accordion type="multiple" defaultValue={["archetype"]}>
          <Accordion.Item value="archetype">
            <Accordion.Trigger className={FILTER_TRIGGER}>
              {ArchetypeIcon ? <Accordion.Icon icon={ArchetypeIcon} /> : null}
              <Accordion.Title>Archetype</Accordion.Title>
              {archetype ? <span className="typography-number-xs text-ws-static-subtle">1</span> : null}
              <FilterChevron />
            </Accordion.Trigger>
            <Accordion.Content className="facet-content">
              <RadioButton.Group
                aria-label="Archetype"
                value={archetype ? String(archetype) : "any"}
                onValueChange={(value) => go({ arch: value === "any" ? null : Number(value) })}
                className="flex flex-col gap-ws-5 py-ws-4"
              >
                <RadioButton size="sm" value="any" label="Any archetype" />
                {archetypes.map((item) => (
                  <RadioButton key={item.no} size="sm" value={String(item.no)} label={item.label} title={item.title} />
                ))}
              </RadioButton.Group>
            </Accordion.Content>
          </Accordion.Item>
        </Accordion>
      </div>
    </FilterColumn>
  );
}
