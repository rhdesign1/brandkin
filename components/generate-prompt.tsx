"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { BorderBeam } from "border-beam";
import { motion, useReducedMotion } from "motion/react";
import { OnboardingKit } from "@/components/onboarding-kit";
import { VariantEditor } from "@/components/variant-editor";
import type { Reference } from "@/components/references";
import {
  applyBuild,
  beginRun,
  hydrateStudio,
  pushChat,
  readyVariants,
  setEditing,
  setOnboarding,
  chatItems,
  useChatItems,
  useEditingId,
  useOnboardingOpen,
} from "@/lib/generate/canvas-store";
import type { BuildEvent } from "@/lib/generate/run";
import { readFollowUp } from "@/lib/generate/intent";
import { GOALS } from "@/lib/generate/references";
import { Cancel01Icon, ImageAdd01Icon } from "@hugeicons/core-free-icons";
import { Button, Chip, IconButton, ListItem, Select, TextInput, Textarea } from "@/components/ws";
import { Hi, hi } from "@/components/hugeicon";
import { readTightness, type AdStructure } from "@/lib/generate/structure";
import { panelCredit } from "@/lib/generate/types";
import type { BrandKit, GeneratedVariant, HookIdea, ProviderStatus } from "@/lib/generate/types";
import { formatById, type Platform } from "@/lib/generate/types";
import { DEFAULTS_EVENT, readDefaults, type GenerationDefaults } from "@/lib/generate/defaults";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";

const spring = { type: "spring" as const, visualDuration: 0.35, bounce: 0.08 };
/** 48px collapsed bar. Radius is half the height, so the pill is fully round. */
const PILL_H = 48;
const PILL_PAD = 8;
/** The glass edge is 1px, so the visible inset is the padding plus that edge. */
const PILL_EDGE = 1;
const PILL_RADIUS = PILL_H / 2;
const OPEN_RADIUS = 24;
/** The composer grows to this box once the page scrolls or someone starts using it. */
const BOX_H = 156;
const BOX_W = 640;
const PILL_W = 376;
const RemoveIcon = hi(Cancel01Icon);

export type SimilarRequest = {
  id: string;
  company: string;
  thumb: string;
  archetypeNo: number | null;
  archetype: string;
  hookType: string | null;
  layout: string | null;
  visualElements: string | null;
  visualDescription: string | null;
};

type SimilarSource = {
  id: string;
  company: string;
  storageKey: string | null;
  archetypeNo: number | null;
  hookType: string | null;
  layout: string | null;
  visualElements: string | null;
  visualDescription: string | null;
};

/** Put a library ad into the composer as the reference. Nothing is generated until the person sends. */
export function attachReference(ad: SimilarSource) {
  const detail: SimilarRequest = {
    id: ad.id,
    company: ad.company,
    thumb: ad.storageKey ? `/api/media/preview/${encodeURIComponent(ad.storageKey)}` : "",
    archetypeNo: ad.archetypeNo,
    archetype: ad.archetypeNo != null ? (ARCHETYPE_FULL[ad.archetypeNo] ?? `Archetype ${ad.archetypeNo}`) : "Unlabeled",
    hookType: ad.hookType,
    layout: ad.layout,
    visualElements: ad.visualElements,
    visualDescription: ad.visualDescription,
  };
  window.dispatchEvent(new CustomEvent("brandkin-similar", { detail }));
}

function readKit(): BrandKit | null {
  try {
    const parsed = JSON.parse(localStorage.getItem("brandkin.kit") || "null") as BrandKit | null;
    return parsed?.name ? parsed : null;
  } catch {
    return null;
  }
}

async function readLines(response: Response, onLine: (line: string) => void) {
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const step = await reader.read();
    if (step.done) break;
    buffer += decoder.decode(step.value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) if (line.trim()) onLine(line);
  }
}


type RunOptions = {
  hook?: HookIdea;
  direction?: string;
  note?: string;
  structure?: AdStructure;
  /** What the person typed with a reference attached. */
  ask?: string;
  request?: { goal: string | null; archetypeNo: number | null };
};

