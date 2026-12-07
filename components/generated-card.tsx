"use client";

import type { GeneratedVariant } from "@/lib/generate/types";

export function GeneratedCard({
  variant,
  pending = false,
  onOpen,
}: {
  variant?: GeneratedVariant;
  pending?: boolean;
  onOpen?: () => void;
}) {
  if (pending || !variant) {
    return (
      <div className="card-shimmer relative w-full overflow-hidden rounded-xl" style={{ aspectRatio: "4 / 5" }} role="status">
        <p className="absolute bottom-3 left-3 text-xs font-medium text-foreground/70">Generating</p>
      </div>
    );
  }
  const image = variant.imageUrl
    ? { backgroundImage: `linear-gradient(180deg, ${variant.colors.bg}cc, ${variant.colors.bg}f2), url(${variant.imageUrl})`, backgroundSize: "cover" }
    : { background: variant.colors.bg };
  return (
    <button
      type="button"
      data-generated={variant.id}
      onClick={onOpen}
      className="relative w-full overflow-hidden rounded-xl text-left"
      style={{ aspectRatio: `${variant.format.width} / ${variant.format.height}`, color: variant.colors.fg, ...image }}
    >
      <span className="absolute top-2 left-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold tracking-wide text-neutral-950 uppercase">Generated</span>
      <span className="flex h-full flex-col p-4 pt-8">
        <span className="font-serif text-2xl leading-none">{variant.headline}</span>
        <span className="mt-3 line-clamp-4 text-xs leading-snug opacity-80">{variant.body}</span>
        <span className="mt-auto inline-flex w-fit rounded-full px-2.5 py-1 text-[11px]" style={{ background: variant.colors.accent, color: variant.colors.bg }}>{variant.cta}</span>
      </span>
    </button>
  );
}
