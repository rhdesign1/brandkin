"use client";

import { useRouter } from "next/navigation";
import { Button, Chip } from "@wideset/react";

export type ActiveFilter = { key: string; label: string; title?: string; href: string };

/** Pinned strip of the filters that are on. Renders nothing when the list is empty. */
export function ActiveFilterBar({
  chips,
  clearHref,
  sticky = true,
  onRemove,
  onClear,
}: {
  chips: ActiveFilter[];
  clearHref: string;
  sticky?: boolean;
  onRemove?: (key: string) => void;
  onClear?: () => void;
}) {
  const router = useRouter();
  if (!chips.length) return null;
  return (
    <div
      data-active-filters
      className={
        sticky
          ? "border-ws-static-base bg-ws-static-container px-ws-9 py-ws-5 sticky top-0 z-ws-sticky -mx-ws-9 mb-ws-6 border-b"
          : "border-ws-static-base py-ws-4 border-b"
      }
    >
      <div className="gap-ws-4 flex flex-wrap items-center">
        {chips.map((chip) => (
          <Chip key={chip.key} size="sm" variant="secondary">
            <Chip.Label>{chip.label}</Chip.Label>
            <Chip.IconButton aria-label={`Remove ${chip.label}`} title={chip.title} onClick={() => onRemove ? onRemove(chip.key) : router.push(chip.href)} />
          </Chip>
        ))}
        <Button type="button" preset="ghost" variant="secondary" size="sm" onClick={() => onClear ? onClear() : router.push(clearHref)}>
          Clear all
        </Button>
      </div>
    </div>
  );
}
