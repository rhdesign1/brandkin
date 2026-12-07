"use client";

import { useEffect, useRef, useState } from "react";
import { BorderBeam } from "border-beam";
import { Plus } from "lucide-react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { GeneratePanels } from "@/components/generate-panels";
import type { Reference } from "@/components/references";
import type { BrandKit, GeneratedVariant, HookIdea, ProviderStatus } from "@/lib/generate/types";
import { AD_FORMATS } from "@/lib/generate/types";
import { archetypeHtml } from "@/lib/generate/templates";
import { ARCHETYPE_FULL, valueLabel } from "@/lib/taxonomy";

const spring = { type: "spring" as const, visualDuration: 0.3, bounce: 0.1 };
const CARD_W = 376;
const IDLE_H = 48;
const OPEN_H = 148;
/** Half the idle height. On a 48px bar this is a capsule, the same shape as 9999px. */
const IDLE_RADIUS = IDLE_H / 2;
const OPEN_RADIUS = 20;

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
  const reference: Reference = {
    id: ad.id,
    company: ad.company,
    hook: ad.hook,
    archetypeNo: ad.archetypeNo,
    hookType: ad.hookType,
    layout: ad.layout,
  };
  window.dispatchEvent(new CustomEvent("brandkin-prompt", { detail: { text, reference } }));
}

export function openUseForBrand(ad: {
  id: string;
  company: string;
  hook: string | null;
  format: string;
  archetypeNo: number | null;
  hookType: string | null;
  layout: string | null;
}) {
  const hook = ad.hook?.trim();
  const text = hook
    ? `Make an ad for my brand using ${ad.company}'s "${hook}" as the reference`
    : `Make an ad for my brand using ${ad.company}'s ${valueLabel("format", ad.format)} as the reference`;
  const reference: Reference = {
    id: ad.id,
    company: ad.company,
    hook: ad.hook,
    archetypeNo: ad.archetypeNo,
    hookType: ad.hookType,
    layout: ad.layout,
  };
  window.dispatchEvent(new CustomEvent("brandkin-prompt", { detail: { text, reference, useForBrand: true } }));
}

