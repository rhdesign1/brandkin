"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Input, Textarea } from "@/components/primitives";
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
    if (mode === "queue") router.push(payload.nextId ? `/tag?id=${payload.nextId}` : "/tag");
    else if (payload.ad) router.push(`/?ad=${payload.ad.id}`);
    router.refresh();
  }

  const actions = (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-3 py-2 ring-1 ring-foreground/10">
      <p className="text-xs text-muted-foreground">
        {remaining != null ? `${remaining} left in this queue. ` : ""}
        Type to jump. Enter toggles. ⌘Enter saves{mode === "queue" ? " and opens the next" : ""}. {mode === "queue" ? "N skips, P goes back." : ""}
      </p>
      <div className="flex gap-2">
        {error ? <p className="self-center text-sm text-destructive">{error}</p> : null}
        {prevHref ? <Button type="button" variant="ghost" size="sm" onClick={() => router.push(prevHref)}>Previous</Button> : null}
        {nextHref ? <Button type="button" variant="outline" size="sm" onClick={() => router.push(nextHref)}>Skip</Button> : null}
        <Button type="submit" disabled={saving}>{saving ? "Saving" : mode === "queue" ? "Save and next" : "Save"}</Button>
      </div>
    </div>
  );

  return (
    <form ref={form} onSubmit={onSubmit} className="flex flex-col gap-4">
      {actions}
      <section data-facet="identity" tabIndex={0} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 outline-none">
        <h2 className="mb-3 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">Identity</h2>
        {mode === "create" ? (
          <label className="mb-3 flex flex-col gap-1 text-sm">
            <span className="text-xs text-muted-foreground">Creative file</span>
            <Input type="file" accept="image/*,video/mp4,video/webm" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Company">
            <Input value={current.company} onChange={(event) => patch({ company: event.target.value })} required />
          </Field>
          <Field label="Platform">
            <select className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm" value={current.platform} onChange={(event) => patch({ platform: event.target.value })}>
              {PLATFORMS.map((item) => <option key={item} value={item} title={valueTitle("platform", item)}>{valueLabel("platform", item)}</option>)}
            </select>
          </Field>
          <Field label="Format">
            <select className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm" value={current.format} onChange={(event) => patch({ format: event.target.value })}>
              {FORMATS.map((item) => <option key={item} value={item} title={valueTitle("format", item)}>{valueLabel("format", item)}</option>)}
            </select>
          </Field>
          <Field label="Review">
            <select className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm" value={current.reviewStatus} onChange={(event) => patch({ reviewStatus: event.target.value })}>
              {REVIEW_STATUSES.map((item) => <option key={item} value={item} title={valueTitle("review_status", item)}>{valueLabel("review_status", item)}</option>)}
            </select>
          </Field>
          <Field label="Hook" wide>
            <Input value={current.hook ?? ""} onChange={(event) => patch({ hook: event.target.value })} />
          </Field>
          <Field label="CTA label">
            <Input value={current.cta ?? ""} onChange={(event) => patch({ cta: event.target.value })} />
          </Field>
          <Field label="Industry, in their words">
            <Input value={current.industry ?? ""} onChange={(event) => patch({ industry: event.target.value })} />
          </Field>
          <Field label="Intro" wide>
            <Textarea value={current.introText ?? ""} onChange={(event) => patch({ introText: event.target.value })} />
          </Field>
          <Field label="Notes" wide>
            <Textarea value={current.notes ?? ""} onChange={(event) => patch({ notes: event.target.value })} />
          </Field>
        </div>
      </section>

      <section data-facet="archetype" tabIndex={0} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 outline-none">
        <h2 className="mb-3 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">Archetype</h2>
        <div className="flex flex-wrap gap-1.5">
          {taxonomy.archetypes.map((item) => (
            <Button
              key={item.no}
              type="button"
              size="sm"
              variant={current.archetypeNo === item.no ? "default" : "secondary"}
              data-label={ARCHETYPE_EN[item.no]}
              title={`${ARCHETYPE_FULL[item.no]}. ${ARCHETYPE_NOTE[item.no]}`}
              onClick={() => patch({ archetypeNo: current.archetypeNo === item.no ? null : item.no })}
            >
              {ARCHETYPE_EN[item.no]}
            </Button>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Secondary">
            <select className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm" value={current.secondaryArchetype ?? ""} onChange={(event) => patch({ secondaryArchetype: event.target.value ? Number(event.target.value) : null })}>
              <option value="">None</option>
              {taxonomy.archetypes.map((item) => <option key={item.no} value={item.no} title={ARCHETYPE_FULL[item.no]}>{ARCHETYPE_EN[item.no]}</option>)}
            </select>
          </Field>
          <Field label="Confidence">
            <select className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm" value={current.archetypeConfidence ?? ""} onChange={(event) => patch({ archetypeConfidence: event.target.value || null })}>
              <option value="">Unset</option>
              <option value="high">high</option>
              <option value="medium">medium</option>
              <option value="low">low</option>
            </select>
          </Field>
        </div>
      </section>

      {SINGLES.map((field) => {
        const facet = facetOf(field.facet);
        const value = (current[field.key] as string | null) ?? "";
        return (
          <section key={field.key} data-facet={field.facet} tabIndex={0} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 outline-none">
            <h2 className="mb-2 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">{field.label}</h2>
            <div className="flex flex-wrap gap-1.5">
              {(facet?.values ?? []).map((option) => (
                <Button key={option.code} type="button" size="sm" variant={value === option.code ? "default" : "secondary"} data-label={option.label_en} title={valueTitle(field.facet, option.code)} onClick={() => patch({ [field.key]: value === option.code ? null : option.code } as Partial<Ad>)}>
                  {valueLabel(field.facet, option.code)}
                </Button>
              ))}
            </div>
          </section>
        );
      })}

      {MULTIS.map((field) => {
        const facet = facetOf(field.facet);
        const values = (current[field.key] as string[]) ?? [];
        return (
          <section key={field.key} data-facet={field.facet} tabIndex={0} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 outline-none">
            <h2 className="mb-2 flex items-center gap-2 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
              {field.label}
              {facet?.max_select ? <Badge variant="outline">{values.length}/{facet.max_select}</Badge> : null}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(facet?.values ?? []).map((option) => (
                <Button key={option.code} type="button" size="sm" variant={values.includes(option.code) ? "default" : "secondary"} aria-pressed={values.includes(option.code)} data-label={option.label_en} title={valueTitle(field.facet, option.code)} onClick={() => toggleMulti(field.key, option.code, facet?.max_select ?? null)}>
                  {valueLabel(field.facet, option.code)}
                </Button>
              ))}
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
    <label className={wide ? "flex flex-col gap-1 text-sm sm:col-span-2" : "flex flex-col gap-1 text-sm"}>
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
