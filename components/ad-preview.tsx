"use client";

import { AdFace } from "@/components/ad-face";
import { useStoredKit } from "@/components/use-brand-kit";
import { cardLogo } from "@/lib/generate/ad-logo";
import { drawnColors, fontFace, primaryButton } from "@/lib/generate/templates";
import type { AdFormat, GeneratedVariant } from "@/lib/generate/types";

/** A finished ad drawn in one size. It fills the box it is put in, whose shape must be the size's. */
export function AdPreview({ variant, size, logoUrl }: { variant: GeneratedVariant; size: Pick<AdFormat, "width" | "height">; logoUrl?: string | null }) {
  const kit = useStoredKit();
  const layout = variant.layout ?? "stack";
  const colors = drawnColors(variant.colors, kit, layout);
  return (
    <span className="absolute inset-0 text-left" style={{ background: colors.bg, color: colors.fg, containerType: "size" }}>
      <AdFace
        layout={layout}
        headline={variant.headline}
        body={variant.body}
        cta={variant.cta}
        colors={colors}
        logo={cardLogo(kit, logoUrl)}
        image={variant.imageUrl || null}
        icons={variant.icons}
        brand={kit?.name || ""}
        display={fontFace(kit, "display")}
        text={fontFace(kit, "text")}
        button={primaryButton(kit)}
        ratio={size.width / size.height}
        quoteBy={variant.quoteBy}
      />
    </span>
  );
}

/** The same ad in its other sizes, small and side by side. Nothing when it has one size. */
export function OtherSizes({ variant, height = 64 }: { variant: GeneratedVariant; height?: number }) {
  const rest = (variant.formats ?? []).filter((size) => size.id !== variant.format.id);
  if (!rest.length) return null;
  return (
    <span role="img" aria-label={`Also in ${rest.map((size) => `${size.platform} ${size.label}`).join(", ")}`} className="flex items-end gap-ws-4">
      {rest.map((size) => (
        <span key={size.id} title={`${size.platform} ${size.label}`} className="relative overflow-hidden rounded-ws-control-sm border border-ws-static-subtle" style={{ height, aspectRatio: `${size.width} / ${size.height}` }}>
          <AdPreview variant={variant} size={size} />
        </span>
      ))}
    </span>
  );
}
