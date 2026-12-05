"use client";

import { useEffect, useRef, useState } from "react";
import { BorderBeam } from "border-beam";
import { Plus } from "lucide-react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { toast } from "sonner";
import type { Reference } from "@/components/references";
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

/** Placeholder for the generator. Submission is intentionally not wired yet. */
export function GeneratePrompt() {
  const width = useCardWidth();
  const shell = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const valueRef = useRef("");
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [settled, setSettled] = useState(true);
  const [attached, setAttached] = useState<Reference | null>(null);
  const progress = useMotionValue(0);
  const height = useTransform(progress, [0, 1], [IDLE_H, OPEN_H]);
  const radius = useTransform(progress, [0, 1], [IDLE_RADIUS, OPEN_RADIUS]);
  const radiusCss = useTransform(radius, (next) => `${next}px`);

  function setText(next: string) {
    valueRef.current = next;
    setValue(next);
  }

  function submit() {
    toast("Coming soon", { description: "Generation will use the library as reference." });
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
            <button type="button" aria-label="Add a reference" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.06] text-white">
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
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-3">
      <motion.div
        ref={shell}
        className="pointer-events-auto"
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
            className="h-full w-full border border-[rgba(44,47,54,0.52)] bg-[rgba(29,29,29,0.7)] text-white shadow-none [color-scheme:dark]"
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
