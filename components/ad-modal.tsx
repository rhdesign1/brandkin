"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bookmark, ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Poster } from "@/components/poster";
import { openSimilarPrompt } from "@/components/generate-prompt";
import { creativeRatio } from "@/lib/feed";
import { toggleShortlist, useShortlisted } from "@/lib/shortlist";
import { archetypeLabel, ARCHETYPE_FULL, valueLabel, valueTitle } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";

const spring = { type: "spring" as const, visualDuration: 0.28, bounce: 0.1 };
const FRAME = "calc(100vh - 11.5rem)";

export function mediaSrc(ad: Ad): string {
  return `/api/media/${encodeURIComponent(ad.storageKey || "")}`;
}

function chipsFor(ad: Ad): { label: string; title: string }[] {
  const chips: { label: string; title: string }[] = [];
  const seen = new Set<string>();
  const add = (label: string, title: string) => {
    const key = label.trim().toLowerCase();
    if (!key || seen.has(key) || chips.length >= 4) return;
    seen.add(key);
    chips.push({ label, title: title || label });
  };
  if (ad.archetypeNo != null) add(archetypeLabel(ad.archetypeNo), ARCHETYPE_FULL[ad.archetypeNo] ?? "");
  if (ad.hookType) add(valueLabel("hook_type", ad.hookType), valueTitle("hook_type", ad.hookType));
  if (ad.industryCode) add(valueLabel("industry_code", ad.industryCode), valueTitle("industry_code", ad.industryCode));
  else if (ad.industry?.trim()) add(ad.industry.trim(), ad.industry.trim());
  return chips;
}

export function AdModal({
  ad,
  index,
  total,
  serveMedia,
  canNext,
  onClose,
  onStep,
}: {
  ad: Ad | null;
  index: number;
  total: number;
  serveMedia: boolean;
  canNext: boolean;
  onClose: () => void;
  onStep: (delta: number) => void;
}) {
  const reduce = useReducedMotion();
  const saved = useShortlisted(ad?.id ?? "");

  useEffect(() => {
    if (!ad) return;
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onStep(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        onStep(-1);
      }
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [ad, onClose, onStep]);

  const ratio = ad ? creativeRatio(ad) : 1;
  const showFile = Boolean(ad?.storageKey && (serveMedia || ad?.mediaAvailable));
  const headline = ad?.hook?.trim() || "";
  const source = ad?.sourceUrl || ad?.adPlatformUrl;
  const chips = ad ? chipsFor(ad) : [];
  const mediaWidth = `min(calc(90vw - 24px), calc(${FRAME} * ${ratio}), 1040px)`;
  const mediaStyle = {
    aspectRatio: ratio,
    width: "100%",
    maxHeight: FRAME,
    height: "auto" as const,
    objectFit: "contain" as const,
    borderRadius: 14,
  };

  return (
    <AnimatePresence>
      {ad ? (
        <div key={ad.id} className="fixed inset-0 z-50">
          <motion.button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-foreground/40 backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reduce ? { duration: 0 } : { duration: 0.16 }}
            onClick={onClose}
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
            <motion.article
              role="dialog"
              aria-modal="true"
              aria-labelledby="ad-modal-title"
              className="pointer-events-auto relative flex max-h-[calc(100vh-2rem)] max-w-[min(90vw,1088px)] flex-col bg-card text-card-foreground shadow-xl"
              style={{ borderRadius: 24, padding: 12, width: `calc(${mediaWidth} + 24px)` }}
              initial={reduce ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
              transition={reduce ? { duration: 0 } : spring}
            >
              <button
                type="button"
                aria-label="Close"
                data-close-detail
                onClick={onClose}
                className="absolute -top-3 -right-3 z-10 grid size-8 place-items-center rounded-full bg-card text-foreground shadow-md ring-1 ring-border"
              >
                <X className="size-4" />
              </button>
              <div className="flex min-h-0 items-center justify-center">
                {showFile && ad.mediaType === "video" ? (
                  <video
                    key={ad.storageKey}
                    src={mediaSrc(ad)}
                    className="hdr-limit block bg-muted"
                    style={mediaStyle}
                    autoPlay
                    muted
                    controls
                    playsInline
                  />
                ) : null}
                {showFile && ad.mediaType !== "video" ? (
                  <img
                    key={ad.storageKey}
                    src={mediaSrc(ad)}
                    alt=""
                    width={ad.width ?? undefined}
                    height={ad.height ?? undefined}
                    className="hdr-limit block bg-muted"
                    style={mediaStyle}
                  />
                ) : null}
                {!showFile ? (
                  <div className="overflow-hidden bg-muted" style={{ ...mediaStyle, width: mediaStyle.width }}>
                    <Poster ad={ad} />
                  </div>
                ) : null}
              </div>
              <div className="mt-3 flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex min-w-[8rem] items-center gap-2">
                    <BrandMark company={ad.company} />
                    <div className="min-w-0">
                      <p id="ad-modal-title" className="truncate text-sm font-medium">{ad.company}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        <span title={valueTitle("platform", ad.platform)}>{valueLabel("platform", ad.platform)}</span>
                        {" · "}
                        <span title={valueTitle("format", ad.format)}>{valueLabel("format", ad.format)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-wrap gap-1">
                    {chips.map((chip) => (
                      <span key={chip.label} title={chip.title} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-foreground">
                        {chip.label}
                      </span>
                    ))}
                  </div>
                  <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      className="h-8 rounded-full bg-foreground px-3 text-xs font-medium text-background"
                      onClick={() => openSimilarPrompt(ad)}
                    >
                      Create similar
                    </button>
                    <button
                      type="button"
                      aria-pressed={saved}
                      aria-label={saved ? "Saved to shortlist" : "Save to shortlist"}
                      title={saved ? "Saved to shortlist" : "Save to shortlist"}
                      className="grid size-8 place-items-center rounded-full bg-muted text-foreground"
                      onClick={() => toggleShortlist(ad.id)}
                    >
                      <Bookmark className="size-3.5" fill={saved ? "currentColor" : "none"} />
                    </button>
                    {source ? (
                      <a
                        href={source}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Source"
                        title="Source"
                        className="grid size-8 place-items-center rounded-full bg-muted text-foreground"
                      >
                        <ExternalLink className="size-3.5" />
                      </a>
                    ) : null}
                    <button
                      type="button"
                      aria-label="Previous"
                      className="grid size-8 place-items-center rounded-full bg-muted text-foreground disabled:opacity-40"
                      onClick={() => onStep(-1)}
                      disabled={index <= 0}
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next"
                      className="grid size-8 place-items-center rounded-full bg-muted text-foreground disabled:opacity-40"
                      onClick={() => onStep(1)}
                      disabled={!canNext}
                    >
                      <ChevronRight className="size-4" />
                    </button>
                    <span className="pl-1 text-[11px] text-muted-foreground tabular-nums">{index >= 0 ? `${index + 1} of ${total}` : ""}</span>
                  </div>
                </div>
                {headline ? (
                  <p className="truncate text-sm text-foreground/80" title={headline}>{headline}</p>
                ) : null}
              </div>
            </motion.article>
          </div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
