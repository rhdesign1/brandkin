"use client";

import { useState } from "react";
import Link from "next/link";
import { RiCalendarEventLine, RiFileTextLine, RiGalleryLine, RiImageLine, RiShapesLine, RiText, RiUserStarLine, RiVideoLine, type RemixiconComponentType } from "@remixicon/react";
import { LinkedInMark, MetaMark, SWATCH } from "@/components/facet-icons";
import { Button, ListItem } from "@/components/ws";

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
    return <span aria-hidden className="size-3 shrink-0 rounded-full ring-1 ring-foreground/15" style={{ background: SWATCH[code] ?? "#a1a1aa" }} />;
  }
  if (facet === "platform" && code === "LinkedIn") return <LinkedInMark />;
  if (facet === "platform" && code === "Meta") return <MetaMark />;
  if (facet === "format") {
    const Icon = FORMAT_ICON[code];
    if (Icon) return <Icon className="size-ws-9 shrink-0" />;
  }
  return null;
}

function Row({ facet, row }: { facet: string; row: FacetRow }) {
  const mark = <Mark facet={facet} code={row.code} />;
  return (
    <Link href={row.href} title={row.title} className="block">
      <ListItem data-state={row.selected ? "checked" : undefined}>
        {mark ? <ListItem.Prefix>{mark}</ListItem.Prefix> : null}
        <ListItem.Label>{row.label}</ListItem.Label>
        <ListItem.Suffix>{numberFormat.format(row.count)}</ListItem.Suffix>
      </ListItem>
    </Link>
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
          <Link href={untagged.href} className="block">
            <ListItem data-state={untagged.selected ? "checked" : undefined}>
              <ListItem.Label>Untagged</ListItem.Label>
              <ListItem.Suffix>{numberFormat.format(untagged.count)}</ListItem.Suffix>
            </ListItem>
          </Link>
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
