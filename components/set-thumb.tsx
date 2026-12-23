"use client";

import { AdFace } from "@/components/ad-face";
import { useBrandFonts } from "@/lib/brand-fonts";
import { cardLogo } from "@/lib/generate/ad-logo";
import { drawnColors, fontFace, primaryButton } from "@/lib/generate/templates";
import { useStoredKit } from "@/components/use-brand-kit";
import type { CanvasSlot } from "@/lib/generate/canvas-store";

/** A finished ad drawn small and still, for lists such as the notifications. */
export function SetThumb({ slot, size }: { slot: CanvasSlot; size: number }) {
  const kit = useStoredKit();
  const display = fontFace(kit, "display");
  const text = fontFace(kit, "text");
  useBrandFonts([display, text].filter((font) => font !== null));
  const variant = slot.variant;
  const layout = variant?.layout ?? slot.layout ?? "stack";
  const colors = drawnColors(slot.colors || variant?.colors, kit, layout);
  const ratio = slot.width / slot.height || 1;
  const width = ratio >= 1 ? size : Math.round(size * ratio);
  const height = ratio >= 1 ? Math.round(size / ratio) : size;
  // The ad is laid out at a readable size and scaled down, so buttons and type keep their proportions.
  const scale = size / 320;
  return (
    <span
      aria-hidden
      className="relative block shrink-0 overflow-hidden rounded-ws-control-sm border border-ws-static-subtle"
      style={{ width, height, background: colors.bg }}
    >
      <span
        className="absolute top-ws-0 left-ws-0 block origin-top-left"
        style={{ width: width / scale, height: height / scale, transform: `scale(${scale})`, color: colors.fg, containerType: "size" }}
      >
      <AdFace
        layout={layout}
        headline={variant?.headline || slot.headline}
        body={variant?.body || slot.body}
        cta={variant?.cta || slot.cta}
        colors={colors}
        logo={cardLogo(kit, slot.logoUrl)}
        image={slot.imageUrl || variant?.imageUrl || null}
        brand={kit?.name || ""}
        display={display}
        text={text}
        button={primaryButton(kit)}
        ratio={ratio}
        quoteBy={variant?.quoteBy}
      />
      </span>
    </span>
  );
}

const STACK_LIMIT = 4;
const STACK_STEP = 9;

/** A set's ads as a level stack, the first on top and each next one showing its right edge. Up to four show; a larger set shows three and the count of the rest. */
export function SetStack({ slots, size }: { slots: CanvasSlot[]; size: number }) {
  const shown = slots.length > STACK_LIMIT ? slots.slice(0, STACK_LIMIT - 1) : slots;
  const rest = slots.length - shown.length;
  return (
    <span className="set-stack" style={{ height: size }} aria-hidden>
      {shown.map((slot, index) => (
        <span key={slot.id} className="set-stack-card" style={{ zIndex: shown.length - index, left: index * STACK_STEP }}>
          <SetThumb slot={slot} size={size} />
        </span>
      ))}
      {rest ? <span className="set-stack-rest typography-caption-md">+{rest}</span> : null}
    </span>
  );
}