const ANY = "any";
/** "All formats" gives each of the four variants its own format, Meta and LinkedIn. */
const ALL = "all";
const ALL_IDS = ["meta-1-1", "meta-4-5", "meta-9-16", "li-1-2-1"];
const FORMAT_CHOICES = [
  { value: "meta-1-1", label: "Meta 1:1", shapes: [[1, 1]] },
  { value: "meta-4-5", label: "Meta 4:5", shapes: [[4, 5]] },
  { value: "meta-9-16", label: "Meta 9:16", shapes: [[9, 16]] },
  { value: "li-1-2-1", label: "LinkedIn 1.2:1", shapes: [[1.2, 1]] },
  { value: "li-1-1", label: "LinkedIn 1:1", shapes: [[1, 1]] },
  { value: ALL, label: "All formats", shapes: [[1, 1], [4, 5], [9, 16]] },
] satisfies { value: string; label: string; shapes: [number, number][] }[];

function choiceFor(platforms: Platform[]): string {
  if (platforms.includes("Meta") && platforms.includes("LinkedIn")) return ALL;
  return platforms.includes("LinkedIn") ? "li-1-2-1" : "meta-1-1";
}

type ComposerOption = { value: string; label: string; prefix?: ReactNode };

/**
 * A quiet dropdown for the composer's bottom row: text only on the dark glass, and a dark menu to match.
 * With nothing picked ("") the trigger shows the short placeholder (Type, Goal).
 */
