"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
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
import { needsQuestion, readFollowUp } from "@/lib/generate/intent";
import { readTightness, type AdStructure } from "@/lib/generate/structure";
import { panelCredit } from "@/lib/generate/types";
import type { BrandKit, GeneratedVariant, HookIdea, ProviderStatus } from "@/lib/generate/types";
import { AD_FORMATS } from "@/lib/generate/types";
import { ARCHETYPE_FULL, valueLabel } from "@/lib/taxonomy";

const spring = { type: "spring" as const, visualDuration: 0.35, bounce: 0.08 };
/** 48px collapsed bar. Radius is half the height, so the pill is fully round. */
const PILL_H = 112;
const PILL_RADIUS = 18;
const OPEN_RADIUS = 18;

export function openSimilarPrompt(ad: {
  id: string;
  company: string;
  hook: string | null;
  format: string;
  archetypeNo: number | null;
  hookType: string | null;
  layout: string | null;
}) {
  const name = ad.archetypeNo ? ARCHETYPE_FULL[ad.archetypeNo] ?? "ad" : "ad";
  const hook = ad.hook?.trim();
  const text = hook
    ? `Create an ad like ${ad.company}'s "${hook}" (${name}) for my brand`
    : `Create an ad like ${ad.company}'s ${valueLabel("format", ad.format)} (${name}) for my brand`;
  const reference: Reference = { id: ad.id, company: ad.company, hook: ad.hook, archetypeNo: ad.archetypeNo, hookType: ad.hookType, layout: ad.layout };
  window.dispatchEvent(new CustomEvent("brandkin-prompt", { detail: { text, reference } }));
}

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

