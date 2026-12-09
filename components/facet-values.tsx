"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RiBuilding2Line, RiCalendarEventLine, RiColorFilterLine, RiDoubleQuotesL, RiFileTextLine, RiGalleryLine, RiImageLine, RiShapesLine, RiSmartphoneLine, RiText, RiUserStarLine, RiVideoLine, type RemixiconComponentType } from "@remixicon/react";
import { SWATCH } from "@/components/facet-icons";
import { Accordion, Button, Checkbox, LinkButton, ListItem } from "@wideset/react";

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

function Mark({ facet, code }: { facet: string; code: string }) {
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
  const mark = <Mark facet={facet} code={row.code} />;
  return (
    <ListItem shouldDisplayCheckmark={false} title={row.title}>
      {mark ? <ListItem.Prefix>{mark}</ListItem.Prefix> : null}
      <Checkbox
        size="sm"
        label={row.label}
        checked={row.selected}
        onCheckedChange={() => router.push(row.href)}
      />
      <ListItem.Suffix>
        <span className="typography-number-sm text-ws-static-subtle tabular-nums">{numberFormat.format(row.count)}</span>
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
  const ranked = [...rows].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const top = ranked.slice(0, 10);
  const topCodes = new Set(top.map((row) => row.code));
  const pinned = [...top, ...ranked.filter((row) => row.selected && !topCodes.has(row.code))];
  const pinnedCodes = new Set(pinned.map((row) => row.code));
  const rest = ranked.filter((row) => !pinnedCodes.has(row.code));

  return (
    <div>
      {pinned.map((row) => <Row key={row.code} facet={facet} row={row} />)}
      <div className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          {rest.map((row) => <Row key={row.code} facet={facet} row={row} />)}
          <Row facet={facet} row={{ code: "untagged", label: "Untagged", title: "Untagged", count: untagged.count, href: untagged.href, selected: untagged.selected }} />
        </div>
      </div>
      {rest.length ? (
        <Button type="button" preset="ghost" variant="secondary" size="sm" aria-expanded={expanded} onClick={() => setExpanded((current) => !current)}>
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
  const open = groups.filter((group) => group.key === "industry_code" || group.key === "archetype" || group.selectedCount > 0).map((group) => group.key);
  return (
    <Accordion type="multiple" defaultValue={open}>
      {groups.map((group) => {
        const Icon = FACET_ICON[group.key];
        return (
          <Accordion.Item key={group.key} value={group.key}>
            <Accordion.Trigger>
              {Icon ? <Accordion.Icon icon={Icon} /> : null}
              <Accordion.Title>{group.label}</Accordion.Title>
              {group.selectedCount ? <span className="typography-number-sm text-ws-static-subtle">{group.selectedCount}</span> : null}
            </Accordion.Trigger>
            <Accordion.Content>
              <Checkbox.Group aria-label={group.label} className="gap-ws-3 py-ws-4 flex flex-col">
                {group.selectedCount ? <LinkButton href={group.clearHref} variant="secondary" size="sm">Clear</LinkButton> : null}
                <FacetValueList facet={group.key} rows={group.rows} untagged={group.untagged} />
              </Checkbox.Group>
            </Accordion.Content>
          </Accordion.Item>
        );
      })}
    </Accordion>
  );
}