function useCardWidth(): number {
  const [width, setWidth] = useState(CARD_W);
  useEffect(() => {
    const read = () => setWidth(Math.min(CARD_W, window.innerWidth - 24));
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return width;
}

/** Bottom composer. Generation stays in this bar: kit, hooks, then a variant grid. */
export function GeneratePrompt() {
  const width = useCardWidth();
  const shell = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const valueRef = useRef("");
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [settled, setSettled] = useState(true);
  const [attached, setAttached] = useState<Reference | null>(null);
  const [references, setReferences] = useState<Reference[]>([]);
  const [stage, setStage] = useState<"kit" | "options" | "hooks" | "results" | "editor" | null>(null);
  const [kit, setKit] = useState<BrandKit | null>(null);
  const [website, setWebsite] = useState("");
  const [figma, setFigma] = useState("");
  const [platform, setPlatform] = useState<"Meta" | "LinkedIn">("Meta");
  const [formatId, setFormatId] = useState("meta-1-1");
  const [ideas, setIdeas] = useState<HookIdea[]>([]);
  const [variants, setVariants] = useState<GeneratedVariant[]>([]);
  const [editing, setEditing] = useState<GeneratedVariant | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [providers, setProviders] = useState<ProviderStatus>({ copy: "mock", image: "mock", critic: "mock", missing: [] });
  const progress = useMotionValue(0);
  const height = useTransform(progress, [0, 1], [IDLE_H, OPEN_H]);
  const radius = useTransform(progress, [0, 1], [IDLE_RADIUS, OPEN_RADIUS]);
  const radiusCss = useTransform(radius, (next) => `${next}px`);

  function setText(next: string) {
    valueRef.current = next;
    setValue(next);
  }

  function readKit(): BrandKit | null {
    try {
      const parsed = JSON.parse(localStorage.getItem("brandkin.kit") || "null") as BrandKit | null;
      return parsed?.name ? parsed : null;
    } catch {
      return null;
    }
  }

  function submit() {
    void begin();
  }

  async function begin(override?: BrandKit | null) {
    const brief = valueRef.current.trim();
    if (!brief) {
      setExpanded(true);
      return;
    }
    setError(null);
    const saved = readKit();
    const current = override ?? kit ?? saved;
    if (!current) {
      setStage("kit");
      setExpanded(true);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/generate/hooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief, kit: current }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not suggest hooks.");
      setIdeas(payload.ideas ?? []);
      setProviders((current) => ({ ...current, copy: payload.provider === "anthropic" ? "anthropic" : "mock" }));
      setStage("hooks");
      setExpanded(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not suggest hooks.");
      setStage("hooks");
    } finally {
      setBusy(false);
    }
  }

  async function scrape() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/generate/kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ website, figmaUrl: figma || null }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not read the site.");
      setKit(payload.kit);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read the site.");
    } finally {
      setBusy(false);
    }
  }

  function confirmKit() {
    if (!kit) return;
    const next = { ...kit, figmaUrl: figma.trim() || kit.figmaUrl };
    setKit(next);
    localStorage.setItem("brandkin.kit", JSON.stringify(next));
    void fetch("/api/generate/kit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kit: next }),
    }).catch(() => undefined);
    void begin(next);
  }

  async function generate(idea: HookIdea) {
    const current = kit ?? readKit();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief: valueRef.current, kit: current, hook: idea, formatId }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not generate.");
      setVariants(payload.variants ?? []);
      const first = (payload.variants ?? [])[0] as GeneratedVariant | undefined;
      if (first) {
        setProviders((current) => ({
          ...current,
          copy: first.providers.copy === "anthropic" ? "anthropic" : "mock",
          image: (payload.variants as GeneratedVariant[]).some((item) => item.providers.image === "higgsfield") ? "higgsfield" : current.image,
        }));
      }
      setStage("results");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not generate.");
    } finally {
      setBusy(false);
    }
  }

  function setExpanded(next: boolean) {
    if (next === open) return;
    shell.current?.setAttribute("data-morphing", "");
    setSettled(false);
    setOpen(next);
  }

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alive = true;
    const controls = animate(progress, open ? 1 : 0, {
      ...(reduce ? { duration: 0 } : spring),
      onComplete: () => {
        if (!alive) return;
        shell.current?.removeAttribute("data-morphing");
        setSettled(true);
      },
    });
    return () => {
      alive = false;
      controls.stop();
    };
  }, [open, progress]);

  useEffect(() => {
    if (open && settled) field.current?.focus();
  }, [open, settled]);

  useEffect(() => {
    shell.current?.style.setProperty("--prompt-r", radiusCss.get());
    return radiusCss.on("change", (next) => {
      shell.current?.style.setProperty("--prompt-r", next);
    });
  }, [radiusCss]);

  useEffect(() => {
    function onPrompt(event: Event) {
      const detail = (event as CustomEvent<{ text?: string; reference?: Reference }>).detail;
      if (!detail?.text) return;
      setText(detail.text);
      setAttached(detail.reference ?? null);
      if (detail.reference) setReferences((current) => [detail.reference!, ...current.filter((item) => item.id !== detail.reference?.id)].slice(0, 6));
      setSettled(false);
      setOpen(true);
      if (detail.reference) {
        try {
          const current = JSON.parse(localStorage.getItem("brandkin.references") || "[]") as Reference[];
          const next = [detail.reference, ...(Array.isArray(current) ? current : []).filter((item) => item.id !== detail.reference?.id)].slice(0, 12);
          localStorage.setItem("brandkin.references", JSON.stringify(next));
          window.dispatchEvent(new Event("brandkin-refs"));
        } catch {
          // A private-mode storage failure still opens the prompt.
        }
      }
    }
    window.addEventListener("brandkin-prompt", onPrompt);
    return () => window.removeEventListener("brandkin-prompt", onPrompt);
  }, []);

  useEffect(() => {
    const saved = readKit();
    if (saved) setKit(saved);
    void fetch("/api/generate/status").then(async (response) => {
      if (!response.ok) return;
      const payload = await response.json() as { providers?: ProviderStatus; kit?: BrandKit | null };
      if (payload.providers) setProviders(payload.providers);
      if (payload.kit?.name && !readKit()) {
        setKit(payload.kit);
        localStorage.setItem("brandkin.kit", JSON.stringify(payload.kit));
      }
    }).catch(() => undefined);
  }, []);

  const content = (
    <div
      className="prompt-body h-full w-full"
      style={{ opacity: settled ? 1 : 0, transition: "opacity 160ms ease" }}
      aria-hidden={!settled}
    >
      {open ? (
        <div className="flex h-full flex-col" style={{ padding: "15px 16px 16px 14px" }}>
          <textarea
            ref={field}
            id="generate-prompt"
            aria-label="Prompt"
            value={value}
            rows={1}
            placeholder="Describe an ad to generate..."
            className="mt-0.5 min-h-0 w-full flex-1 resize-none overflow-y-hidden bg-transparent text-sm leading-4 text-[#d8d8d8] outline-none [scrollbar-width:none] placeholder:text-[#d8d8d8]/45 [&::-webkit-scrollbar]:hidden"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <div className="flex h-9 items-center justify-between gap-2">
            <button type="button" aria-label="Add a reference" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.06] text-white" onClick={() => { setStage((current) => current === "options" ? null : "options"); setExpanded(true); }}>
              <Plus className="size-4" />
            </button>
            {attached ? <span className="min-w-0 flex-1 truncate text-[12px] text-[#d8d8d8]/80">{attached.company}</span> : <span className="flex-1" />}
            <button type="submit" className="h-9 rounded-full bg-white/[0.06] px-4 text-[13px] leading-[14px] font-medium text-[#efefef]">
              Generate
            </button>
          </div>
        </div>
      ) : (
        <div className="flex h-full items-center gap-2" style={{ padding: "0 8px 0 16px" }}>
          <input
            aria-label="Prompt"
            value={value}
            placeholder="Describe an ad to generate..."
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[#d8d8d8] outline-none placeholder:text-[#d8d8d8]/50"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submit();
              }
            }}
          />
          <button type="submit" className="h-8 shrink-0 rounded-full border-0 bg-white/[0.06] px-4 text-[13px] font-medium text-[#efefef] shadow-none outline-none">
            Generate
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex flex-col items-center gap-2 px-3">
      <GeneratePanels
        stage={stage}
        busy={busy}
        error={error}
        providers={providers}
        kit={kit}
        website={website}
        figma={figma}
        platform={platform}
        formatId={formatId}
        references={references.length ? references : attached ? [attached] : []}
        ideas={ideas}
        variants={variants}
        editing={editing}
        onWebsite={setWebsite}
        onFigma={setFigma}
        onScrape={() => void scrape()}
        onConfirmKit={confirmKit}
        onKitChange={(patch) => setKit((current) => current ? { ...current, ...patch } : current)}
        onPlatform={(value) => {
          setPlatform(value);
          setFormatId(AD_FORMATS.find((item) => item.platform === value)?.id ?? "meta-1-1");
        }}
        onFormat={setFormatId}
        onUpload={(file) => {
          if (file.size > 2_000_000) {
            setError("Upload something under 2MB.");
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            setReferences((current) => [{ id: `upload-${Date.now()}`, company: file.name, hook: "Uploaded asset", archetypeNo: null, hookType: null, layout: null }, ...current].slice(0, 6));
            if (typeof reader.result === "string" && kit) setKit({ ...kit, screenshots: [reader.result, ...kit.screenshots].slice(0, 4) });
          };
          reader.readAsDataURL(file);
        }}
        onEditKit={() => setStage("kit")}
        onPickHook={(idea) => void generate(idea)}
        onOpen={(variant) => { setEditing(variant); setStage("editor"); }}
        onEdit={(patch) => setEditing((current) => current ? { ...current, ...patch } : current)}
        onMore={() => {
          if (!editing) return;
          void generate({
            id: "more",
            hook: editing.headline,
            archetypeNo: editing.archetypeNo,
            archetype: editing.archetype,
            example: null,
          });
        }}
        onRegenerateCopy={() => {
          if (!editing) return;
          setBusy(true);
          void fetch("/api/generate/copy", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ headline: editing.headline, body: editing.body, cta: editing.cta, kit }),
          }).then(async (response) => {
            const payload = await response.json() as { headline?: string; body?: string; cta?: string };
            if (response.ok && payload.headline) {
              setEditing((current) => current ? { ...current, headline: payload.headline!, body: payload.body || current.body, cta: payload.cta || current.cta } : current);
            }
          }).finally(() => setBusy(false));
        }}
        onPng={() => { if (editing) downloadPng(editing); }}
        onHtml={() => { if (editing) downloadHtml(editing); }}
        onClose={() => setStage(null)}
      />
      <motion.div
        ref={shell}
        className="pointer-events-auto shadow-[0_18px_48px_-12px_rgba(0,0,0,0.55)]"
        initial={false}
        style={{ width, height, borderRadius: radius, overflow: "hidden", ["--prompt-r" as string]: `${IDLE_RADIUS}px` }}
        onFocus={() => setExpanded(true)}
        onBlur={(event) => {
          const next = event.relatedTarget;
          if (next instanceof Node && shell.current?.contains(next)) return;
          window.setTimeout(() => {
            if (shell.current?.contains(document.activeElement)) return;
            if (!valueRef.current.trim()) setExpanded(false);
          }, 0);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            field.current?.blur();
            setExpanded(false);
          }
        }}
      >
        <BorderBeam
          size="md"
          colorVariant="colorful"
          theme="dark"
          strength={open ? 0.9 : 0.6}
          active
          borderRadius={OPEN_RADIUS}
          className="h-full w-full"
          style={{ display: "block", width: "100%", height: "100%" }}
          css={`
            [data-beam="{id}"],
            [data-beam="{id}"]::before,
            [data-beam="{id}"]::after,
            [data-beam="{id}"] [data-beam-bloom] {
              border-radius: var(--prompt-r) !important;
              clip-path: inset(0 round var(--prompt-r)) !important;
            }
            [data-beam="{id}"] {
              display: block;
              width: 100%;
              height: 100%;
              box-sizing: border-box;
              overflow: clip;
            }
            [data-beam="{id}"] [data-beam-bloom] {
              position: absolute;
              inset: 0;
            }
          `}
        >
          <form
            className="h-full w-full border border-white/25 bg-[rgba(18,18,18,0.94)] text-white shadow-none backdrop-blur-md [color-scheme:dark]"
            style={{ borderRadius: "var(--prompt-r)", colorScheme: "dark", boxShadow: "none" }}
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            {content}
          </form>
        </BorderBeam>
      </motion.div>
    </div>
  );
}

