"use client";

import { motion, useReducedMotion } from "motion/react";
import { VariantVote } from "@/components/variant-vote";
import { phaseAtLeast, type BuildPhase } from "@/lib/generate/build";
import { fontFace, primaryButton, safeTracking } from "@/lib/generate/templates";
import type { BrandKit } from "@/lib/generate/types";
import { storedKit } from "@/lib/generate/stored-kit";
import type { CanvasSlot } from "@/lib/generate/canvas-store";
import { RefThumb } from "@/components/ref-thumb";

const DOT_ROWS = 2;
const DOT_COLUMNS = 9;

// TODO(custom): dot-matrix loader, after Paper's; no loader of this kind in Wideset.
/** Two rows of small dots that twinkle out of step: the card is still being made. */
function DotMatrix() {
  return (
    <span aria-hidden className="gen-matrix">
      {Array.from({ length: DOT_ROWS * DOT_COLUMNS }, (_, index) => (
        <span key={index} className="gen-matrix-dot" style={{ animationDelay: `${(index * 397) % 1600}ms` }} />
      ))}
    </span>
  );
}

const PHASES: BuildPhase[] = ["frame", "ground", "blocks", "headline", "copy", "logo", "visual", "review", "done"];

/** 0 while the frame appears, 1 once the ad is done. */
function progressOf(phase: BuildPhase): number {
  return Math.max(0, PHASES.indexOf(phase)) / (PHASES.length - 1);
}

/** Which of the four cards in a run this is, for a small stagger as they appear. */
function orderOf(id: string): number {
  const last = Number(id.split("-").pop());
  return Number.isFinite(last) && last > 0 ? last - 1 : 0;
}

/*
 * While a card builds it sits in a soft, slowly drifting colour haze (the brand's colours plus the composer's glow),
 * with a light sweep across it. The ad develops inside: every phase sharpens it a little, and the haze lifts when it is done.
 */