export function openGenerateSimilar(ad: {
  id: string;
  company: string;
  storageKey: string | null;
  archetypeNo: number | null;
  hookType: string | null;
  layout: string | null;
  visualElements: string | null;
  visualDescription: string | null;
}) {
  const detail: SimilarRequest = {
    id: ad.id,
    company: ad.company,
    thumb: ad.storageKey ? `/api/media/${encodeURIComponent(ad.storageKey)}` : "",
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

/** Bottom composer. A submitted prompt grows this bar into the chat. */
export function GeneratePrompt() {
  const reduce = useReducedMotion();
  const items = useChatItems();
  const editing = useEditingId();
  const onboarding = useOnboardingOpen();
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(480);
  const [busy, setBusy] = useState(false);
  const [formatId, setFormatId] = useState("meta-1-1");
  const [providers, setProviders] = useState<ProviderStatus>({ copy: "mock", image: "mock", critic: "mock", missing: [] });
  const [reference, setReference] = useState<SimilarRequest | null>(null);
  const [savedKit, setSavedKit] = useState<BrandKit | null>(null);
  const briefRef = useRef("");
  const hookRef = useRef<HookIdea | null>(null);
  const referenceRef = useRef<SimilarRequest | null>(null);
  const pendingSimilar = useRef<SimilarRequest | null>(null);
  const runSimilarRef = useRef<(request: SimilarRequest, tightness?: "closer" | "looser", options?: { quiet?: boolean }) => Promise<void>>(async () => undefined);
  const waitingRef = useRef<"question" | "hooks" | "done">("question");
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    hydrateStudio();
    setSavedKit(readKit());
    const pinned = [...chatItems()].reverse().find((item) => item.role === "reference");
    if (pinned && pinned.role === "reference") {
      setReference({
        id: pinned.adId,
        company: pinned.company,
        thumb: pinned.thumb,
        archetypeNo: null,
        archetype: pinned.label,
        hookType: null,
        layout: null,
        visualElements: null,
        visualDescription: null,
      });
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

  useEffect(() => {
    function onPrompt(event: Event) {
      const detail = (event as CustomEvent<{ text?: string; reference?: Reference }>).detail;
      if (!detail?.text) return;
      setDraft(detail.text);
      setOpen(true);
    }
    function onGenerate(event: Event) {
      const detail = (event as CustomEvent<{ hook: HookIdea; direction?: string; note: string }>).detail;
      if (!detail?.hook) return;
      void generate(detail.hook, detail.direction, detail.note);
    }
    window.addEventListener("brandkin-prompt", onPrompt);
    window.addEventListener("brandkin-generate", onGenerate);
    return () => {
      window.removeEventListener("brandkin-prompt", onPrompt);
      window.removeEventListener("brandkin-generate", onGenerate);
    };
  }, [formatId, providers.copy]);

  useEffect(() => {
    function onSimilar(event: Event) {
      const detail = (event as CustomEvent<SimilarRequest>).detail;
      if (!detail?.id) return;
      void runSimilarRef.current(detail);
    }
    window.addEventListener("brandkin-similar", onSimilar);
    return () => window.removeEventListener("brandkin-similar", onSimilar);
  }, []);

  async function showHooks(brief: string, kit: BrandKit) {
    pushChat({ id: `s-${Date.now()}`, role: "status", text: "Looking for hooks." });
    const response = await fetch("/api/generate/hooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brief, kit }),
    });
    const payload = await response.json() as { ideas?: HookIdea[]; provider?: string; error?: string };
    if (!response.ok) throw new Error(payload.error || "Could not suggest hooks.");
    setProviders((current) => ({ ...current, copy: payload.provider === "anthropic" ? "anthropic" : "mock" }));
    pushChat({ id: `h-${Date.now()}`, role: "hooks", ideas: payload.ideas ?? [] });
    waitingRef.current = "done";
  }

  async function generate(hook: HookIdea, direction?: string, note?: string, structure?: AdStructure) {
    const kit = readKit();
    if (!kit) {
      setOnboarding(true);
      return;
    }
    hookRef.current = hook;
    waitingRef.current = "done";
    setBusy(true);
    setOpen(true);
    if (note) pushChat({ id: `a-${Date.now()}`, role: "assistant", text: note });
    const credit = panelCredit("results", { copy: providers.copy, image: providers.image });
    pushChat({ id: `s-${Date.now()}`, role: "status", text: `Generating 4 variants. ${credit}.` });
    const format = AD_FORMATS.find((item) => item.id === formatId) ?? AD_FORMATS[0];
    const ids = beginRun(4, { width: format.width, height: format.height });
    const seen = ["", "", "", ""];
    try {
      const response = await fetch("/api/generate/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief: briefRef.current || hook.hook, kit, hook, formatId, direction, structure }),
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
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        while (queue.length) {
          const event = queue.shift();
          if (!event || !ids[event.index]) continue;
          applyBuild(ids[event.index], event);
          if (seen[event.index] !== event.status) {
            seen[event.index] = event.status;
            pushChat({ id: `b-${ids[event.index]}-${event.phase}`, role: "status", text: `Card ${event.index + 1} · ${event.status}` });
          }
          if (!reduce && queue.length) await new Promise((resolve) => setTimeout(resolve, event.phase === "headline" ? 36 : 180));
        }
        playing = false;
      };
      await readLines(response, (line) => {
        const event = JSON.parse(line) as BuildEvent & { error?: string; quota?: unknown };
        if (event.error) throw new Error(event.error);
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

  async function runSimilar(request: SimilarRequest, tightness?: "closer" | "looser", options?: { quiet?: boolean }) {
    setOpen(true);
    setReference(request);
    referenceRef.current = request;
    if (!options?.quiet && !tightness) {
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
      pendingSimilar.current = request;
      setOnboarding(true);
      pushChat({ id: `a-${Date.now()}`, role: "assistant", text: "I need a brand kit first. I'll generate four variants in that kit as soon as you save it." });
      return;
    }
    pendingSimilar.current = null;
    const structure: AdStructure = {
      adId: request.id,
      archetypeNo: request.archetypeNo,
      layout: request.layout,
      hookType: request.hookType,
      visualElements: request.visualElements,
      visualDescription: request.visualDescription,
      tightness: tightness || "match",
    };
    const hook: HookIdea = {
      id: "similar",
      hook: request.hookType || "direct",
      archetypeNo: request.archetypeNo ?? 1,
      archetype: request.archetype,
      example: null,
    };
    briefRef.current = "Structure from the reference. Fresh copy in the brand kit.";
    const note = tightness === "closer" ? "Staying closer to that layout." : tightness === "looser" ? "Loosening the composition." : "Four variants in your brand, using that structure.";
    await generate(hook, undefined, note, structure);
  }
  runSimilarRef.current = runSimilar;

  async function submit() {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    setOpen(true);
    pushChat({ id: `u-${Date.now()}`, role: "user", text });
    const tightness = referenceRef.current ? readTightness(text) : null;
    if (tightness && referenceRef.current) {
      await runSimilar(referenceRef.current, tightness);
      return;
    }
    const kit = readKit();
    if (!kit) {
      briefRef.current = text;
      setOnboarding(true);
      pushChat({ id: `a-${Date.now()}`, role: "assistant", text: "I need a brand kit before I can write. Paste the website in the window that just opened." });
      return;
    }
    try {
      if (waitingRef.current === "done") {
        if (readyVariants().length) {
          const intent = readFollowUp(text);
          const previous = hookRef.current;
          if (intent.kind === "like" && previous) {
            const match = readyVariants()[intent.index - 1];
            await generate({ ...previous, hook: match?.headline || previous.hook }, undefined, `Making four more like variant ${intent.index}.`);
            return;
          }
          if (intent.kind === "stat" && previous) {
            await generate({ ...previous, hook: "The number customers repeat", archetypeNo: 3, archetype: ARCHETYPE_FULL[3] ?? "Number" }, "stat", "Trying a stat hook.");
            return;
          }
          if (intent.kind === "bolder" && previous) {
            await generate(previous, "bolder", "Making the next set bolder.");
            return;
          }
        }
        briefRef.current = `${briefRef.current} ${text}`.trim();
        await showHooks(briefRef.current, kit);
        return;
      }
      if (waitingRef.current === "question") {
        briefRef.current = briefRef.current ? `${briefRef.current} ${text}` : text;
        if (needsQuestion(text) && !briefRef.current.includes("?")) {
          const response = await fetch("/api/generate/hooks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ brief: text, kit, mode: "clarify" }),
          });
          const payload = await response.json() as { question?: string; provider?: string };
          pushChat({ id: `q-${Date.now()}`, role: "assistant", text: payload.question || "Who is this for, and what should they do next?" });
          if (payload.provider === "mock") pushChat({ id: `m-${Date.now()}`, role: "status", text: "Mock copy. The question is a stand-in until ANTHROPIC_API_KEY is set." });
          waitingRef.current = "hooks";
          return;
        }
      }
      if (!briefRef.current) briefRef.current = text;
      else if (waitingRef.current === "hooks") briefRef.current = `${briefRef.current} ${text}`.trim();
      await showHooks(briefRef.current, kit);
    } catch (caught) {
      pushChat({ id: `e-${Date.now()}`, role: "assistant", text: caught instanceof Error ? caught.message : "Something went wrong." });
    }
  }

  const credit = panelCredit(open ? "hooks" : "kit", providers);
  const shell = (
    <div className="flex h-full flex-col">
      {open ? (
        <>
          <div
            className="flex h-8 shrink-0 cursor-ns-resize items-center justify-between px-4 text-[11px] tracking-[0.14em] text-[#737373] uppercase"
            onPointerDown={(event) => {
              const start = event.clientY;
              const initial = height;
              function move(next: PointerEvent) {
                setHeight(Math.min(window.innerHeight * 0.74, Math.max(300, initial + start - next.clientY)));
              }
              function up() {
                window.removeEventListener("pointermove", move);
                window.removeEventListener("pointerup", up);
              }
              window.addEventListener("pointermove", move);
              window.addEventListener("pointerup", up);
            }}
          >
            <span>Chat{credit ? ` · ${credit}` : ""}</span>
            <span className="flex items-center gap-3">
              <button type="button" className="underline" onClick={() => setOnboarding(true)}>Brand kit</button>
              <button type="button" className="underline" onClick={() => setOpen(false)}>Collapse</button>
            </span>
          </div>
          {reference ? (
            <div data-reference={reference.id} data-reference-pin={reference.id} className="mx-4 mb-2 flex items-center gap-2 rounded-xl bg-[#f5f5f5] p-2">
              {reference.thumb ? <img src={reference.thumb} alt="" className="h-12 w-12 rounded-md object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-md bg-white/15 text-xs">{reference.company.slice(0, 1)}</span>}
              <div className="min-w-0">
                <p className="text-[11px] tracking-wide text-[#737373] uppercase">Reference · {reference.company}</p>
                <p className="truncate text-sm">{[reference.archetype, reference.hookType, reference.layout].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
          ) : null}
          <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-auto px-4 pb-2">
            {items.map((item) => item.role === "reference" ? null : item.role === "hooks" ? (
              <div key={item.id} className="flex flex-wrap gap-2" data-hooks>
                {item.ideas.map((idea) => (
                  <button key={idea.id} type="button" disabled={busy} data-hook={idea.id} className="max-w-xs rounded-2xl border border-[#ebebeb] bg-[#f5f5f5] px-3 py-2 text-left text-sm disabled:opacity-50" onClick={() => {
                    const hook = idea as HookIdea;
                    pushChat({ id: `u-${idea.id}`, role: "user", text: idea.hook });
                    void generate(hook, undefined, "Using that hook.");
                  }}>
                    <span className="block font-medium">{idea.hook}</span>
                    <span className="mt-1 block text-xs text-[#737373]">{idea.archetype}{idea.example ? ` · like ${idea.example.company}: ${idea.example.hook}` : ""}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p key={item.id} data-role={item.role} className={item.role === "user" ? "ml-8 rounded-2xl bg-[#f5f5f5] px-3 py-2 text-sm" : item.role === "status" ? "text-xs text-[#737373]" : "mr-6 text-sm"}>{item.text}</p>
            ))}
          </div>
          <div className="flex gap-1 overflow-auto px-4 pb-2">
            {AD_FORMATS.map((item) => (
              <button key={item.id} type="button" data-on={formatId === item.id} className="h-7 shrink-0 rounded-full border border-[#e5e5e5] px-2 text-[11px] text-[#525252] data-[on=true]:bg-[#0a0a0a] data-[on=true]:text-white" onClick={() => setFormatId(item.id)}>{item.platform} {item.label}</button>
            ))}
          </div>
        </>
      ) : null}
      <form
        className={open ? "flex items-center gap-2 px-3 pt-1 pb-2" : "flex h-full flex-col px-[18px] pt-4 pb-3"}
        onSubmit={(event) => { event.preventDefault(); void submit(); }}
      >
        <input
          aria-label="Prompt"
          value={draft}
          placeholder={reference ? "Closer to the reference, or looser" : open ? "Reply, or say make it bolder" : "Describe an ad to generate..."}
          className="h-9 min-w-0 flex-1 bg-transparent text-[15px] text-[#0a0a0a] outline-none placeholder:text-[#a3a3a3]"
          onChange={(event) => setDraft(event.target.value)}
          onFocus={() => { if (items.length) setOpen(true); }}
        />
        <div className={open ? "contents" : "flex items-center gap-2"}>
          {savedKit && !open ? (
            <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-[#f5f5f5] px-2.5 text-[12.5px] font-medium">
              {(savedKit.colors ?? []).slice(0, 2).map((color) => <i key={`${color.role}-${color.hex}`} className="size-3 rounded" style={{ background: color.hex, boxShadow: "inset 0 0 0 1px #0000001f" }} />)}
              {savedKit.name} kit
            </span>
          ) : null}
          {!open ? <span className="flex-1" /> : null}
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1.5 bg-[#0a0a0a] px-4 text-[13px] font-medium text-white"
            style={{ height: open ? 32 : 38, borderRadius: 999 }}
          >{open ? "Send" : <><Sparkles className="size-3.5" aria-hidden />Generate</>}</button>
        </div>
      </form>
    </div>
  );

  return (
    <>
      <motion.div
        data-chat={open ? "open" : "closed"}
        className="fixed inset-x-0 bottom-5 z-30 mx-auto text-[#0a0a0a]"
        initial={false}
        animate={{ height: open ? height : PILL_H, width: open ? 720 : 720, borderRadius: open ? OPEN_RADIUS : PILL_RADIUS }}
        transition={reduce ? { duration: 0 } : spring}
        style={{ maxWidth: "calc(100vw - 24px)", ["--prompt-r" as string]: `${open ? OPEN_RADIUS : PILL_RADIUS}px` }}
      >
        <div className="h-full w-full overflow-hidden bg-white shadow-[0_0_0_1px_#e5e5e5,0_8px_28px_#0a0a0a14,0_1px_3px_#0a0a0a0d]" style={{ borderRadius: "var(--prompt-r)" }}>
          {shell}
        </div>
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
        void runSimilar(pending, undefined, { quiet: true });
      }} />
      {editing ? <VariantEditor id={editing} busy={busy} onMore={(variant) => {
        window.dispatchEvent(new CustomEvent("brandkin-generate", { detail: { hook: { id: "more", hook: variant.headline, archetypeNo: variant.archetypeNo, archetype: variant.archetype, example: null }, note: "Making four more like this one." } }));
        setEditing(null);
      }} /> : null}
    </>
  );
}
