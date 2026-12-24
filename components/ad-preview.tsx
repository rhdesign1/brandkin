"use client";

import { AdCanvas } from "@/components/ad-canvas";
import { useStoredKit } from "@/components/use-brand-kit";
import { adSpec } from "@/lib/render/design";
import type { AdFormat, GeneratedVariant } from "@/lib/generate/types";

/** A finished ad drawn in one size. It fills the box it is put in, whose shape must be the size's. */
export function AdPreview({ variant, size, onFit }: { variant: GeneratedVariant; size: Pick<AdFormat, "width" | "height">; onFit?: (fits: boolean) => void }) {
  return <AdCanvas spec={adSpec(variant, useStoredKit())} width={size.width} height={size.height} onFit={onFit} />;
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