function downloadHtml(variant: GeneratedVariant) {
  for (const format of AD_FORMATS) {
    const html = archetypeHtml({ archetypeNo: variant.archetypeNo, copy: variant, format, colors: variant.colors, imageUrl: variant.imageUrl });
    const blob = new Blob([html], { type: "text/html" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${variant.id}-${format.id}.html`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
}

function downloadPng(variant: GeneratedVariant) {
  for (const format of AD_FORMATS) {
    const canvas = document.createElement("canvas");
    const width = Math.min(format.width, 1080);
    const height = Math.round(width * (format.height / format.width));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    ctx.fillStyle = variant.colors.bg;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = variant.colors.fg;
    ctx.font = `${Math.round(width / 14)}px Georgia`;
    wrapText(ctx, variant.headline, width * 0.08, height * 0.2, width * 0.84, Math.round(width / 12));
    ctx.font = `${Math.round(width / 32)}px Arial`;
    wrapText(ctx, variant.body, width * 0.08, height * 0.48, width * 0.84, Math.round(width / 22));
    ctx.fillStyle = variant.colors.accent;
    const ctaWidth = ctx.measureText(variant.cta).width + 48;
    ctx.beginPath();
    ctx.roundRect(width * 0.08, height * 0.78, ctaWidth, Math.round(width / 16), 999);
    ctx.fill();
    ctx.fillStyle = variant.colors.bg;
    ctx.font = `${Math.round(width / 36)}px Arial`;
    ctx.fillText(variant.cta, width * 0.08 + 24, height * 0.78 + Math.round(width / 22));
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${variant.id}-${format.id}.png`;
    link.click();
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, line: number) {
  const words = text.split(" ");
  let row = "";
  let top = y;
  for (const word of words) {
    const next = row ? `${row} ${word}` : word;
    if (ctx.measureText(next).width > max) {
      ctx.fillText(row, x, top);
      row = word;
      top += line;
    } else row = next;
  }
  if (row) ctx.fillText(row, x, top);
}
