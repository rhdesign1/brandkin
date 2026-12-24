"use client";

import { motion, useReducedMotion } from "motion/react";
import { VariantVote } from "@/components/variant-vote";
import { phaseAtLeast, type BuildPhase } from "@/lib/generate/build";
import { AdFace } from "@/components/ad-face";
import { OtherSizes } from "@/components/ad-preview";
import { cardLogo } from "@/lib/generate/ad-logo";
import { drawnColors, fontFace, primaryButton } from "@/lib/generate/templates";
import { useBrandFonts } from "@/lib/brand-fonts";
import type { BrandKit } from "@/lib/generate/types";
import { useStoredKit } from "@/components/use-brand-kit";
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


/** Which of the four cards in a run this is, for a small stagger as they appear. */
function orderOf(id: string): number {
  const last = Number(id.split("-").pop());
  return Number.isFinite(last) && last > 0 ? last - 1 : 0;
}

/** The soft, slowly turning colors over an ad that is being made. They lift when it is done. Each ad of a run turns out of step with the others. */
export function GenHaze({ shown, order, still }: { shown: boolean; order: number; still: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="gen-haze pointer-events-none absolute inset-0"
      data-still={still ? "" : undefined}
      initial={false}
      animate={{ opacity: shown ? 1 : 0 }}
      transition={still ? { duration: 0 } : { duration: shown ? 0.6 : 1.1, ease: "easeOut" }}
      style={{
        // The onboarding panel's colours, the same for every brand: light blue, violet, magenta.
        ["--haze-a" as string]: "#7e6bfd",
        ["--haze-b" as string]: "#c6deed",
        ["--gen-offset" as string]: `-${order * 2.3}s`,
      }}
    >
      <span className="gen-swirl">
        <span className="gen-blob gen-blob-a" />
        <span className="gen-blob gen-blob-b" />
        <span className="gen-blob gen-blob-c" />
        <span className="gen-blob gen-blob-d" />
      </span>
    </motion.span>
  );
}

/*
 * While a card builds it sits in a soft, slowly drifting colour haze (the brand's colours plus the composer's glow),
 * with a light sweep across it. The ad develops inside: every phase sharpens it a little, and the haze lifts when it is done.
 */
export function GeneratedCard({ slot, onOpen }: { slot: CanvasSlot; onOpen?: () => void }) {
  const reduce = useReducedMotion();
  const phase = slot.phase || "frame";
  const headline = slot.headline || slot.variant?.headline || "";
  const body = slot.body || slot.variant?.body || "";
  const cta = slot.cta || slot.variant?.cta || "";
  const image = slot.imageUrl || slot.variant?.imageUrl || null;
  const layout = slot.variant?.layout ?? slot.layout ?? "stack";
  const kit = useStoredKit();
  const colors = drawnColors(slot.colors || slot.variant?.colors, kit, layout);
  const display = fontFace(kit, "display");
  const textFont = fontFace(kit, "text");
  useBrandFonts([display, textFont].filter((font) => font !== null));
  const button = primaryButton(kit);
  const done = slot.state === "ready";
  const show = (target: BuildPhase) => phaseAtLeast(phase, target);
  const fade = reduce ? { duration: 0 } : { duration: 0.45, ease: "easeOut" as const };
  // Nothing of the ad shows until it is finished: the card stays a moving gradient, then the whole ad comes in at once.
  const blur = reduce || done ? 0 : 12;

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
      style={{ aspectRatio: `${slot.width} / ${slot.height}`, color: colors.fg, background: "#f3f2f0", containerType: "size" }}
    >
      <motion.div className="absolute inset-0" initial={false} animate={{ opacity: done ? 1 : 0 }} transition={fade} style={{ background: colors.bg }} />
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{ filter: `blur(${blur}px)`, opacity: done ? 1 : 0 }}
        transition={reduce ? { duration: 0 } : { duration: done ? 0.8 : 0.3, ease: "easeOut" }}
      >
        {show("blocks") && !show("headline") ? (
          <motion.div className="absolute inset-0 flex flex-col gap-3 p-4 pt-10" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade}>
            <span className="h-5 w-4/5 rounded-sm bg-current opacity-20" />
            <span className="h-2 w-full rounded-sm bg-current opacity-15" />
            <span className="h-2 w-3/4 rounded-sm bg-current opacity-15" />
            <span className="mt-auto h-6 w-24 rounded-full bg-current opacity-20" />
          </motion.div>
        ) : null}
        <motion.div className="absolute inset-0" initial={false} animate={show("review") && !reduce ? { scale: [1.015, 1] } : { scale: 1 }} transition={{ duration: reduce ? 0 : 0.35 }}>
          <AdFace
            layout={layout}
            headline={headline}
            body={body}
            cta={cta}
            colors={colors}
            logo={show("logo") ? cardLogo(kit, slot.logoUrl) : null}
            image={show("visual") ? image : null}
            icons={slot.variant?.icons}
            brand={kit?.name || ""}
            display={display}
            text={textFont}
            button={button}
            ratio={slot.width / slot.height}
            quoteBy={slot.variant?.quoteBy}
            showCopy={show("headline")}
          />
        </motion.div>
      </motion.div>
      {/* A white ad on the white page still shows where it ends. */}
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl border border-ws-static-subtle" />
      <GenHaze shown={!done} order={orderOf(slot.id)} still={reduce ?? false} />
      {done ? null : (
        <span role="status" title={slot.status} className="absolute top-3 left-3 z-10">
          <DotMatrix />
          <span className="sr-only">{slot.status}</span>
        </span>
      )}
    </button>
    {done && slot.variant?.formats ? <div className="mt-ws-5"><OtherSizes variant={slot.variant} /></div> : null}
    {done ? (
      // The reference and the vote share one row under the card; both show on hover.
      <div className="mt-ws-3 flex min-h-[32px] items-center justify-between gap-ws-5 opacity-0 transition-opacity group-hover/gen:opacity-100 focus-within:opacity-100 motion-reduce:transition-none">
        {slot.variant?.basedOn ? (
          <a
            data-based-on={slot.variant.basedOn.id}
            href={slot.variant.basedOn.href ?? `/?ad=${encodeURIComponent(slot.variant.basedOn.id)}`}
            className="flex min-w-0 items-center gap-ws-3 typography-caption-sm text-ws-static-subtle"
          >
            {slot.variant.basedOn.thumb ? <RefThumb src={slot.variant.basedOn.thumb} company={slot.variant.basedOn.company} className="size-5 shrink-0 rounded-ws-control-sm object-cover" /> : null}
            <span className="truncate">Based on {slot.variant.basedOn.company}</span>
          </a>
        ) : <span />}
        <VariantVote generationId={slot.variant?.generationId} variantId={slot.variant?.logId} className="shrink-0" />
      </div>
    ) : null}
    </motion.div>
  );
}
