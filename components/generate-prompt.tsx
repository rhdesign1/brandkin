"use client";

import { useEffect, useRef, useState } from "react";
import { BorderBeam } from "border-beam";
import { Plus } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";

const spring = { type: "spring" as const, visualDuration: 0.3, bounce: 0.1 };

function useViewportWidth(): number {
  const [width, setWidth] = useState(1440);
  useEffect(() => {
    const read = () => setWidth(window.innerWidth);
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return width;
}

/** Placeholder for the generator. Submission is intentionally not wired yet. */
export function GeneratePrompt() {
  const reduce = useReducedMotion();
  const viewport = useViewportWidth();
  const shell = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const idleWidth = Math.min(740, Math.max(280, viewport - 24));
  const openWidth = Math.min(400, Math.max(280, viewport - 24));
  const radius = open ? 20 : 32;

  function submit() {
    toast("Coming soon", { description: "Generation will use the library as reference." });
  }

  function collapse() {
    setOpen(false);
    field.current?.blur();
  }

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-3">
      <motion.div
        ref={shell}
        className="pointer-events-auto"
        initial={false}
        animate={{ width: open ? openWidth : idleWidth, height: open ? 160 : 64 }}
        transition={reduce ? { duration: 0 } : spring}
        onFocus={() => setOpen(true)}
        onBlur={(event) => {
          const next = event.relatedTarget;
          if (next instanceof Node && shell.current?.contains(next)) return;
          window.setTimeout(() => {
            if (shell.current?.contains(document.activeElement)) return;
            if (!value.trim()) setOpen(false);
          }, 0);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            collapse();
          }
        }}
      >
        <BorderBeam
          size="md"
          colorVariant="colorful"
          theme="dark"
          strength={open ? 0.9 : 0}
          active={open}
          borderRadius={radius}
          className="h-full w-full"
          style={{ display: "block", width: "100%", height: "100%" }}
          css={`
            [data-beam="{id}"] {
              display: block;
              width: 100%;
              height: 100%;
              box-sizing: border-box;
            }
            [data-beam="{id}"] [data-beam-bloom] {
              position: absolute;
              inset: 0;
            }
          `}
        >
          <form
            className="flex h-full w-full rounded-[inherit] border border-white/15 bg-foreground/90 text-background shadow-lg backdrop-blur-md"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            {open ? (
              <div className="flex min-h-0 w-full flex-col px-3.5 pt-2.5 pb-2.5">
                <label htmlFor="generate-prompt" className="text-[11px] text-background/50">Prompt</label>
                <textarea
                  ref={field}
                  id="generate-prompt"
                  value={value}
                  rows={2}
                  placeholder="Describe an ad to generate..."
                  className="mt-1 min-h-0 w-full flex-1 resize-none bg-transparent text-base leading-snug text-background outline-none placeholder:text-background/45"
                  onChange={(event) => setValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      submit();
                    }
                  }}
                />
                <div className="mt-1 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Add a reference"
                    className="grid size-8 place-items-center rounded-full text-background/70 hover:bg-background/10"
                  >
                    <Plus className="size-4" />
                  </button>
                  <button
                    type="submit"
                    className="h-8 rounded-full bg-background/15 px-4 text-sm text-background hover:bg-background/25"
                  >
                    Generate
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex h-full w-full items-center gap-2 pr-2 pl-5">
                <input
                  aria-label="Describe an ad to generate"
                  value={value}
                  placeholder="Describe an ad to generate..."
                  className="h-full min-w-0 flex-1 bg-transparent text-lg text-background outline-none placeholder:text-background/50"
                  onChange={(event) => setValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      submit();
                    }
                  }}
                />
                <button
                  type="submit"
                  className="h-11 shrink-0 rounded-full bg-background/15 px-5 text-base text-background hover:bg-background/25"
                >
                  Generate
                </button>
              </div>
            )}
          </form>
        </BorderBeam>
      </motion.div>
    </div>
  );
}