export function GeneratedCard({ slot, onOpen }: { slot: CanvasSlot; onOpen?: () => void }) {
  const reduce = useReducedMotion();
  const phase = slot.phase || "frame";
  const colors = slot.colors || slot.variant?.colors || { bg: "#f4efe6", fg: "#1c2430", accent: "#e4572e" };
  const headline = slot.headline || slot.variant?.headline || "";
  const body = slot.body || slot.variant?.body || "";
  const cta = slot.cta || slot.variant?.cta || "";
  const logo = slot.logoUrl ?? null;
  const image = slot.imageUrl || slot.variant?.imageUrl || null;
  const kit = storedKit();
  const display = fontFace(kit, "display");
  const textFont = fontFace(kit, "text");
  const button = primaryButton(kit);
  const done = slot.state === "ready";
  const show = (target: BuildPhase) => phaseAtLeast(phase, target);
  const fade = reduce ? { duration: 0 } : { duration: 0.45, ease: "easeOut" as const };
  const progress = done ? 1 : progressOf(phase);
  const blur = reduce || done ? 0 : Math.round((1 - progress) * 12);
  const haze = done ? 0 : 1 - progress * 0.55;
  const tint = show("ground") ? colors : null;

  return (
    <motion.div
      className="group/gen relative"
      initial={reduce ? false : { opacity: 0, scale: 0.96, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={reduce ? { duration: 0 } : { duration: 0.5, delay: orderOf(slot.id) * 0.08, ease: [0.22, 1, 0.36, 1] }}
    >
    <button
      type="button"
      data-build={slot.id}
      data-phase={phase}
      data-generated={done ? slot.id : undefined}
      data-archetype={done ? slot.variant?.archetypeNo : undefined}
      onClick={done ? onOpen : undefined}
      className={`relative w-full overflow-hidden rounded-xl text-left ${done ? "" : "gen-building"}`}
      style={{ aspectRatio: `${slot.width} / ${slot.height}`, color: colors.fg, background: "#f3f2f0" }}
    >
      <motion.div className="absolute inset-0" initial={false} animate={{ opacity: show("ground") ? 1 : 0 }} transition={fade} style={{ background: colors.bg }} />
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{ filter: `blur(${blur}px)`, opacity: show("ground") ? 1 : 0.6 }}
        transition={reduce ? { duration: 0 } : { duration: 0.6, ease: "easeOut" }}
      >
        {show("blocks") && !show("headline") ? (
          <motion.div className="absolute inset-0 flex flex-col gap-3 p-4 pt-10" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade}>
            <span className="h-5 w-4/5 rounded-sm bg-current opacity-20" />
            <span className="h-2 w-full rounded-sm bg-current opacity-15" />
            <span className="h-2 w-3/4 rounded-sm bg-current opacity-15" />
            <span className="mt-auto h-6 w-24 rounded-full bg-current opacity-20" />
          </motion.div>
        ) : null}
        <motion.div className="relative flex h-full flex-col p-4" initial={false} animate={show("review") && !reduce ? { scale: [1.015, 1] } : { scale: 1 }} transition={{ duration: reduce ? 0 : 0.35 }}>
          {show("logo") && logo ? (
            <motion.img src={logo} alt="" className="mb-3 h-6 w-auto max-w-[40%] object-contain object-left" initial={reduce ? false : { opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={fade} />
          ) : <span className="h-6" />}
          {show("headline") ? (
            <motion.span className={`font-serif leading-none ${image ? "text-xl" : "text-2xl"}`} style={{ fontFamily: display?.family, fontWeight: display?.weight, letterSpacing: safeTracking(display) }} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={fade}>{headline}</motion.span>
          ) : null}
          {show("copy") ? (
            <motion.span className={`mt-3 text-xs leading-snug ${image ? "line-clamp-2" : "line-clamp-4"}`} style={{ fontFamily: textFont?.family, fontWeight: textFont?.weight }} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 0.8 }} transition={fade}>{body}</motion.span>
          ) : null}
          {show("visual") && image ? (
            <motion.img src={image} alt="" className="mt-3 min-h-0 w-full flex-1 rounded-md object-cover" initial={reduce ? false : { opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} transition={reduce ? { duration: 0 } : { duration: 0.9, ease: "easeOut" }} />
          ) : null}
          {show("copy") && cta ? (
            <motion.span className={`${show("visual") && image ? "mt-3" : "mt-auto"} inline-flex w-fit px-2.5 py-1 text-[11px]`} style={{ background: button.treatment === "fill" ? (button.fill || colors.accent) : "transparent", color: button.text || colors.bg, borderRadius: button.shape === "pill" ? 999 : button.radiusPx, border: button.treatment === "outline" ? `1px solid ${button.border || button.text}` : undefined, fontFamily: textFont?.family }} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={fade}>{cta}{button.hasIcon ? " →" : ""}</motion.span>
          ) : null}
        </motion.div>
      </motion.div>
      <motion.div
        aria-hidden
        className="gen-haze pointer-events-none absolute inset-0"
        data-still={reduce ? "" : undefined}
        initial={false}
        animate={{ opacity: haze }}
        transition={reduce ? { duration: 0 } : { duration: done ? 1.1 : 0.6, ease: "easeOut" }}
        style={{
          ["--haze-a" as string]: tint?.accent ?? "#7c5cff",
          ["--haze-b" as string]: tint ? tint.bg : "#ff7ac6",
          // Each card of a run flows out of step with the others.
          ["--gen-offset" as string]: `-${orderOf(slot.id) * 2.3}s`,
        }}
      >
        <span className="gen-swirl">
          <span className="gen-blob gen-blob-a" />
          <span className="gen-blob gen-blob-b" />
          <span className="gen-blob gen-blob-c" />
          <span className="gen-blob gen-blob-d" />
        </span>
      </motion.div>
      {done ? (
        <span className="absolute top-2 left-2 z-10 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-neutral-950 uppercase">Generated</span>
      ) : (
        <span role="status" title={slot.status} className="absolute top-3 left-3 z-10">
          <DotMatrix />
          <span className="sr-only">{slot.status}</span>
        </span>
      )}
    </button>
    {done ? <VariantVote generationId={slot.variant?.generationId} variantId={slot.variant?.logId} className="absolute right-2 bottom-2 z-10 opacity-0 transition-opacity group-hover/gen:opacity-100 focus-within:opacity-100 motion-reduce:transition-none" /> : null}
    {done && slot.variant?.basedOn ? (
      <a
        data-based-on={slot.variant.basedOn.id}
        href={`/?ad=${encodeURIComponent(slot.variant.basedOn.id)}`}
        className="mt-ws-3 flex items-center gap-ws-3 typography-caption-sm text-ws-static-subtle opacity-0 transition-opacity group-hover/gen:opacity-100 focus-visible:opacity-100 motion-reduce:transition-none"
      >
        {slot.variant.basedOn.thumb ? <RefThumb src={slot.variant.basedOn.thumb} company={slot.variant.basedOn.company} className="size-5 rounded-ws-control-sm object-cover" /> : null}
        <span className="truncate">Based on {slot.variant.basedOn.company}</span>
      </a>
    ) : null}
    </motion.div>
  );
}
