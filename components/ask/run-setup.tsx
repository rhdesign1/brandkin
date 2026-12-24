"use client";

import { Button, FormField, Popup, Select } from "@wideset/react";
import { FORMATS, setRunSetup, useRunSetup } from "@/lib/ask/runs";
import { GOALS } from "@/lib/generate/references";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";

const ANY = "any";
const TYPES = Object.entries(ARCHETYPE_FULL).map(([value, label]) => ({ value, label }));

// TODO(custom): aspect-ratio outline before the size, as in the format pickers of ad tools; no such icon in Hugeicons.
function Shapes({ shapes }: { shapes: [number, number][] }) {
  return (
    <span aria-hidden className="flex items-center gap-ws-1">
      {shapes.map(([w, h], index) => {
        const scale = (shapes.length > 1 ? 9 : 12) / Math.max(w, h);
        return <span key={index} className="rounded-[2px] border-[1.5px] border-current" style={{ width: Math.round(w * scale), height: Math.round(h * scale) }} />;
      })}
    </span>
  );
}

/** Size, goal and type of the ads the chat makes next. Starts from the defaults in Settings. */
export function RunSetup() {
  const { format, goal, archetypeNo } = useRunSetup();
  const size = FORMATS.find((item) => item.value === format) ?? FORMATS[0];
  const type = archetypeNo == null ? null : ARCHETYPE_FULL[archetypeNo];
  return (
    <Popup>
      <Popup.Trigger asChild>
        <Button type="button" size="sm" preset="ghost" variant="secondary" className="ask-setup" aria-label={`New ads: ${size.label}${type ? `, ${type}` : ""}. Change size, goal or type`} title="Size, goal and type of new ads">
          <Shapes shapes={size.shapes} />
          <span className="truncate">{type ? `${size.label} · ${type}` : size.label}</span>
        </Button>
      </Popup.Trigger>
      <Popup.Container side="top" align="start" aria-label="New ads" className="w-[280px] max-w-[calc(100vw-2rem)] p-ws-9">
        <div className="grid gap-ws-9">
          <FormField label="Size" htmlFor="run-size">
            <Select id="run-size" value={format} options={FORMATS.map(({ value, label }) => ({ value, label }))} onValueChange={(value) => setRunSetup({ format: String(value) })} />
          </FormField>
          <FormField label="Goal" htmlFor="run-goal">
            <Select id="run-goal" value={goal ?? ANY} options={[{ value: ANY, label: "Any goal" }, ...GOALS.map((item) => ({ value: item.id, label: item.label }))]} onValueChange={(value) => setRunSetup({ goal: value === ANY ? null : String(value) })} />
          </FormField>
          <FormField label="Type" htmlFor="run-type">
            <Select id="run-type" value={archetypeNo == null ? ANY : String(archetypeNo)} options={[{ value: ANY, label: "Ask each time" }, ...TYPES]} onValueChange={(value) => setRunSetup({ archetypeNo: value === ANY ? null : Number(value) })} />
          </FormField>
        </div>
      </Popup.Container>
    </Popup>
  );
}
