"use client";

import { motion, useReducedMotion } from "motion/react";
import { VariantVote } from "@/components/variant-vote";
import { AdPreview, OtherSizes } from "@/components/ad-preview";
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

/** While an ad is made its card is a soft, slowly drifting haze of colour. The finished ad then comes in whole. */
export function GeneratedCard({ slot, onOpen }: { slot: CanvasSlot; onOpen?: () => void }) {
  const reduce = useReducedMotion();
  const { variant } = slot;
  const done = slot.state === "ready" && Boolean(variant);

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
      data-phase={slot.phase}
      data-generated={done ? slot.id : undefined}
      data-archetype={done ? variant?.archetypeNo : undefined}
      aria-label={done ? `Open the ad: ${variant?.headline}` : undefined}
      onClick={done ? onOpen : undefined}
      className={`relative w-full overflow-hidden rounded-xl text-left ${done ? "" : "gen-building"}`}
      style={{ aspectRatio: `${slot.width} / ${slot.height}`, background: "#f3f2f0" }}
    >
      {done && variant ? (
        <motion.span
          aria-hidden
          className="absolute inset-0 block"
          initial={reduce ? false : { filter: "blur(12px)", opacity: 0 }}
          animate={{ filter: "blur(0px)", opacity: 1 }}
          transition={reduce ? { duration: 0 } : { duration: 0.8, ease: "easeOut" }}
        >
          <AdPreview variant={variant} size={slot} />
        </motion.span>
      ) : null}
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
