"use client";

import { useState } from "react";
import Link from "next/link";
import { FORMAT_ICON, ICON_STROKE, LinkedInMark, MetaMark, SWATCH } from "@/components/facet-icons";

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
    if (Icon) return <Icon className="size-4 shrink-0" strokeWidth={ICON_STROKE} />;
  }
  return null;
}

function Row({ facet, row }: { facet: string; row: FacetRow }) {
  return (
    <Link href={row.href} title={row.title} data-on={row.selected} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-sm hover:bg-muted data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
      <span className="flex min-w-0 items-center gap-2 truncate"><Mark facet={facet} code={row.code} />{row.label}</span>
      <span className="font-mono text-[11px] text-muted-foreground data-[on=true]:text-primary-foreground/70">{numberFormat.format(row.count)}</span>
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
          <Link href={untagged.href} data-on={untagged.selected} className="flex items-center justify-between rounded-lg px-2 py-1 text-sm hover:bg-muted data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
            <span>Untagged</span>
            <span className="font-mono text-[11px] text-muted-foreground">{numberFormat.format(untagged.count)}</span>
          </Link>
        </div>
      </div>
      <button
        type="button"
        className="px-2 py-1 text-xs text-muted-foreground underline"
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
      >
        {expanded ? "Show less" : `Show all (${ranked.length})`}
      </button>
    </div>
  );
}
