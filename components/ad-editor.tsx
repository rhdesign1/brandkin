"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, Chip, FormField, Select, StatusBadge, TextInput, Textarea } from "@/components/ws";
import { ARCHETYPE_EN, ARCHETYPE_FULL, ARCHETYPE_NOTE, facetOf, FORMATS, PLATFORMS, REVIEW_STATUSES, taxonomy, valueLabel, valueTitle } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";

type Mode = "create" | "edit" | "queue";

const SINGLES: { key: keyof Ad; facet: string; label: string }[] = [
  { key: "hookType", facet: "hook_type", label: "Hook" },
  { key: "hookType2", facet: "hook_type", label: "Second hook" },
  { key: "offerType", facet: "offer_type", label: "Offer" },
  { key: "layout", facet: "layout", label: "Layout" },
  { key: "backgroundStyle", facet: "background_style", label: "Background" },
  { key: "typographyStyle", facet: "typography_style", label: "Typography" },
  { key: "textDensity", facet: "text_density", label: "Text density" },
  { key: "ctaType", facet: "cta_type", label: "CTA type" },
  { key: "industryCode", facet: "industry_code", label: "Industry" },
  { key: "advertiserStage", facet: "advertiser_stage", label: "Stage" },
  { key: "funnelStage", facet: "funnel_stage", label: "Funnel" },
  { key: "videoStyle", facet: "video_style", label: "Video style" },
  { key: "aspectRatio", facet: "aspect_ratio", label: "Aspect ratio" },
];

const MULTIS: { key: keyof Ad; facet: string; label: string }[] = [
  { key: "visualTags", facet: "visual_tags", label: "Visual elements" },
  { key: "personaTags", facet: "persona_tags", label: "Persona" },
  { key: "proofTags", facet: "proof_tags", label: "Proof" },
  { key: "toneTags", facet: "tone_tags", label: "Tone" },
  { key: "colorTags", facet: "color_tags", label: "Colour" },
  { key: "qualityFlags", facet: "quality_flags", label: "Quality flags" },
];