function ComposerSelect({ label, placeholder, options, value, onChange, className }: {
  label: string;
  placeholder?: string;
  options: ComposerOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const selected = options.find((item) => item.value === value);
  return (
    <Select value={value} onValueChange={(next) => onChange(String(next))}>
      <Select.Trigger aria-label={label} size="sm" preset="ghost" className={`composer-select w-auto min-w-0 px-ws-5 ${className ?? ""}`}>
        <span className="flex min-w-0 flex-1 items-center gap-ws-3">
          {selected?.prefix}
          <span className="min-w-0 truncate">{selected ? selected.label : placeholder}</span>
        </span>
      </Select.Trigger>
      <Select.Content className="dark">
        {options.map((item) => (
          <Select.Option key={item.value} value={item.value} textValue={item.label}>
            {item.prefix ? <ListItem.Prefix>{item.prefix}</ListItem.Prefix> : null}
            <ListItem.Label>{item.label}</ListItem.Label>
          </Select.Option>
        ))}
      </Select.Content>
    </Select>
  );
}

// TODO(custom): aspect-ratio outline before each format, as in the format pickers of ad tools; no such icon in Hugeicons.
function FormatShapes({ shapes }: { shapes: [number, number][] }) {
  return (
    <span aria-hidden className="flex min-w-[14px] items-center justify-center gap-ws-1">
      {shapes.map(([w, h], index) => {
        const scale = (shapes.length > 1 ? 10 : 14) / Math.max(w, h);
        return <span key={index} className="rounded-[2px] bg-current opacity-45" style={{ width: Math.round(w * scale), height: Math.round(h * scale) }} />;
      })}
    </span>
  );
}
const TYPES = Object.entries(ARCHETYPE_FULL).map(([no, label]) => ({ no: Number(no), label }));

/**
 * Bottom composer. Dark glass with the gradient edge. It grows into a box when the page scrolls
 * or someone starts using it, holds one library ad as the reference, and opens into the chat.
 */
export function GeneratePrompt() {
  const reduce = useReducedMotion();
  const items = useChatItems();
  const editing = useEditingId();
  const onboarding = useOnboardingOpen();
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const height = 480;
  const [busy, setBusy] = useState(false);
  // One format, or Meta + LinkedIn alternating. Starts from the platforms chosen in Settings.
  const [formatChoice, setFormatChoice] = useState("meta-1-1");
  const formatIds = formatChoice === ALL ? ALL_IDS : [formatChoice];
  const [goal, setGoal] = useState<string | null>(null);
  const [archetypeNo, setArchetypeNo] = useState<number | null>(null);

  // Start from the defaults chosen in Settings, and follow them if they change in another tab.
  useEffect(() => {
    function apply(next: GenerationDefaults) {
      setFormatChoice(choiceFor(next.platforms));
      setGoal(next.goal);
      setArchetypeNo(next.archetypeNo);
    }
    apply(readDefaults());
    const onChange = (event: Event) => apply((event as CustomEvent<GenerationDefaults>).detail ?? readDefaults());
    const onStorage = (event: StorageEvent) => { if (event.key === "brandkin.defaults") apply(readDefaults()); };
    window.addEventListener(DEFAULTS_EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(DEFAULTS_EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  const [providers, setProviders] = useState<ProviderStatus>({ copy: "mock", image: "mock", critic: "mock", missing: [] });
  const [reference, setReference] = useState<SimilarRequest | null>(null);
  const [savedKit, setSavedKit] = useState<BrandKit | null>(null);
  const briefRef = useRef("");
  const hookRef = useRef<HookIdea | null>(null);
  const lastRun = useRef<RunOptions | null>(null);
  const referenceRef = useRef<SimilarRequest | null>(null);
  const pendingSimilar = useRef<{ request: SimilarRequest; ask?: string } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  // Pinned from the first click inside until a click outside or Escape, so toolbar clicks do not fold it.
  const [pinned, setPinned] = useState(false);
  const engaged = open || pinned || focused || Boolean(draft.trim()) || Boolean(reference);
  // Grows only when the person reaches in (click, focus, a draft or a reference), never on page scroll.
  const grown = engaged;
  // The fade comes in as soon as the person reaches for the composer, not only once they type.
  const [hovered, setHovered] = useState(false);
  const faded = grown || hovered;

  useEffect(() => {
    hydrateStudio();
    setSavedKit(readKit());
    const pinned = [...chatItems()].reverse().find((item) => item.role === "reference");
    if (pinned && pinned.role === "reference") {
      const restored: SimilarRequest = {
        id: pinned.adId,
        company: pinned.company,
        thumb: pinned.thumb,
        archetypeNo: null,
        archetype: pinned.label,
        hookType: null,
        layout: null,
        visualElements: null,
        visualDescription: null,
      };
      setReference(restored);
      referenceRef.current = restored;
    }
    void fetch("/api/generate/status").then(async (response) => {
      if (!response.ok) return;
      const payload = await response.json() as { providers?: ProviderStatus; kit?: BrandKit | null };
      if (payload.providers) setProviders(payload.providers);
      if (payload.kit?.name && !readKit()) localStorage.setItem("brandkin.kit", JSON.stringify(payload.kit));
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (items.length) setOpen(true);
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [items.length]);

  // When the pill turns into the box, put the caret in the prompt (the pill's own field is gone by then).
  useEffect(() => {
    if (!grown) return;
    const active = document.activeElement;
    if (active && box.current?.contains(active) && active !== document.body) return;
    requestAnimationFrame(() => field.current?.focus());
  }, [grown]);

  // With no header, the chat folds back down on Escape or a click outside it.
  useEffect(() => {
    if (!open && !pinned) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("[data-radix-popper-content-wrapper]")) return;
      setOpen(false);
      setPinned(false);
    }
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (box.current?.contains(target) || target.closest("[data-radix-popper-content-wrapper], [role='dialog']")) return;
      setOpen(false);
      setPinned(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, pinned]);

  useEffect(() => {
    function onGenerate(event: Event) {
      const detail = (event as CustomEvent<{ hook: HookIdea; direction?: string; note: string }>).detail;
      if (!detail?.hook) return;
      void generate({ hook: detail.hook, direction: detail.direction, note: detail.note });
    }
    function onSimilar(event: Event) {
      const detail = (event as CustomEvent<SimilarRequest>).detail;
      if (!detail?.id) return;
      setReference(detail);
      referenceRef.current = detail;
      requestAnimationFrame(() => field.current?.focus());
    }
    window.addEventListener("brandkin-generate", onGenerate);
    window.addEventListener("brandkin-similar", onSimilar);
    return () => {
      window.removeEventListener("brandkin-generate", onGenerate);
      window.removeEventListener("brandkin-similar", onSimilar);
    };
  }, [formatChoice, providers.copy]);

  function clearReference() {
    setReference(null);
    referenceRef.current = null;
  }

  async function generate(run: RunOptions) {
    const kit = readKit();
    if (!kit) {
      setOnboarding(true);
      return;
    }
    lastRun.current = run;
    if (run.hook) hookRef.current = run.hook;
    setBusy(true);
    setOpen(true);
    if (run.note) pushChat({ id: `a-${Date.now()}`, role: "assistant", text: run.note });
    const credit = panelCredit("results", { copy: providers.copy, image: providers.image });
    pushChat({ id: `s-${Date.now()}`, role: "status", text: `Generating 4 variants. ${credit}.` });
    const format = formatById(formatIds[0] ?? "meta-1-1");
    const ids = beginRun(4, { width: format.width, height: format.height });
    const seen = ["", "", "", ""];
    try {
      const response = await fetch("/api/generate/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brief: briefRef.current || run.hook?.hook || "",
          kit,
          hook: run.hook,
          formatId: formatIds[0],
          formatIds,
          direction: run.direction,
          structure: run.structure,
          note: run.ask,
          request: run.request,
        }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(payload.error || "Could not generate.");
      }
      const queue: BuildEvent[] = [];
      let playing = false;
      const play = async () => {
        if (playing) return;
        playing = true;
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        while (queue.length) {
          const event = queue.shift();
          if (!event || !ids[event.index]) continue;
          applyBuild(ids[event.index], event);
          if (seen[event.index] !== event.status) {
            seen[event.index] = event.status;
            pushChat({ id: `b-${ids[event.index]}-${event.phase}`, role: "status", text: `Card ${event.index + 1} · ${event.status}` });
          }
          if (!still && queue.length) await new Promise((resolve) => setTimeout(resolve, event.phase === "headline" ? 36 : 180));
        }
        playing = false;
      };
      await readLines(response, (line) => {
        const event = JSON.parse(line) as BuildEvent & { error?: string; references?: { id: string; company: string; thumb: string }[] };
        if (event.error) throw new Error(event.error);
        if (event.references?.length) {
          pushChat({ id: `src-${Date.now()}`, role: "sources", refs: event.references });
          return;
        }
        if (event.phase) {
          queue.push(event);
          void play();
        }
      });
      while (playing || queue.length) await new Promise((resolve) => setTimeout(resolve, 40));
    } catch (caught) {
      pushChat({ id: `e-${Date.now()}`, role: "assistant", text: caught instanceof Error ? caught.message : "Could not generate." });
    } finally {
      setBusy(false);
    }
  }

  async function runSimilar(request: SimilarRequest, options?: { tightness?: "closer" | "looser" | null; ask?: string; quiet?: boolean }) {
    setOpen(true);
    if (!options?.quiet) {
      pushChat({
        id: `r-${request.id}-${Date.now()}`,
        role: "reference",
        adId: request.id,
        company: request.company,
        thumb: request.thumb,
        label: [request.archetype, request.hookType, request.layout].filter(Boolean).join(" · "),
      });
    }
    if (!readKit()) {
      pendingSimilar.current = { request, ask: options?.ask };
      setOnboarding(true);
      pushChat({ id: `a-${Date.now()}`, role: "assistant", text: "I need a brand kit first. I'll generate four variants in that kit as soon as you save it." });
      return;
    }
    pendingSimilar.current = null;
    const tightness = options?.tightness ?? null;
    const structure: AdStructure = {
      adId: request.id,
      archetypeNo: request.archetypeNo,
      layout: request.layout,
      hookType: request.hookType,
      visualElements: request.visualElements,
      visualDescription: request.visualDescription,
      tightness: tightness || "match",
    };
    const hook: HookIdea = { id: "similar", hook: request.hookType || "direct", archetypeNo: request.archetypeNo ?? 1, archetype: request.archetype, example: null };
    briefRef.current = "Structure from the reference. Fresh copy in the brand kit.";
    const note = tightness === "closer" ? "Staying closer to that layout." : tightness === "looser" ? "Loosening the composition." : `Four variants in your brand, built on the ${request.company} ad's structure.`;
    await generate({ hook, note, structure, ask: options?.ask });
  }

  function generateFromLibrary() {
    void generate({
      request: { goal, archetypeNo },
      note: "Picking the closest ads from your library, one per variant.",
    });
  }

  async function submit() {
    const text = draft.trim();
    if (busy) return;
    const attached = referenceRef.current;
    if (!text && !attached) {
      field.current?.focus();
      return;
    }
    setDraft("");
    setOpen(true);
    if (text) pushChat({ id: `u-${Date.now()}`, role: "user", text });
    if (attached) {
      await runSimilar(attached, { tightness: readTightness(text), ask: text || undefined });
      return;
    }
    const kit = readKit();
    if (!kit) {
      briefRef.current = text;
      setOnboarding(true);
      pushChat({ id: `a-${Date.now()}`, role: "assistant", text: "I need a brand kit before I can write. Paste the website in the window that just opened." });
      return;
    }
    if (readyVariants().length) {
      const intent = readFollowUp(text);
      const previous = hookRef.current;
      if (intent.kind === "like" && previous) {
        const match = readyVariants()[intent.index - 1];
        await generate({ hook: { ...previous, hook: match?.headline || previous.hook }, note: `Making four more like variant ${intent.index}.` });
        return;
      }
      if (intent.kind === "stat" && previous) {
        await generate({ hook: { ...previous, hook: "The number customers repeat", archetypeNo: 3, archetype: ARCHETYPE_FULL[3] ?? "Number" }, direction: "stat", note: "Trying a stat hook." });
        return;
      }
      if (intent.kind === "bolder" && previous) {
        await generate({ hook: previous, direction: "bolder", note: "Making the next set bolder." });
        return;
      }
    }
    briefRef.current = text;
    generateFromLibrary();
  }

  const lastOptions = [...items].reverse().find((item) => item.role === "options")?.id;

  const goalOptions = [{ value: ANY, label: "Any goal" }, ...GOALS.map((item) => ({ value: item.id, label: item.label }))];
  const typeOptions = [{ value: ANY, label: "Any ad type" }, ...TYPES.map((item) => ({ value: String(item.no), label: item.label }))];
  // In the bar the Any choice reads short: the trigger shows Type or Goal, the menu says Any type / Any goal.
  const barTypeOptions = [{ value: ANY, label: "Any type" }, ...TYPES.map((item) => ({ value: String(item.no), label: item.label }))];
  const barGoalOptions = [{ value: ANY, label: "Any goal" }, ...GOALS.map((item) => ({ value: item.id, label: item.label }))];
  const formatOptions = FORMAT_CHOICES.map((item) => ({ value: item.value, label: item.label, prefix: <FormatShapes shapes={item.shapes} /> }));

  const thread = (
    <>
      <div ref={scroller} className="scroll-hide min-h-0 flex-1 space-y-ws-7 overflow-auto px-ws-9 pt-ws-9 pb-ws-7">
        {items.map((item) => {
          if (item.role === "reference") {
            return (
              <div key={item.id} data-reference={item.adId} className="flex items-center gap-ws-5 rounded-ws-control-md bg-ws-static-container p-ws-5">
                {item.thumb ? <img src={item.thumb} alt="" className="size-10 rounded-ws-control-sm object-cover" /> : null}
                <div className="min-w-0">
                  <p className="typography-label-sm text-ws-static-subtle">Reference · {item.company}</p>
                  <p className="truncate typography-body-sm text-ws-static-strong">{item.label}</p>
                </div>
              </div>
            );
          }
          if (item.role === "sources") {
            return (
              <div key={item.id} data-sources className="space-y-ws-3">
                <p className="typography-label-sm text-ws-static-subtle">Built on these library ads, one per variant</p>
                <div className="flex gap-ws-5">
                  {item.refs.map((ref) => (
                    <a key={ref.id} href={`/?ad=${encodeURIComponent(ref.id)}`} title={ref.company} aria-label={ref.company} className="block overflow-hidden rounded-ws-control-sm">
                      {ref.thumb ? <img src={ref.thumb} alt="" className="size-12 rounded-ws-control-sm object-cover" /> : <span className="grid size-12 place-items-center rounded-ws-control-sm bg-ws-static-container typography-label-sm">{ref.company.slice(0, 1)}</span>}
                    </a>
                  ))}
                </div>
              </div>
            );
          }
          if (item.role === "options") {
            const live = item.id === lastOptions && !busy;
            return (
              <div key={item.id} data-options className="flex flex-wrap items-center gap-ws-5">
                <Select aria-label="Goal" size="sm" options={goalOptions} value={goal ?? ANY} disabled={!live} onValueChange={(value) => setGoal(String(value) === ANY ? null : String(value))} className="w-44" />
                <Select aria-label="Ad type" size="sm" options={typeOptions} value={archetypeNo == null ? ANY : String(archetypeNo)} disabled={!live} onValueChange={(value) => setArchetypeNo(String(value) === ANY ? null : Number(value))} className="w-52" />
                {live ? <Button type="button" size="sm" preset="filled" variant="primary" data-generate-library onClick={generateFromLibrary}>Generate 4 variants</Button> : null}
              </div>
            );
          }
          if (item.role === "hooks") {
            return (
              <div key={item.id} className="flex flex-wrap gap-ws-3" data-hooks>
                {item.ideas.map((idea) => (
                  <Chip key={idea.id} size="sm" variant="secondary" style="border" disabled={busy}>
                    <Chip.Action data-hook={idea.id} onClick={() => {
                      pushChat({ id: `u-${idea.id}`, role: "user", text: idea.hook });
                      void generate({ hook: idea as HookIdea, note: "Using that hook." });
                    }}>
                      <Chip.Label>{idea.hook}</Chip.Label>
                    </Chip.Action>
                  </Chip>
                ))}
              </div>
            );
          }
          if (item.role === "user") {
            return (
              <div key={item.id} data-role="user" className="flex justify-end">
                <p className="max-w-[80%] rounded-ws-container-md rounded-br-ws-control-sm bg-ws-static-alpha-strong px-ws-9 py-ws-6 typography-body-md whitespace-pre-wrap text-ws-static-strong">{item.text}</p>
              </div>
            );
          }
          return (
            <p
              key={item.id}
              data-role={item.role}
              className={item.role === "status"
                  ? "typography-caption-md text-ws-static-subtle"
                  : "mr-ws-12 typography-body-sm text-ws-static-base"}
            >{item.text}</p>
          );
        })}
      </div>
    </>
  );

  const slot = reference ? (
    <div data-reference-pin={reference.id} role="img" aria-label={`Reference: ${reference.company} ad`} className="relative h-full w-[88px] shrink-0 overflow-hidden rounded-ws-control-md bg-ws-static-container">
      {reference.thumb ? <img src={reference.thumb} alt="" className="size-full object-cover" /> : <span className="grid size-full place-items-center typography-title-sm text-ws-static-strong">{reference.company.slice(0, 1)}</span>}
      <IconButton type="button" icon={RemoveIcon} aria-label={`Remove ${reference.company} reference`} size="xs" preset="filled" variant="secondary" className="absolute top-ws-3 right-ws-3" onClick={clearReference} />
    </div>
  ) : (
    <div
      data-reference-slot
      title="Open an ad in the library and choose Create similar"
      className="grid h-full w-[88px] shrink-0 place-items-center rounded-ws-control-md border border-dashed border-ws-static-base p-ws-3 text-center text-ws-static-subtle"
    >
      <span className="flex flex-col items-center gap-ws-3">
        <Hi icon={ImageAdd01Icon} size={20} />
        <span className="typography-caption-sm">Add an ad</span>
      </span>
    </div>
  );

  const composer = grown ? (
    <form
      className="flex shrink-0 gap-ws-7 p-ws-7"
      style={{ height: BOX_H }}
      onSubmit={(event) => { event.preventDefault(); void submit(); }}
    >
      {slot}
      <div className="flex min-w-0 flex-1 flex-col gap-ws-5">
        <Textarea
          ref={field}
          aria-label="Prompt"
          value={draft}
          rows={2}
          resize="none"
          size="md"
          placeholder={reference ? `Make it like the ${reference.company} ad. Add a note, or just press Generate.` : open ? "Reply, or say make it bolder" : "Describe the ad you want, or add one from the library"}
          className="composer-bare min-h-0 flex-1"
          contentClassName="px-ws-3"
          onChange={(event) => setDraft(event.target.value)}
          onFocus={() => { setFocused(true); if (items.length) setOpen(true); }}
          onBlur={() => setFocused(false)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
        />
        <div className="flex items-center justify-between gap-ws-5">
          <div data-settings className="flex min-w-0 items-center gap-ws-1">
            <ComposerSelect label="Ad type" placeholder="Type" options={barTypeOptions} value={archetypeNo == null ? "" : String(archetypeNo)} onChange={(value) => setArchetypeNo(value === ANY || !value ? null : Number(value))} className="max-w-[11rem]" />
            <ComposerSelect label="Goal" placeholder="Goal" options={barGoalOptions} value={goal ?? ""} onChange={(value) => setGoal(value === ANY || !value ? null : value)} className="max-w-[10rem]" />
            <ComposerSelect label="Format" options={formatOptions} value={formatChoice} onChange={setFormatChoice} className="shrink-0" />
          </div>
          <Button type="submit" size="sm" preset="filled" variant="primary" disabled={busy || (!draft.trim() && !reference)}>
            {busy ? "Generating" : "Generate"}
          </Button>
        </div>
      </div>
    </form>
  ) : (
    <form className="flex h-full items-center gap-ws-5 pl-ws-9" style={{ paddingRight: PILL_PAD }} onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <TextInput
        aria-label="Prompt"
        preset="ghost"
        size="sm"
        value=""
        readOnly
        placeholder="Describe an ad to generate..."
        className="composer-bare min-w-0 flex-1"
        onFocus={() => { setFocused(true); if (items.length) setOpen(true); requestAnimationFrame(() => field.current?.focus()); }}
      />
      <Button
        type="button"
        size="sm"
        preset="filled"
        variant="primary"
        style={{ height: `calc(100% - ${PILL_PAD * 2}px)`, borderRadius: PILL_RADIUS - PILL_PAD - PILL_EDGE }}
        onClick={() => { setFocused(true); requestAnimationFrame(() => field.current?.focus()); }}
      >Generate</Button>
    </form>
  );

  const width = grown ? BOX_W : PILL_W;
  const boxHeight = open ? height : grown ? BOX_H : PILL_H;
  const radius = grown ? OPEN_RADIUS : PILL_RADIUS;

  return (
    <>
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[60vh]"
        style={{ background: "linear-gradient(to top, var(--ws-static-fill-background) 18%, color-mix(in srgb, var(--ws-static-fill-background) 72%, transparent) 52%, transparent)" }}
        initial={false}
        animate={{ opacity: faded ? 1 : 0 }}
        transition={reduce ? { duration: 0 } : { duration: 0.25 }}
      />
      <motion.div
        ref={box}
        data-chat={open ? "open" : "closed"}
        data-composer={grown ? "box" : "pill"}
        onPointerEnter={() => setHovered(true)}
        onPointerDown={() => setPinned(true)}
        onPointerLeave={() => setHovered(false)}
        className="fixed inset-x-0 bottom-5 z-30 mx-auto shadow-[0_18px_48px_-12px_rgba(0,0,0,0.55)]"
        initial={false}
        animate={{ height: boxHeight, width, borderRadius: radius }}
        transition={reduce ? { duration: 0 } : spring}
        style={{ maxWidth: "calc(100vw - 24px)", ["--prompt-r" as string]: `${radius}px` }}
      >
        <BorderBeam
          size="md"
          colorVariant="colorful"
          theme="dark"
          strength={1}
          brightness={1.9}
          saturation={1.5}
          glowSize={1.4}
          active
          borderRadius={radius}
          className="h-full w-full"
          css={`
            [data-beam="{id}"],
            [data-beam="{id}"]::before,
            [data-beam="{id}"]::after,
            [data-beam="{id}"] [data-beam-bloom] {
              border-radius: var(--prompt-r) !important;
            }
          `}
        >
          <div className="dark h-full w-full overflow-hidden border border-white/20 bg-[rgba(18,18,18,0.94)] text-ws-static-strong backdrop-blur-md" style={{ borderRadius: "var(--prompt-r)" }}>
            <div className="flex h-full flex-col">
              {open ? thread : null}
              {composer}
            </div>
          </div>
        </BorderBeam>
      </motion.div>
      <OnboardingKit open={onboarding} savedKit={savedKit} onClose={() => {
        if (!readKit()) localStorage.setItem("brandkin.onboarding.status", "skipped");
        setOnboarding(false);
      }} onSaved={() => {
        setSavedKit(readKit());
        setOnboarding(false);
        const pending = pendingSimilar.current;
        if (!pending) return;
        pendingSimilar.current = null;
        void runSimilar(pending.request, { ask: pending.ask, quiet: true });
      }} />
      {editing ? <VariantEditor id={editing} busy={busy} onMore={(variant) => {
        window.dispatchEvent(new CustomEvent("brandkin-generate", { detail: { hook: { id: "more", hook: variant.headline, archetypeNo: variant.archetypeNo, archetype: variant.archetype, example: null }, note: "Making four more like this one." } }));
        setEditing(null);
      }} /> : null}
    </>
  );
}
