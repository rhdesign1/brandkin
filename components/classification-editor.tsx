"use client";

import { useEffect, useState } from "react";
import { Button, FormField, Select } from "@/components/ws";
import { ARCHETYPE_EN, FORMATS, PLATFORMS, facetOf, taxonomy, valueLabel } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";

const HOOKS = facetOf("hook_type")?.values ?? [];
const INDUSTRIES = facetOf("industry_code")?.values ?? [];

/** Admin correction of the fields the library filters on. */
/** With `open` given, the caller owns the toggle and only the form is drawn. */
export function ClassificationEditor({ ad, onSaved, open: shown }: { ad: Ad; onSaved?: (ad: Ad) => void; open?: boolean }) {
  const [toggled, setOpen] = useState(false);
  const controlled = shown !== undefined;
  const open = controlled ? shown : toggled;
  const [draft, setDraft] = useState(ad);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft(ad);
    setSaved(false);
    setError(null);
  }, [ad]);

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    const response = await fetch(`/api/ads/${ad.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        archetypeNo: draft.archetypeNo,
        hookType: draft.hookType,
        industryCode: draft.industryCode,
        format: draft.format,
        platform: draft.platform,
        taggedBy: "human",
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as { error?: string; ad?: Ad };
    setSaving(false);
    if (!response.ok || !payload.ad) {
      setError(payload.error || "Could not save.");
      return;
    }
    setDraft(payload.ad);
    setSaved(true);
    onSaved?.(payload.ad);
  }

  if (controlled && !open) return null;
  return (
    <div className={controlled ? "" : "border-t border-border px-3 py-3"}>
      {controlled ? null : (
        <Button type="button" preset="ghost" variant="secondary" size="sm" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
          {open ? "Hide classification" : "Correct classification"}
        </Button>
      )}
      {open ? (
        <div className={controlled ? "flex flex-col gap-ws-7" : "mt-ws-5 gap-ws-5 grid sm:grid-cols-2"}>
          <FormField label="Archetype">
            <Select
              value={draft.archetypeNo != null ? String(draft.archetypeNo) : undefined}
              placeholder="Unset"
              onValueChange={(value) => setDraft((current) => ({ ...current, archetypeNo: value ? Number(value) : null }))}
              options={taxonomy.archetypes.map((item) => ({ value: String(item.no), label: ARCHETYPE_EN[item.no] }))}
            />
          </FormField>
          <FormField label="Hook">
            <Select
              value={draft.hookType ?? undefined}
              placeholder="Unset"
              onValueChange={(value) => setDraft((current) => ({ ...current, hookType: value || null }))}
              options={HOOKS.map((item) => ({ value: item.code, label: valueLabel("hook_type", item.code) }))}
            />
          </FormField>
          <FormField label="Industry">
            <Select
              value={draft.industryCode ?? undefined}
              placeholder="Unset"
              onValueChange={(value) => setDraft((current) => ({ ...current, industryCode: value || null }))}
              options={INDUSTRIES.map((item) => ({ value: item.code, label: valueLabel("industry_code", item.code) }))}
            />
          </FormField>
          <FormField label="Format">
            <Select
              value={draft.format || undefined}
              placeholder="Unset"
              onValueChange={(value) => setDraft((current) => ({ ...current, format: value }))}
              options={FORMATS.map((item) => ({ value: item, label: valueLabel("format", item) }))}
            />
          </FormField>
          <FormField label="Platform">
            <Select
              value={draft.platform || undefined}
              onValueChange={(value) => setDraft((current) => ({ ...current, platform: value }))}
              options={PLATFORMS.map((item) => ({ value: item, label: valueLabel("platform", item) }))}
            />
          </FormField>
          <div className="flex items-end gap-ws-4">
            <Button type="button" size="sm" disabled={saving} onClick={() => void save()}>{saving ? "Saving" : "Save classification"}</Button>
            {error ? <p className="typography-caption-md text-ws-semantic-negative">{error}</p> : null}
            {saved ? <p className="typography-caption-md text-ws-static-subtle">Saved</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
