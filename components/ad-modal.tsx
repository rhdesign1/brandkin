"use client";

import { useEffect, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Creative } from "@/components/creative";
import { ReferenceButton } from "@/components/references";
import { Badge, Button } from "@/components/primitives";
import { cardHeadline } from "@/lib/feed";
import { archetypeLabel, valueLabel } from "@/lib/taxonomy";
import type { Ad } from "@/lib/types";

function useIsMobile(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(max-width: 767px)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => false,
  );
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
  const mobile = useIsMobile();
  const share = !reduce && !mobile;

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

  const fade = {
    hidden: { opacity: reduce ? 1 : 0, y: reduce ? 0 : 8 },
    show: { opacity: 1, y: 0, transition: { duration: reduce ? 0 : 0.28 } },
  };
  const headline = ad ? cardHeadline(ad.hook, ad.format) : "";
  const industry = ad?.industry?.trim() || (ad?.industryCode ? valueLabel("industry_code", ad.industryCode) : "");
  const visuals = ad
    ? ad.visualTags.length
      ? ad.visualTags.map((tag) => valueLabel("visual_tags", tag))
      : ad.visualElements
        ? [ad.visualElements]
        : []
    : [];
  const source = ad?.sourceUrl || ad?.adPlatformUrl;

  return (
    <AnimatePresence>
      {ad ? (
        <motion.div key="ad-modal" className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="ad-modal-title">
          <motion.button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-foreground/40 backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
            onClick={onClose}
          />
          <motion.article
            className={
              mobile
                ? "absolute inset-0 flex flex-col overflow-hidden bg-card"
                : "absolute inset-4 flex max-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10 md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(860px,calc(100vh-3rem))] md:w-[min(1040px,calc(100vw-3rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:flex-row"
            }
            initial={mobile ? { y: "100%" } : { opacity: reduce ? 0 : 1, y: reduce ? 8 : 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={mobile ? { y: "100%" } : { opacity: 0, y: 8 }}
            transition={{ duration: reduce ? 0.01 : mobile ? 0.32 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.div
              layoutId={share ? `ad-thumb-${ad.id}` : undefined}
              className="relative aspect-[4/5] shrink-0 bg-muted md:aspect-auto md:h-full md:w-[46%] [&>div]:aspect-auto [&>div]:h-full [&>div]:w-full"
              transition={{ layout: { type: "spring", bounce: 0.16, duration: reduce ? 0 : 0.5 } }}
            >
              {ad.mediaType === "video" && ad.storageKey && (serveMedia || ad.mediaAvailable) ? (
                <video
                  key={ad.storageKey}
                  src={`/api/media/${encodeURIComponent(ad.storageKey)}`}
                  className="h-full w-full object-contain"
                  autoPlay
                  muted
                  controls
                  playsInline
                />
              ) : (
                <Creative ad={ad} serveMedia={serveMedia} />
              )}
            </motion.div>
            <motion.div
              key={ad.id}
              className="flex min-h-0 flex-1 flex-col overflow-auto px-5 py-4"
              initial="hidden"
              animate="show"
              variants={{
                hidden: {},
                show: { transition: { staggerChildren: reduce ? 0 : 0.045, delayChildren: reduce ? 0 : 0.08 } },
              }}
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <motion.p variants={fade} className="text-[11px] tracking-widest text-muted-foreground uppercase">
                  {ad.company} · {ad.platform} · {ad.format}
                </motion.p>
                <Button type="button" variant="ghost" size="sm" data-close-detail onClick={onClose} aria-label="Close">
                  Close
                </Button>
              </div>
              <motion.h2 id="ad-modal-title" variants={fade} className="font-serif text-3xl leading-none tracking-tight">
                {ad.hook?.trim() ? headline : ad.company}
              </motion.h2>
              {!ad.hook?.trim() ? (
                <motion.p variants={fade} className="mt-2 text-sm text-muted-foreground">{cardHeadline(null, ad.format)}</motion.p>
              ) : null}
              <motion.div variants={fade} className="mt-4 flex flex-wrap gap-1.5">
                <Badge variant="secondary">{archetypeLabel(ad.archetypeNo)}</Badge>
                {ad.hookType ? <Badge variant="secondary">{valueLabel("hook_type", ad.hookType)}</Badge> : null}
                {industry ? <Badge variant="outline">{industry}</Badge> : null}
              </motion.div>
              {ad.introText ? <motion.p variants={fade} className="mt-4 text-sm leading-relaxed">{ad.introText}</motion.p> : null}
              {visuals.length ? (
                <motion.div variants={fade} className="mt-4">
                  <p className="mb-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">Visual elements</p>
                  <div className="flex flex-wrap gap-1.5">{visuals.map((item) => <Badge key={item} variant="secondary">{item}</Badge>)}</div>
                </motion.div>
              ) : null}
              <motion.div variants={fade} className="mt-5 flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => onStep(-1)} disabled={index <= 0}>Previous</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => onStep(1)} disabled={!canNext}>Next</Button>
                <span className="text-xs text-muted-foreground">{index >= 0 ? `${index + 1} of ${total}` : "Outside this page"}</span>
                <ReferenceButton reference={{ id: ad.id, company: ad.company, hook: ad.hook, archetypeNo: ad.archetypeNo, hookType: ad.hookType, layout: ad.layout }} />
                {source ? <a className="text-xs underline" href={source} target="_blank" rel="noreferrer">Source</a> : null}
              </motion.div>
            </motion.div>
          </motion.article>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
