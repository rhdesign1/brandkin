"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RiBuilding2Line, RiCalendarEventLine, RiColorFilterLine, RiDoubleQuotesL, RiFileTextLine, RiGalleryLine, RiImageLine, RiShapesLine, RiSmartphoneLine, RiText, RiUserStarLine, RiVideoLine, type RemixiconComponentType } from "@remixicon/react";
import { SWATCH } from "@/components/facet-icons";
import { Accordion, Button, Checkbox, ListItem } from "@wideset/react";
import { facetSelected } from "@/lib/filters";
import { useFilterSelection, useFilterResults } from "@/components/library-query";

const FORMAT_ICON: Record<string, RemixiconComponentType> = {
  "single image": RiImageLine,
  carousel: RiGalleryLine,
  video: RiVideoLine,
  document: RiFileTextLine,
  "thought leader": RiUserStarLine,
  event: RiCalendarEventLine,
  text: RiText,
  other: RiShapesLine,
};

export type FacetRow = {
  code: string;
  label: string;
  title: string;
  count: number;
  href: string;
  selected: boolean;
};

const numberFormat = new Intl.NumberFormat("en");

function markFor(facet: string, code: string) {
  if (facet === "color_tags") {
    const color = SWATCH[code];
    return <span aria-hidden className="size-ws-7 shrink-0 rounded-full ring-1 ring-ws-static-base" style={color ? { background: color } : undefined} />;
  }
  if (facet === "format") {
    const Icon = FORMAT_ICON[code];
    if (Icon) return <Icon className="size-ws-9 shrink-0" />;
  }
  return null;
}

function Row({ facet, row }: { facet: string; row: FacetRow }) {
  const router = useRouter();
  const selection = useFilterSelection();
  const results = useFilterResults();
  const mark = markFor(facet, row.code);
  const untagged = row.code === "untagged";
  const checked = selection
    ? untagged ? selection.filters.untagged === facet : facetSelected(selection.filters, facet).includes(row.code)
    : row.selected;
  const counted = results?.result.counts[facet]?.find((item) => item.value === row.code)?.n;
  const count = untagged ? (results?.result.untagged[facet] ?? row.count) : (counted ?? row.count);
  return (
    <ListItem shouldDisplayCheckmark={false} title={row.title} className="w-full justify-start px-ws-0">
      {mark ? <ListItem.Prefix>{mark}</ListItem.Prefix> : null}
      <Checkbox
        size="sm"
        label={row.label}
        checked={checked}
        onCheckedChange={() => {
          if (!selection) {
            router.push(row.href);
            return;
          }
          if (untagged) selection.patch({ untagged: checked ? null : facet });
          else selection.toggle(facet, row.code);
        }}
      />
      <ListItem.Suffix className="ml-auto">
        <span className="typography-number-sm text-ws-static-subtle tabular-nums">{numberFormat.format(count)}</span>
      </ListItem.Suffix>
    </ListItem>
  );
}

export function FacetValueList({
  facet,
  rows,
  untagged,
}: {
  facet: string;
  rows: FacetRow[];
  untagged: { href: string; count: number; selected: boolean };
}) {
  const [expanded, setExpanded] = useState(false);
  const selection = useFilterSelection();
  const chosen = new Set(selection ? facetSelected(selection.filters, facet) : rows.filter((row) => row.selected).map((row) => row.code));
  const ranked = [...rows].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const top = ranked.slice(0, 10);
  const topCodes = new Set(top.map((row) => row.code));
  const pinned = [...top, ...ranked.filter((row) => chosen.has(row.code) && !topCodes.has(row.code))];
  const pinnedCodes = new Set(pinned.map((row) => row.code));
  const rest = ranked.filter((row) => !pinnedCodes.has(row.code));

  return (
    <div className="flex w-full flex-col items-stretch">
      {pinned.map((row) => <Row key={row.code} facet={facet} row={row} />)}
      <div className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          {rest.map((row) => <Row key={row.code} facet={facet} row={row} />)}
          <Row facet={facet} row={{ code: "untagged", label: "Untagged", title: "Untagged", count: untagged.count, href: untagged.href, selected: untagged.selected }} />
        </div>
      </div>
      {rest.length ? (
        <Button type="button" preset="ghost" variant="secondary" size="sm" className="self-start px-ws-0" aria-expanded={expanded} onClick={() => setExpanded((current) => !current)}>
          {expanded ? "Show less" : `Show all (${ranked.length})`}
        </Button>
      ) : null}
    </div>
  );
}

const FACET_ICON: Record<string, RemixiconComponentType> = {
  industry_code: RiBuilding2Line,
  archetype: RiShapesLine,
  hook_type: RiDoubleQuotesL,
  platform: RiSmartphoneLine,
  format: RiImageLine,
  color_tags: RiColorFilterLine,
};

export type FacetGroup = {
  key: string;
  label: string;
  selectedCount: number;
  clearHref: string;
  rows: FacetRow[];
  untagged: { href: string; count: number; selected: boolean };
};

export function FacetAccordion({ groups }: { groups: FacetGroup[] }) {
  const selection = useFilterSelection();
  const open = groups.filter((group) => group.key === "industry_code" || group.key === "archetype" || group.selectedCount > 0).map((group) => group.key);
  return (
    <Accordion type="multiple" defaultValue={open}>
      {groups.map((group) => {
        const Icon = FACET_ICON[group.key];
        const selectedCount = selection
          ? facetSelected(selection.filters, group.key).length + (selection.filters.untagged === group.key ? 1 : 0)
          : group.selectedCount;
        return (
          <Accordion.Item key={group.key} value={group.key}>
            <Accordion.Trigger>
              {Icon ? <Accordion.Icon icon={Icon} /> : null}
              <Accordion.Title>{group.label}</Accordion.Title>
              {selectedCount ? <span className="typography-number-sm text-ws-static-subtle">{selectedCount}</span> : null}
            </Accordion.Trigger>
            <Accordion.Content>
              <Checkbox.Group aria-label={group.label} className="gap-ws-3 py-ws-4 flex w-full flex-col items-stretch">
                {selectedCount ? (
                  selection ? (
                    <Button type="button" preset="ghost" variant="secondary" size="sm" className="self-start px-ws-0" onClick={() => selection.clearGroup(group.key)}>Clear</Button>
                  ) : (
                    <Button asChild preset="ghost" variant="secondary" size="sm" className="self-start px-ws-0"><a href={group.clearHref}>Clear</a></Button>
                  )
                ) : null}
                <FacetValueList facet={group.key} rows={group.rows} untagged={group.untagged} />
              </Checkbox.Group>
            </Accordion.Content>
          </Accordion.Item>
        );
      })}
    </Accordion>
  );
}
