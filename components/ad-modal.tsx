"use client";

import { useEffect, useRef, useState } from "react";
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

function insets(ad: Ad) {
  return {
    top: ad.cropTop ?? 0,
    right: ad.cropRight ?? 0,
    bottom: ad.cropBottom ?? 0,
    left: ad.cropLeft ?? 0,
  };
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
  const [mediaHeight, setMediaHeight] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);
  const watchMedia = (node: HTMLImageElement | HTMLVideoElement | null) => {
    observer.current?.disconnect();
    if (!node) return;
    const read = () => setMediaHeight(node.getBoundingClientRect().height);
    read();
    observer.current = new ResizeObserver(read);
    observer.current.observe(node);
  };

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


  const showFile = Boolean(ad?.storageKey && (serveMedia || ad?.mediaAvailable));
  const source = ad?.sourceUrl || ad?.adPlatformUrl;
  const chips = ad ? chipsFor(ad) : [];
  const crop = ad ? insets(ad) : { top: 0, right: 0, bottom: 0, left: 0 };
  const trimmed = crop.top + crop.right + crop.bottom + crop.left > 0 && ad?.width && ad?.height;
  const mediaLimit = {
    maxHeight: "calc(100vh - 11.25rem)",
    maxWidth: "min(90vw, 1040px)",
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
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-16">
            <motion.div
              className="pointer-events-auto flex items-start gap-3"
              initial={reduce ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
              transition={reduce ? { duration: 0 } : spring}
            >
              <button
                type="button"
                aria-label="Previous"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-md ring-1 ring-border disabled:opacity-40"
                style={{ marginTop: Math.max(0, mediaHeight / 2 - 22) }}
                onClick={() => onStep(-1)}
                disabled={index <= 0}
              >
                <ChevronLeft className="size-5" />
              </button>
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="ad-modal-title"
                className="relative w-max max-w-[min(90vw,1040px)] overflow-hidden bg-card text-card-foreground shadow-xl"
                style={{ borderRadius: 10 }}
              >
                <button
                  type="button"
                  aria-label="Close"
                  data-close-detail
                  onClick={onClose}
                  className="absolute -top-9 -right-9 z-10 grid size-8 place-items-center rounded-full bg-card text-foreground shadow-md ring-1 ring-border"
                >
                  <X className="size-4" />
                </button>
                {showFile && ad.mediaType === "video" ? (
                  <video
                    key={ad.storageKey}
                    src={mediaSrc(ad)}
                    ref={watchMedia}
                    className="hdr-limit block h-auto w-auto max-w-full"
                    style={mediaLimit}
                    autoPlay
                    muted
                    controls
                    playsInline
                  />
                ) : null}
                {showFile && ad.mediaType !== "video" && !trimmed ? (
                  <img
                    key={ad.storageKey}
                    src={mediaSrc(ad)}
                    alt=""
                    ref={watchMedia}
                    className="hdr-limit block h-auto w-auto max-w-full"
                    style={mediaLimit}
                  />
                ) : null}
                {showFile && ad.mediaType !== "video" && trimmed && ad.width && ad.height ? (
                  <TrimmedImage ad={ad} crop={crop} />
                ) : null}
                {!showFile ? (
                  <div className="bg-muted" style={{ width: "min(70vw, 420px)", aspectRatio: creativeRatio(ad) }}>
                    <Poster ad={ad} />
                  </div>
                ) : null}
                <div className="flex w-full min-w-0 flex-wrap items-center gap-2 px-3 py-2.5" style={{ width: 0, minWidth: "100%" }}>
                  <div className="flex min-w-0 items-center gap-2">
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
                  <div className="flex min-w-0 flex-wrap gap-1">
                    {chips.map((chip) => (
                      <span key={chip.label} title={chip.title} className="rounded-full bg-muted px-2 py-0.5 text-[11px]">
                        {chip.label}
                      </span>
                    ))}
                  </div>
                  <div className="ml-auto flex items-center gap-1.5">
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
                      className="grid size-8 place-items-center rounded-full bg-muted"
                      onClick={() => toggleShortlist(ad.id)}
                    >
                      <Bookmark className="size-3.5" fill={saved ? "currentColor" : "none"} />
                    </button>
                    {source ? (
                      <a href={source} target="_blank" rel="noreferrer" aria-label="Source" title="Source" className="grid size-8 place-items-center rounded-full bg-muted">
                        <ExternalLink className="size-3.5" />
                      </a>
                    ) : null}
                    <span className="pl-1 text-[11px] text-muted-foreground tabular-nums">{index >= 0 ? `${index + 1} of ${total}` : ""}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Next"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-md ring-1 ring-border disabled:opacity-40"
                style={{ marginTop: Math.max(0, mediaHeight / 2 - 22) }}
                onClick={() => onStep(1)}
                disabled={!canNext}
              >
                <ChevronRight className="size-5" />
              </button>
            </motion.div>
          </div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

function TrimmedImage({ ad, crop }: { ad: Ad; crop: { top: number; right: number; bottom: number; left: number } }) {
  const fullW = ad.width ?? 0;
  const fullH = ad.height ?? 0;
  const viewW = Math.max(1, fullW - crop.left - crop.right);
  const viewH = Math.max(1, fullH - crop.top - crop.bottom);
  return (
    <div className="overflow-hidden" style={{ aspectRatio: viewW / viewH, width: `min(90vw, 1040px, calc((100vh - 11.25rem) * ${viewW / viewH}))` }}>
      <img
        src={mediaSrc(ad)}
        alt=""
        className="hdr-limit block max-w-none"
        style={{
          width: `${(fullW / viewW) * 100}%`,
          height: "auto",
          marginLeft: `${(-crop.left / viewW) * 100}%`,
          marginTop: `${(-crop.top / viewH) * 100}%`,
        }}
      />
    </div>
  );
}
