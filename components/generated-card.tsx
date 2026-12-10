"use client";

import { motion, useReducedMotion } from "motion/react";
import { VariantVote } from "@/components/variant-vote";
import { phaseAtLeast, type BuildPhase } from "@/lib/generate/build";
import { fontFace, primaryButton } from "@/lib/generate/templates";
import type { BrandKit } from "@/lib/generate/types";
import { storedKit } from "@/lib/generate/stored-kit";
import type { CanvasSlot } from "@/lib/generate/canvas-store";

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

  return (
    <div className="relative">
    <button
      type="button"
      data-build={slot.id}
      data-phase={phase}
      data-generated={done ? slot.id : undefined}
      data-archetype={done ? slot.variant?.archetypeNo : undefined}
      onClick={done ? onOpen : undefined}
      className="relative w-full overflow-hidden rounded-xl text-left"
      style={{ aspectRatio: `${slot.width} / ${slot.height}`, color: colors.fg }}
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: "linear-gradient(to right, rgba(28,36,48,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(28,36,48,0.14) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      />
      <motion.div
        className="pointer-events-none absolute inset-0 rounded-xl"
        animate={reduce || done ? { opacity: 0.45 } : { opacity: [0.35, 0.95, 0.35] }}
        transition={reduce || done ? { duration: 0 } : { duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        style={{ boxShadow: "inset 0 0 0 1.5px rgba(28,36,48,0.55)" }}
      />
      <motion.div className="absolute inset-0" initial={false} animate={{ opacity: show("ground") ? 1 : 0 }} transition={fade} style={{ background: colors.bg }} />
      {show("visual") && image ? (
        <motion.img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade} />
      ) : null}
      {show("visual") && slot.imagePending && !image ? <div className="card-shimmer absolute inset-0" /> : null}
      {show("blocks") && !show("headline") ? (
        <motion.div className="absolute inset-0 flex flex-col gap-3 p-4 pt-10" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade}>
          <span className="h-5 w-4/5 rounded-sm border border-current/30" />
          <span className="h-2 w-full rounded-sm border border-current/25" />
          <span className="h-2 w-3/4 rounded-sm border border-current/25" />
          <span className="mt-auto h-6 w-24 rounded-full border border-current/30" />
        </motion.div>
      ) : null}
      <motion.div className="relative flex h-full flex-col p-4" initial={false} animate={show("review") && !reduce ? { scale: [1.015, 1] } : { scale: 1 }} transition={{ duration: reduce ? 0 : 0.35 }}>
        {show("logo") && logo ? (
          <motion.img src={logo} alt="" className="mb-3 h-6 w-auto max-w-[40%] object-contain object-left" initial={reduce ? false : { opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={fade} />
        ) : <span className="h-6" />}
        <span className="font-serif text-2xl leading-none" style={{ fontFamily: display?.family, fontWeight: display?.weight, letterSpacing: display?.letterSpacing || undefined }}>{show("headline") ? headline : ""}</span>
        {show("copy") ? (
          <motion.span className="mt-3 line-clamp-4 text-xs leading-snug" style={{ fontFamily: textFont?.family, fontWeight: textFont?.weight }} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 0.8 }} transition={fade}>{body}</motion.span>
        ) : null}
        {show("copy") && cta ? (
          <motion.span className="mt-auto inline-flex w-fit px-2.5 py-1 text-[11px]" style={{ background: button.treatment === "fill" ? (button.fill || colors.accent) : "transparent", color: button.text || colors.bg, borderRadius: button.shape === "pill" ? 999 : button.radiusPx, border: button.treatment === "outline" ? `1px solid ${button.border || button.text}` : undefined, fontFamily: textFont?.family }} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={fade}>{cta}{button.hasIcon ? " →" : ""}</motion.span>
        ) : null}
      </motion.div>
      <span className="absolute top-2 left-2 z-10 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-neutral-950 uppercase">
        {done ? "Generated" : slot.status}
      </span>
    </button>
    {done ? <VariantVote generationId={slot.variant?.generationId} variantId={slot.variant?.logId} className="absolute right-2 bottom-2 z-10" /> : null}
    {done && slot.variant?.basedOn ? (
      <a
        data-based-on={slot.variant.basedOn.id}
        href={`/?ad=${encodeURIComponent(slot.variant.basedOn.id)}`}
        className="mt-ws-3 flex items-center gap-ws-3 typography-caption-sm text-ws-static-subtle"
      >
        {slot.variant.basedOn.thumb ? <img src={slot.variant.basedOn.thumb} alt="" className="size-5 rounded-ws-control-sm object-cover" /> : null}
        <span className="truncate">Based on {slot.variant.basedOn.company}</span>
      </a>
    ) : null}
    </div>
  );
}
