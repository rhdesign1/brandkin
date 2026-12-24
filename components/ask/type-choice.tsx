"use client";

import { Button } from "@wideset/react";
import { ARCHETYPE_FULL, ARCHETYPE_NOTE } from "@/lib/taxonomy";

/** The thirteen kinds of ad as buttons, for a run that has no type and no ad to follow. */
export function TypeChoice({ onChoose }: { onChoose: (archetypeNo: number) => void }) {
  return (
    <div role="group" aria-label="Ad type" className="flex flex-wrap gap-ws-4">
      {Object.entries(ARCHETYPE_FULL).map(([no, label]) => (
        <Button key={no} type="button" size="sm" preset="border" variant="secondary" title={ARCHETYPE_NOTE[Number(no)]} onClick={() => onChoose(Number(no))}>
          {label}
        </Button>
      ))}
    </div>
  );
}
