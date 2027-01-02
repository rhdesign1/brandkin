"use client";

import { Divider, ListItem, Select } from "@/components/ws";
import { ALL_FORMATS, setRunSetup, useRunSetup } from "@/lib/ask/runs";
import { GOALS } from "@/lib/generate/references";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";

/** The three choices of a run (what kind of ad, what it should achieve, which shape), as Home and the Agent offer them. */
export type Choice = { value: string; label: string };

export const TYPE_OPTIONS: Choice[] = Object.entries(ARCHETYPE_FULL).map(([no, label]) => ({ value: no, label }));
export const GOAL_OPTIONS: Choice[] = GOALS.map((goal) => ({ value: goal.id, label: goal.label }));
/** "All" makes each of the four ads in every shape. */
export const FORMAT_OPTIONS: Choice[] = [
  { value: ALL_FORMATS, label: "All formats" },
  { value: "meta-1-1", label: "Meta 1:1" },
  { value: "meta-4-5", label: "Meta 4:5" },
  { value: "meta-9-16", label: "Meta 9:16" },
  { value: "li-1-2-1", label: "LinkedIn 1.2:1" },
  { value: "li-1-1", label: "LinkedIn 1:1" },
];

export function labelOf(options: Choice[], value: string): string | null {
  return options.find((item) => item.value === value)?.label ?? null;
}

/** One choice as a quiet chip: its name until something is picked, then what was picked. */
export function ChipSelect({ label, options, value, onChange }: { label: string; options: Choice[]; value: string; onChange: (value: string) => void }) {
  const selected = labelOf(options, value);
  const all = options[0]?.value === ALL_FORMATS ? options[0] : null;
  const rest = all ? options.slice(1) : options;
  return (
    <Select value={value} onValueChange={(next) => onChange(String(next))}>
      <Select.Trigger aria-label={label} size="sm" preset="ghost" className="home-chip w-auto min-w-0 rounded-ws-control-full">
        <span className="truncate">{selected ?? label}</span>
      </Select.Trigger>
      <Select.Content className="home-menu">
        {all ? (
          <>
            <Select.Option value={all.value} textValue={all.label}>
              <ListItem.Label>{all.label}</ListItem.Label>
            </Select.Option>
            <Divider weight="thin" emphasis="subtle" className="my-ws-3" />
          </>
        ) : null}
        {rest.map((item) => (
          <Select.Option key={item.value} value={item.value} textValue={item.label}>
            <ListItem.Label>{item.label}</ListItem.Label>
          </Select.Option>
        ))}
      </Select.Content>
    </Select>
  );
}

/** The same three chips as Home's composer, kept in the chat's own setup, so the next run in the chat uses them. */
export function RunChips() {
  const { format, goal, archetypeNo } = useRunSetup();
  return (
    <>
      <ChipSelect label="Ad type" options={TYPE_OPTIONS} value={archetypeNo == null ? "" : String(archetypeNo)} onChange={(value) => setRunSetup({ archetypeNo: value ? Number(value) : null })} />
      <ChipSelect label="Goal" options={GOAL_OPTIONS} value={goal ?? ""} onChange={(value) => setRunSetup({ goal: value || null })} />
      <ChipSelect label="Format" options={FORMAT_OPTIONS} value={format} onChange={(value) => setRunSetup({ format: value })} />
    </>
  );
}