export function AdEditor({
  ad,
  mode,
  nextHref,
  prevHref,
  remaining,
}: {
  ad: Ad | null;
  mode: Mode;
  nextHref?: string;
  prevHref?: string;
  remaining?: number;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<Ad | null>(ad);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const typed = useRef("");

  useEffect(() => setDraft(ad), [ad]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, select")) return;
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        form.current?.requestSubmit();
        return;
      }
      if (mode === "queue" && typed.current === "" && event.key === "n" && nextHref) {
        event.preventDefault();
        router.push(nextHref);
        return;
      }
      if (mode === "queue" && typed.current === "" && event.key === "p" && prevHref) {
        event.preventDefault();
        router.push(prevHref);
        return;
      }
      if (event.key === "Enter" && typed.current) {
        const section = document.activeElement?.closest("[data-facet]");
        const match = section?.querySelector<HTMLButtonElement>(`button[data-label^="${CSS.escape(typed.current)}" i]`);
        if (match) {
          event.preventDefault();
          match.click();
          typed.current = "";
        }
        return;
      }
      if (/^[a-z0-9]$/i.test(event.key) && !event.metaKey && !event.ctrlKey && !event.altKey) {
        typed.current = (typed.current + event.key).toLowerCase();
        const section = document.activeElement?.closest("[data-facet]") ?? document.querySelector("[data-facet]:focus-within");
        const match = section?.querySelector<HTMLButtonElement>(`button[data-label^="${CSS.escape(typed.current)}" i]`);
        match?.focus();
        window.setTimeout(() => {
          typed.current = "";
        }, 700);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, nextHref, prevHref, router]);

  if (!draft && mode !== "create") return null;
  const current = draft ?? ad;
  if (!current) return null;

  function patch(partial: Partial<Ad>) {
    setDraft((prev) => (prev ? { ...prev, ...partial } : prev));
  }

  function toggleMulti(key: keyof Ad, value: string, max: number | null) {
    const list = (current![key] as string[]) ?? [];
    if (list.includes(value)) patch({ [key]: list.filter((item) => item !== value) } as Partial<Ad>);
    else if (!max || list.length < max) patch({ [key]: [...list, value] } as Partial<Ad>);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!current) return;
    if (mode === "create" && !file) {
      setError("Choose the creative file.");
      return;
    }
    setSaving(true);
    setError(null);
    const body = new FormData();
    body.set("ad", JSON.stringify({ ...current, taggedBy: "human" }));
    if (file) body.set("file", file);
    const response = await fetch(mode === "create" ? "/api/ads" : `/api/ads/${current.id}`, {
      method: mode === "create" ? "POST" : "PATCH",
      body,
    });
    const payload = (await response.json()) as { error?: string; ad?: Ad; nextId?: string | null; queued?: boolean };
    setSaving(false);
    if (!response.ok || (!payload.ad && !payload.queued)) {
      setError(payload.error || "Could not save.");
      return;
    }
    if (payload.queued) {
      router.push("/inbox");
      router.refresh();
      return;
    }
    if (mode === "queue") router.push(payload.ad ? `/?ad=${payload.ad.id}` : "/");
    else if (payload.ad) router.push(`/?ad=${payload.ad.id}`);
    router.refresh();
  }

  const actions = (
    <div className="gap-ws-6 rounded-ws-container-md bg-ws-static-container px-ws-6 py-ws-4 flex flex-wrap items-center justify-between">
      <p className="typography-caption-md text-ws-static-subtle">
        {remaining != null ? `${remaining} left in this queue. ` : ""}
        Type to jump. Enter toggles. ⌘Enter saves{mode === "queue" ? " and opens the next" : ""}. {mode === "queue" ? "N skips, P goes back." : ""}
      </p>
      <div className="gap-ws-4 flex">
        {error ? <p className="typography-body-sm text-ws-semantic-negative self-center">{error}</p> : null}
        {prevHref ? <Button type="button" preset="ghost" variant="secondary" size="sm" onClick={() => router.push(prevHref)}>Previous</Button> : null}
        {nextHref ? <Button type="button" preset="border" variant="secondary" size="sm" onClick={() => router.push(nextHref)}>Skip</Button> : null}
        <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving" : mode === "queue" ? "Save and next" : "Save"}</Button>
      </div>
    </div>
  );

  return (
    <form ref={form} onSubmit={onSubmit} className="gap-ws-8 flex flex-col">
      {actions}
      <section data-facet="identity" tabIndex={0} className="rounded-ws-container-md bg-ws-static-container p-ws-8 outline-none">
        <h2 className="typography-label-strong-sm text-ws-static-subtle mb-ws-6">Identity</h2>
        {mode === "create" ? (
          <label className="mb-ws-6 flex flex-col gap-ws-3">
            <span className="typography-label-sm text-ws-static-subtle">Creative file</span>
            <input type="file" accept="image/*,video/mp4,video/webm" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
        ) : null}
        <div className="gap-ws-6 grid sm:grid-cols-2">
          <Field label="Company">
            <TextInput value={current.company} onChange={(event) => patch({ company: event.target.value })} required />
          </Field>
          <Field label="Platform">
            <Select value={current.platform} onValueChange={(value) => patch({ platform: value })} options={PLATFORMS.map((item) => ({ value: item, label: valueLabel("platform", item) }))} />
          </Field>
          <Field label="Format">
            <Select value={current.format} onValueChange={(value) => patch({ format: value })} options={FORMATS.map((item) => ({ value: item, label: valueLabel("format", item) }))} />
          </Field>
          {mode === "create" ? null : (
            <Field label="Review">
              <Select value={current.reviewStatus} onValueChange={(value) => patch({ reviewStatus: value })} options={REVIEW_STATUSES.map((item) => ({ value: item, label: valueLabel("review_status", item) }))} />
            </Field>
          )}
          <Field label="Hook" wide>
            <TextInput value={current.hook ?? ""} onChange={(event) => patch({ hook: event.target.value })} />
          </Field>
          <Field label="CTA label">
            <TextInput value={current.cta ?? ""} onChange={(event) => patch({ cta: event.target.value })} />
          </Field>
          <Field label="Industry, in their words">
            <TextInput value={current.industry ?? ""} onChange={(event) => patch({ industry: event.target.value })} />
          </Field>
          <Field label="Intro" wide>
            <Textarea value={current.introText ?? ""} onChange={(event) => patch({ introText: event.target.value })} />
          </Field>
          <Field label="Notes" wide>
            <Textarea value={current.notes ?? ""} onChange={(event) => patch({ notes: event.target.value })} />
          </Field>
        </div>
      </section>

      <section data-facet="archetype" tabIndex={0} className="rounded-ws-container-md bg-ws-static-container p-ws-8 outline-none">
        <h2 className="typography-label-strong-sm text-ws-static-subtle mb-ws-6">Archetype</h2>
        <div className="gap-ws-4 flex flex-wrap">
          {taxonomy.archetypes.map((item) => {
            const on = current.archetypeNo === item.no;
            return (
              <Chip key={item.no} size="sm" variant="secondary" style={on ? "filled" : "border"}>
                <Chip.Action
                  type="button"
                  aria-pressed={on}
                  data-label={ARCHETYPE_EN[item.no]}
                  title={`${ARCHETYPE_FULL[item.no]}. ${ARCHETYPE_NOTE[item.no]}`}
                  onClick={() => patch({ archetypeNo: on ? null : item.no })}
                >
                  <Chip.Label>{ARCHETYPE_EN[item.no]}</Chip.Label>
                </Chip.Action>
              </Chip>
            );
          })}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Secondary">
            <Select
              value={current.secondaryArchetype ? String(current.secondaryArchetype) : undefined}
              placeholder="None"
              onValueChange={(value) => patch({ secondaryArchetype: value ? Number(value) : null })}
              options={taxonomy.archetypes.map((item) => ({ value: String(item.no), label: ARCHETYPE_EN[item.no] }))}
            />
          </Field>
          <Field label="Confidence">
            <Select
              value={current.archetypeConfidence ?? undefined}
              placeholder="Unset"
              onValueChange={(value) => patch({ archetypeConfidence: value || null })}
              options={[{ value: "high", label: "high" }, { value: "medium", label: "medium" }, { value: "low", label: "low" }]}
            />
          </Field>
        </div>
      </section>

      {SINGLES.map((field) => {
        const facet = facetOf(field.facet);
        const value = (current[field.key] as string | null) ?? "";
        return (
          <section key={field.key} data-facet={field.facet} tabIndex={0} className="rounded-ws-container-md bg-ws-static-container p-ws-8 outline-none">
            <h2 className="typography-label-strong-sm text-ws-static-subtle mb-ws-4">{field.label}</h2>
            <div className="gap-ws-4 flex flex-wrap">
              {(facet?.values ?? []).map((option) => {
                const on = value === option.code;
                return (
                  <Chip key={option.code} size="sm" variant="secondary" style={on ? "filled" : "border"}>
                    <Chip.Action type="button" aria-pressed={on} data-label={option.label_en} title={valueTitle(field.facet, option.code)} onClick={() => patch({ [field.key]: on ? null : option.code } as Partial<Ad>)}>
                      <Chip.Label>{valueLabel(field.facet, option.code)}</Chip.Label>
                    </Chip.Action>
                  </Chip>
                );
              })}
            </div>
          </section>
        );
      })}

      {MULTIS.map((field) => {
        const facet = facetOf(field.facet);
        const values = (current[field.key] as string[]) ?? [];
        return (
          <section key={field.key} data-facet={field.facet} tabIndex={0} className="rounded-ws-container-md bg-ws-static-container p-ws-8 outline-none">
            <h2 className="typography-label-strong-sm text-ws-static-subtle mb-ws-4 gap-ws-4 flex items-center">
              {field.label}
              {facet?.max_select ? <StatusBadge size="sm">{values.length}/{facet.max_select}</StatusBadge> : null}
            </h2>
            <div className="gap-ws-4 flex flex-wrap">
              {(facet?.values ?? []).map((option) => {
                const on = values.includes(option.code);
                return (
                  <Chip key={option.code} size="sm" variant="secondary" style={on ? "filled" : "border"}>
                    <Chip.Action type="button" aria-pressed={on} data-label={option.label_en} title={valueTitle(field.facet, option.code)} onClick={() => toggleMulti(field.key, option.code, facet?.max_select ?? null)}>
                      <Chip.Label>{valueLabel(field.facet, option.code)}</Chip.Label>
                    </Chip.Action>
                  </Chip>
                );
              })}
            </div>
          </section>
        );
      })}

      {actions}
    </form>
  );
}

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <FormField label={label}>{children}</FormField>
    </div>
  );
}
