"use client";

import { AdFace } from "@/components/ad-face";
import { useBrandFonts } from "@/lib/brand-fonts";
import { fontFace, primaryButton } from "@/lib/generate/templates";
import { storedKit } from "@/lib/generate/stored-kit";
import type { CanvasSlot } from "@/lib/generate/canvas-store";

/** A finished ad drawn small and still, for lists such as the notifications. */
export function SetThumb({ slot, size }: { slot: CanvasSlot; size: number }) {
  const kit = storedKit();
  const display = fontFace(kit, "display");
  const text = fontFace(kit, "text");
  useBrandFonts([display, text].filter((font) => font !== null));
  const variant = slot.variant;
  const colors = slot.colors || variant?.colors || { bg: "#f4efe6", fg: "#1c2430", accent: "#e4572e" };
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
        layout={variant?.layout ?? slot.layout ?? "stack"}
        headline={variant?.headline || slot.headline}
        body={variant?.body || slot.body}
        cta={variant?.cta || slot.cta}
        colors={colors}
        logo={slot.logoUrl ?? null}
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
