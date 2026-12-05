"use client";

import { useEffect, useRef, useState } from "react";
import { BorderBeam } from "border-beam";
import { Plus } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";

const spring = { type: "spring" as const, visualDuration: 0.3, bounce: 0.1 };
const CARD_W = 376;
const IDLE_H = 48;
const OPEN_H = 148;
const RADIUS = 20;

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
  const reduce = useReducedMotion();
  const width = useCardWidth();
  const shell = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);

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
        animate={{ width, height: open ? OPEN_H : IDLE_H }}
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
          strength={open ? 0.9 : 0.6}
          active={reduce !== true}
          borderRadius={RADIUS}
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
            className="flex h-full w-full flex-col border border-[rgba(44,47,54,0.52)] bg-[rgba(29,29,29,0.7)] text-white shadow-lg backdrop-blur-md [color-scheme:dark]"
            style={{ borderRadius: RADIUS, padding: open ? "15px 16px 16px 14px" : "0 8px 0 16px", colorScheme: "dark" }}
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            {open ? (
              <>
                <div className="ml-0.5 text-sm leading-4 text-[#808080]">Prompt</div>
                <textarea
                  ref={field}
                  id="generate-prompt"
                  aria-label="Prompt"
                  value={value}
                  rows={1}
                  placeholder="Describe an ad to generate..."
                  className="prompt-field mt-[13px] ml-0.5 max-h-20 min-h-4 w-full resize-none overflow-y-hidden bg-transparent text-sm leading-4 text-[#d8d8d8] outline-none [scrollbar-width:none] placeholder:text-[#d8d8d8]/45 [&::-webkit-scrollbar]:hidden"
                  onChange={(event) => setValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      submit();
                    }
                  }}
                />
                <div className="mt-[34px] flex h-9 items-center justify-between">
                  <button
                    type="button"
                    aria-label="Add a reference"
                    className="grid size-9 place-items-center rounded-full bg-white/[0.06] text-white"
                  >
                    <Plus className="size-4" />
                  </button>
                  <button
                    type="submit"
                    className="h-9 rounded-full bg-white/[0.06] px-4 text-[13px] leading-[14px] font-medium text-[#efefef]"
                  >
                    Generate
                  </button>
                </div>
              </>
            ) : (
              <div className="flex h-full items-center gap-2">
                <input
                  aria-label="Describe an ad to generate"
                  value={value}
                  placeholder="Describe an ad to generate..."
                  className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[#d8d8d8] outline-none placeholder:text-[#d8d8d8]/50"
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
                  className="h-8 shrink-0 rounded-full bg-white/[0.06] px-4 text-[13px] font-medium text-[#efefef]"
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
